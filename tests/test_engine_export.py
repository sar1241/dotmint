"""Cross-check a generated clip against its offline PNG, Godot and Unity files."""
import io
import json
import os
import re
import shutil
import unittest
from zipfile import ZipFile

from PIL import Image
from tools.build import bundle
from tools.public_policy import add_policy

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None


@unittest.skipUnless(sync_playwright, "Install Playwright and Chromium to test game archives")
class EngineExportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"))
        cls.addClassCleanup(browser.close)
        cls.page = browser.new_page(reduced_motion="reduce")
        cls.page.set_content(add_policy(bundle(public=True)))

    def setUp(self):
        self.times = [20, 50, 110, 30, 290, 50, 100, 80, 150, 190]
        self.doc = {"name": "moth", "palette": {"a": "#44ccaa"}, "frames": [
            {"ms": ms, "rows": [".a..", "a..." if i % 2 else "...a", "....", "...."]}
            for i, ms in enumerate(self.times)
        ]}

    def package(self, action, meta=None):
        raw = self.page.evaluate("""async args => {
            const zip = await customGamePackage(...args);
            return Array.from(new Uint8Array(await zip.arrayBuffer()));
        }""", [self.doc, action, meta])
        files = ZipFile(io.BytesIO(bytes(raw)))
        self.addCleanup(files.close)
        self.assertIsNone(files.testzip())
        return files

    def test_only_selected_art_and_validated_game_data(self):
        meta = {"pivot": [1, 3], "sockets": [[2, 1, -15]] * len(self.times),
                "hits": [{"x": 1, "y": 0, "w": 3, "h": 2, "index": 8}]}
        files = self.package("combo", {**meta, "config": {"other": "ignored"}})
        self.assertEqual(set(files.namelist()), {"moth.json", "moth.sprite.json", "moth.tres",
                         "moth.png.meta", "Unity/moth.anim", "Unity/.gdignore", "moth.png", "README.txt"})
        self.assertEqual(files.read("Unity/.gdignore"), b"")
        self.assertEqual(json.loads(files.read("moth.sprite.json")), self.doc)
        data = json.loads(files.read("moth.json"))["meta"]["dotmint"]
        self.assertNotIn("config", data)
        self.assertEqual(data["sockets"], meta["sockets"])
        self.assertEqual(data["hits"], [{**meta["hits"][0], "timeMs": sum(self.times[:8])}])
        self.assertEqual((data["action"], data["pivot"], data["loop"]), ("combo", [1, 3], False))
        with Image.open(io.BytesIO(files.read("moth.png")), formats=["PNG"]) as sheet:
            self.assertEqual(sheet.size, (32, 8))
            self.assertEqual(sheet.getpixel((3, 5)), (68, 204, 170, 255))
            self.assertEqual(sheet.getpixel((31, 7))[3], 0)
        godot = files.read("moth.tres").decode()
        self.assertIn('path="./moth.png"', godot)
        self.assertIn('"loop": false', godot)
        self.assertIn('region = Rect2(0, 4, 4, 4)', godot)
        self.assertEqual([int(t)*10 for t in re.findall(r'"duration": (\d+)', godot)], self.times)
        unity = files.read("moth.png.meta").decode()
        self.assertIn("pivot: {x: 0.25, y: 0.25}", unity)
        self.assertIn("m_StopTime: 1.07", files.read("Unity/moth.anim").decode())

    def test_unity_sheet_identity_order_and_hold_times(self):
        files = self.package("float")
        importer = files.read("moth.png.meta").decode()
        guid = re.search(r"guid: ([0-9a-f]{32})", importer)[1]
        self.doc["palette"]["a"] = "#000000"
        self.assertNotIn(guid, self.package("float").read("moth.png.meta").decode())
        self.assertIn("spriteMode: 2", importer)
        self.assertIn("filterMode: 0", importer)
        self.assertIn("enableMipMap: 0", importer)
        self.assertIn("textureCompression: 0", importer)
        rects = re.findall(r"x: (\d+)\n        y: (\d+)\n        width: 4\n        height: 4", importer)
        self.assertEqual(rects, [(str(i%8*4), str(4-i//8*4)) for i in range(len(self.times))])
        ids = re.findall(r"^      internalID: (\d+)$", importer, re.M)
        self.assertEqual(len(set(ids)), len(self.times))
        clip = files.read("Unity/moth.anim").decode()
        self.assertIn("m_LoopTime: 1", clip)
        self.assertIn("m_SampleRate: 100", clip)
        self.assertIn("attribute: m_Sprite", clip)
        self.assertIn('"loop": true', files.read("moth.tres").decode())
        keys = re.findall(r"- time: ([.\d]+)\n      value: \{fileID: (\d+), guid: (\w+), type: 3\}", clip)
        self.assertEqual([ref for _, ref, _ in keys], ids + [ids[-1]])
        self.assertEqual({g for _, _, g in keys}, {guid})
        starts = [sum(self.times[:i]) for i in range(len(self.times))]
        self.assertEqual([round(float(t)*1000) for t, _, _ in keys], starts+[sum(self.times)-10])

    def test_invalid_metadata_rejected_and_reserved_name_preserved(self):
        self.doc["name"] = "con"
        files = self.package("custom")
        self.assertEqual(json.loads(files.read("sprite-con.sprite.json")), self.doc)
        self.assertIn('path="./sprite-con.png"', files.read("sprite-con.tres").decode())
        self.assertIn("m_LoopTime: 0", files.read("Unity/sprite-con.anim").decode())
        self.assertTrue(self.page.evaluate("""async doc => {
            for (const args of [[doc, "../"], [{...doc,name:"bad/name"}], [doc,"custom",{pivot:[1,-1]}],
                 [doc,"walk",{sockets:[[0,0,0]]}], [doc,"combo",{hits:[{index:1,x:2,y:0,w:4,h:1}]}]]) {
                try { await customGamePackage(...args); return false; } catch {}
            }
            return true;
        }""", self.doc))

    def test_all_eight_clips_keep_their_own_assets_and_metadata(self):
        actions = ["idle", "walk", "run", "jump", "slash", "combo", "hurt", "float"]
        raw = self.page.evaluate("""async ([doc, actions]) => {
            const items = actions.map((action,i)=>({doc, action, meta:{pivot:[i/2,4]}})).reverse();
            const pending = customMoveBundle(items);
            doc.frames[0].ms = 2000;
            items[0].meta.pivot[0] = 0;
            return Array.from(new Uint8Array(await (await pending).arrayBuffer()));
        }""", [self.doc, actions])
        with ZipFile(io.BytesIO(bytes(raw))) as files:
            self.assertIsNone(files.testzip())
            self.assertEqual(len(files.namelist()), 64)
            guids = set()
            for i, action in enumerate(actions):
                prefix = f"{i+1:03d}-{action}/"
                self.assertEqual(files.read(prefix+"Unity/.gdignore"), b"")
                self.assertIn("Godot", files.read(prefix+"README.txt").decode())
                self.assertTrue(files.read(prefix+"moth.png").startswith(b"\x89PNG"))
                self.assertEqual(json.loads(files.read(prefix+"moth.sprite.json")), self.doc)
                data = json.loads(files.read(prefix+"moth.json"))["meta"]["dotmint"]
                self.assertEqual((data["action"], data["pivot"]), (action, [i/2, 4]))
                self.assertEqual(data["loop"], action in ("idle", "walk", "run", "float"))
                self.assertIn('path="./moth.png"', files.read(prefix+"moth.tres").decode())
                importer = files.read(prefix+"moth.png.meta").decode()
                guid = re.search(r"guid: ([0-9a-f]{32})", importer)[1]
                self.assertIn(guid, files.read(prefix+"Unity/moth.anim").decode())
                guids.add(guid)
            self.assertEqual(len(guids), 8)

    def test_move_bundle_rejects_duplicates_missing_and_unsafe_paths(self):
        self.assertTrue(self.page.evaluate("""async doc => {
            const items = ["idle","walk","run","jump","slash","combo","hurt","float"]
                .map(action=>({action, doc}));
            const rest = items.slice(1);
            for (const bad of [rest, [...rest,items[1]], [...rest,{action:"../", doc}],
                 [...rest,{action:"idle",doc,meta:{pivot:[9,3]}}],
                 [...rest,{action:"idle",doc:{...doc,name:"../other"}}]]) {
                try { await customMoveBundle(bad); return false; } catch {}
            }
            for (const name of ["001-idle/../moth.png","001-idle/Unity/../moth.anim",
                 "002-idle/Unity/moth.anim","001-idle/Unity/.gdignore","001-idle/read.cs",
                 "001-idle/other/Unity/moth.anim","001-idle/Unity/moth.png.meta"]) {
                try { dotmintZip().add(name, "bad"); return false; } catch {}
            }
            return true;
        }""", self.doc))
