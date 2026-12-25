"""Optional headless checks. Each page loads exclusively from repository files."""

import json
import os
import shutil
import tempfile
import unittest
from pathlib import Path
from urllib.parse import urlparse

from PIL import Image

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None


ROOT = Path(__file__).resolve().parents[1]
SAMPLES = ROOT / "skills/pixel-sprite/assets"


@unittest.skipUnless(sync_playwright, "Install Playwright and Chromium to test the editor")
class StudioTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine = sync_playwright().start()
        cls.browser = cls.engine.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"))

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.engine.stop()

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.errors = []
        page = self.page = self.browser.new_page(reduced_motion="reduce")
        self.addCleanup(page.close)
        page.on("pageerror", lambda error: self.errors.append(str(error)))
        page.on("dialog", lambda dialog: dialog.accept())
        page.set_default_timeout(4000)
        page.route("**/*", self.asset)
        page.goto("http://localhost/index.html")
        page.click("#pixel-tab")

    def asset(self, route):
        name = urlparse(route.request.url).path.lstrip("/")
        if name in {"index.html", "studio.css", "studio.js", "gif.js", "samples.js",
                    "poses.js", "actors.js", "heroes.js", "items.js", "spells.js", "package.js",
                    "battles.js", "generate.js", "composer.js", "review.js",
                    "tracks.js", "knight.js", "skeleton.js", "ranger.js", "oni.js", "rogue.js",
                    "rigs.js", "rigbody.js", "weapons.js", "motion.js", "godot.js", "stages.js", "workshop.js",
                    "creator.css", "creator.js", "character.js", "animate.js", "png.js", "unity.js", "vista.js"}:
            route.fulfill(path=ROOT / "docs" / name)
        else:
            route.abort()

    def tearDown(self):
        self.assertEqual([], self.errors)

    def save(self, kind):
        self.page.click("#export")
        with self.page.expect_download() as download:
            self.page.click(f'[data-save="{kind}"]')
        path = Path(self.temp.name) / download.value.suggested_filename
        download.value.save_as(path)
        return path

    def test_examples_and_playback(self):
        p = self.page
        for i, name in enumerate(("shroomcat", "knight", "sprout", "potion")):
            p.locator(".sample").nth(i).click()
            doc = json.loads((SAMPLES / (name + ".json")).read_text())
            self.assertEqual(doc, json.loads(self.save("json").read_text()))
            with Image.open(self.save("gif"), formats=["GIF"]) as gif:
                self.assertEqual(gif.size, (192, 192))
                self.assertEqual(gif.n_frames, 8)
                for j, f in enumerate(doc["frames"]):
                    gif.seek(j)
                    self.assertEqual(gif.info["duration"], f["ms"])
        p.click("#play")
        # Poll on animation frames so a 140 ms pose cannot fall between retries.
        p.wait_for_function("""() => document.querySelector(
            '#frames button:nth-child(3)[aria-pressed="true"]'
        ) !== null""")
        p.keyboard.press("Space")
        self.assertEqual("재생", p.get_attribute("#play", "aria-label"))

    def test_paint_and_export(self):
        p = self.page
        p.click("#create")
        p.fill("#width", "8")
        p.fill("#height", "4")
        p.click("#new .primary")
        p.click('#palette button:nth-child(4)')
        p.click('[data-tool="bucket"]')
        p.click("#drawing")
        p.click("#duplicate")
        p.click('[data-tool="eraser"]')
        box = p.locator("#drawing").bounding_box()
        p.mouse.move(box["x"] + 3, box["y"] + 3)
        p.mouse.down()
        p.mouse.move(box["x"] + box["width"] - 2, box["y"] + 3)
        p.mouse.up()
        p.keyboard.press("Control+z")
        p.keyboard.press("Control+Shift+z")
        p.fill("#ms", "230")
        p.press("#ms", "Enter")
        p.click("#onion")
        p.click("#grid")
        with Image.open(self.save("sheet"), formats=["PNG"]) as img:
            self.assertEqual((16, 4), img.size)
            self.assertEqual(img.getpixel((0, 0)), (250, 68, 52, 255))
            for x in range(8, 16):
                self.assertEqual(img.getpixel((x, 0))[3], 0)
        with Image.open(self.save("frame"), formats=["PNG"]) as img:
            self.assertEqual((8, 4), img.size)
            self.assertEqual(img.getpixel((0, 0))[3], 0)
        path = self.save("json")
        doc = json.loads(path.read_text())
        self.assertEqual([120, 230], [f["ms"] for f in doc["frames"]])
        self.assertEqual("........", doc["frames"][1]["rows"][0])
        p.locator(".sample").first.click()
        p.set_input_files("#file", path)
        p.wait_for_selector('#title:text("my-sprite")')
        self.assertEqual(doc, json.loads(self.save("json").read_text()))

    def test_reject_invalid_import_and_mobile_width(self):
        p = self.page
        bad = {"name": "bad.json", "mimeType": "application/json", "buffer": b'{"name":"x"}'}
        p.set_input_files("#file", bad)
        p.wait_for_selector("#toast")
        self.assertEqual(p.inner_text("#title"), "버섯 고양이")
        for width in (320, 390, 768, 1024, 1366):
            p.set_viewport_size({"width": width, "height": 768})
            self.assertEqual(p.evaluate("document.body.scrollWidth"), width)
            self.assertTrue(p.locator("#palette").evaluate("e => e.clientHeight >= e.scrollHeight"))

    def test_local_generation_undo_review_and_game_package(self):
        from zipfile import ZipFile
        import io
        p = self.page
        p.click("#duplicate")
        before = p.evaluate("sprite")
        p.click("#ideas")
        p.click("#suggestions button:first-child")
        p.press("#brief", "Enter")
        p.wait_for_selector('#title:text("duel")')
        doc = p.evaluate("sprite")
        self.assertEqual(len(doc["frames"]), 70)
        self.assertEqual(sum(f["ms"] for f in doc["frames"]), 3800)
        p.click("#audit")
        self.assertEqual(p.locator("#compare button").count(), 70)
        p.click("#compare button:nth-child(21)")
        self.assertEqual(p.evaluate("index"), 20)
        p.click("#undo")
        self.assertEqual(p.evaluate("sprite"), before)
        self.assertEqual(p.inner_text("#dimensions"), "24 × 24")
        p.click("#redo")
        self.assertEqual(p.inner_text("#dimensions"), "112 × 64")
        with ZipFile(self.save("game")) as files:
            self.assertIsNone(files.testzip())
            atlas = json.loads(files.read("duel.json"))
            self.assertEqual(json.loads(files.read("duel.sprite.json")), doc)
            with Image.open(io.BytesIO(files.read("duel.png")), formats=["PNG"]) as image:
                self.assertEqual(image.size, (896, 576))
                for info, frame in zip(atlas["frames"], doc["frames"], strict=True):
                    self.assertEqual(info["duration"], frame["ms"])
                    rect = info["frame"]
                    x,y = rect["x"],rect["y"]
                    pixels = image.crop((x,y,x+112,y+64)).convert("RGBA").tobytes()
                    palette = {k:bytes.fromhex(v[1:]+"ff") for k,v in doc["palette"].items()}
                    palette["."] = bytes(4)
                    self.assertEqual(pixels,b"".join(palette[k] for line in frame["rows"] for k in line))

    def test_prompt_semantics(self):
        p = self.page
        rows = p.evaluate("""async () => {
          const choices = [
            '보라색 토끼가 왼쪽으로 점프하며 별빛을 뿌려 16프레임 2초',
            '보라색 토끼가 오른쪽으로 점프하며 별빛을 뿌려 16프레임 2초',
            '기사가 방패로 화살을 막아', '도깨비가 화염구를 발사해',
            '화염 폭발', '해골이 천천히 걷는 모습', 'a blue fox running', '반짝이는 동전',
            '마법사가 번개를 쏘는 장면', '기사 3단 콤보', '기사 검 휘두르기', '도깨비 피격',
            '눈 내리는 나무', '기사가 공격', '지금 그림이 점프해 32x32 12장'
          ];
          return Promise.all(choices.map(async text => {
            const data=await localSprites.generate(text,sprite);validate(data);return data;
          }));
        }""")
        self.assertEqual([s["name"] for s in rows[2:-1]], [
            "knight-guard","goblin-fireball","explosion","skeleton-walk","fox-run","coin-sparkle",
            "wizard-attack-lightning","knight-combo","knight-slash","goblin-hit","tree-snow","knight-slash"
        ])
        self.assertEqual(len(rows[0]["frames"]),16)
        self.assertEqual(sum(f["ms"] for f in rows[0]["frames"]),2000)
        self.assertEqual(rows[0]["palette"]["b"],"#9556ed")
        self.assertEqual(len(rows[-1]["frames"][0]["rows"]),32)
        for left,right in zip(rows[0]["frames"],rows[1]["frames"]):
            self.assertEqual(left["rows"],[r[::-1] for r in right["rows"]])
        for data in rows:
            self.assertGreater(len({tuple(f["rows"]) for f in data["frames"]}),1)

    def test_bad_prompt_keeps_current_work(self):
        p = self.page
        before = p.evaluate("sprite")
        for text in [" ", "???", "여우 129장", "토끼 점프 200x200", "여우 8장 0.01초"]:
            p.fill("#brief", text)
            p.click("#generate")
            p.wait_for_selector("#notice")
            self.assertEqual(before,p.evaluate("sprite"))

    def test_ai_is_opt_in_and_only_sends_prompt(self):
        p = self.page
        sent = []
        expected = json.loads((SAMPLES / "sprout.json").read_text())
        def server(route):
            path = urlparse(route.request.url).path
            if path == "/":
                route.fulfill(path=ROOT/"docs/index.html")
            elif path == "/api/status":
                route.fulfill(json={"enabled":True})
            elif path == "/api/generate":
                sent.append(route.request.post_data_json)
                route.fulfill(json=expected)
            else:
                self.asset(route)
        p.route("http://127.0.0.1:8765/**",server)
        p.goto("http://127.0.0.1:8765/")
        p.click("#pixel-tab")
        p.fill("#brief","기사가 걸어가")
        p.click("#generate")
        p.wait_for_selector('#title:text("knight")')
        self.assertEqual([],sent)
        p.click("#engine")
        p.click("#ai-mode")
        p.fill("#brief","조개껍데기 안에서 깜빡이는 반딧불")
        p.click("#generate")
        p.wait_for_selector('#title:text("sprout")')
        self.assertEqual(expected,p.evaluate("sprite"))
        self.assertEqual([{"prompt":"조개껍데기 안에서 깜빡이는 반딧불"}], sent)

    def workshop_download(self, control):
        p = self.page
        with p.expect_download(timeout=10000) as job:
            p.click("#" + control)
        path = Path(self.temp.name) / job.value.suggested_filename
        job.value.save_as(path)
        return path

    def drag_in_scene(self, start, end):
        p = self.page
        box = p.locator("#viewport").bounding_box()

        def move(x, y):
            p.mouse.move(box["x"] + (x + .5) * box["width"] / 96,
                         box["y"] + (y + .5) * box["height"] / 64)

        move(*start)
        p.mouse.down()
        move(*end)
        p.mouse.up()

    def test_motion_editor_and_roundtrip(self):
        p = self.page
        p.click("#motion-tab")
        p.click('#motion-list [data-value="combo"]')
        self.assertEqual(p.locator("#strip button").count(), 54)
        p.click("#hit-links button:first-child")
        p.click("#pose-mode")
        hand = p.locator('#joints [data-part="hand"]').evaluate(
            "el => ['cx','cy'].map(a=>Math.floor(el.getAttribute(a)))")
        self.drag_in_scene(hand, [hand[0]+2, hand[1]-1])
        p.fill("#hold", "110")
        p.press("#hold", "Tab")
        p.focus("#rig-angle")
        p.keyboard.press("ArrowRight")
        p.click("#hit-mode")
        p.click("#rig-flip")
        self.drag_in_scene([33, 39], [20, 45])
        self.assertEqual(p.get_attribute("#impact", "x"), "20")
        p.click("#no-hit")
        self.assertEqual(p.locator("#hit-links button").count(), 2)
        p.click("#rig-undo")
        self.assertEqual(p.locator("#hit-links button").count(), 3)
        p.click("#rig-export")
        path = self.workshop_download("save-motion")
        raw = json.loads(path.read_text())
        edit = raw["config"]["edits"]["knight/combo/10"]
        self.assertEqual((2, -1, 1, 110), (edit["dx"], edit["dy"], edit["angle"], edit["ms"]))
        self.assertEqual(edit["box"], [62, 39, 14, 7])
        self.assertEqual(raw["hits"][0], dict(index=10, x=20, y=39, w=14, h=7))
        p.click('#roster [data-value="oni"]')
        p.click('#motion-list [data-value="walk"]')
        p.set_input_files("#rig-file", path)
        p.wait_for_selector('#rig-name:text("황혼 기사")')
        p.click("#hit-links button:first-child")
        p.click("#to-pixel")
        self.assertEqual(p.evaluate("index"), 10)
        self.assertEqual(p.evaluate("sprite.frames[10].ms"), 110)
        self.assertEqual(p.evaluate("sprite.name"), "knight-sword-combo")
        # The pixel editor has its own undo stack.
        p.keyboard.press("Control+z")
        self.assertEqual(p.evaluate("sprite.name"), "shroomcat")
        p.click("#motion-tab")
        p.click("#rig-export")
        self.assertEqual(raw, json.loads(self.workshop_download("save-motion").read_text()))

    def test_motion_look_comparison_and_batch(self):
        from zipfile import ZipFile
        p = self.page
        p.click("#motion-tab")
        p.click('#motion-list [data-value="combo"]')
        p.click("#rig-play")
        p.wait_for_function('document.getElementById("counter").textContent !== "01 / 54"')
        p.click("#hit-links button:nth-child(3)")
        p.click("#lineup-open")
        self.assertEqual(p.locator("#group-view canvas").count(), 6)
        p.check("#group-sync")
        p.check("#group-flat")
        self.assertEqual(p.inner_text("#group-mark"), "37 / 54")
        self.assertEqual(p.locator("#group-view canvas").first.evaluate(
            'el => new Set(new Uint32Array(el.getContext("2d").getImageData(0,0,96,64).data.buffer)).size'), 2)
        p.keyboard.press("Escape")
        p.check("#keep-gear")
        p.click('#roster [data-value="rogue"]')
        self.assertEqual(p.get_attribute('#arsenal [aria-pressed="true"]', "data-value"), "sword")
        p.click('#arsenal [data-value="dagger"]')
        p.click("#rig-export")
        with ZipFile(self.workshop_download("pack-one")) as archive:
            meta = json.loads(archive.read("rogue-dagger-combo.json"))["meta"]["dotmint"]
            self.assertEqual([h["index"] for h in meta["hits"]], [10, 18, 36])
            self.assertEqual(meta["durationMs"], 2240)
            self.assertIn("rogue-dagger-combo.tres", archive.namelist())
        p.click("#batch-open")
        p.fill("#quantity", "3")
        p.check("#fixed-tool")
        with ZipFile(self.workshop_download("run-batch")) as archive:
            self.assertIsNone(archive.testzip())
            jobs = json.loads(archive.read("manifest.json"))["animations"]
            self.assertEqual(len(jobs), 3)
            self.assertTrue(all("dagger-combo" in j["name"] for j in jobs))
            self.assertEqual(len({archive.read(j["image"]) for j in jobs}), 3)
        p.click("#batch-open")
        p.select_option("#batch-mode", "moves")
        with ZipFile(self.workshop_download("run-batch")) as archive:
            jobs = json.loads(archive.read("manifest.json"))["animations"]
            self.assertEqual(len(jobs), 8)
            for job in jobs:
                data = json.loads(archive.read(job["motion"]))
                self.assertEqual(2, data["version"])
                self.assertEqual(len(data["skeleton"]["joints"]), job["frameCount"])
                loop = data["config"]["motion"] in ("idle", "walk", "run")
                self.assertIn(f'"loop": {str(loop).lower()}', archive.read(job["godot"]).decode())
        for width in (320, 390, 768, 1024, 1366):
            p.set_viewport_size({"width": width, "height": 768})
            self.assertEqual(p.evaluate("document.body.scrollWidth"), width)

    def test_game_zip_scopes_edits_to_each_clip_and_preserves_project(self):
        from zipfile import ZipFile
        p = self.page
        p.click("#motion-tab")
        config = p.evaluate("motionEngine.preset()")
        edits = config["edits"] = {
            "knight/combo/10": {"ms": 310, "box": [50, 39, 12, 8]},
            "knight/combo/53": {"ms": 220},
            "knight/idle/0": {"ms": 680},
            "skeleton/combo/10": {"ms": 470},
        }

        def load_combo(data):
            p.click('#motion-list [data-value="idle"]')
            p.set_input_files("#rig-file", {
                "name": "clip.motion.json", "mimeType": "application/json", "buffer": data,
            })
            p.wait_for_selector('#motion-list [data-value="combo"][aria-pressed="true"]')
            p.click("#hit-links button:first-child")
            self.assertEqual(p.inner_text("#frame-time"), "310 ms")

        load_combo(json.dumps({"version": 2, "config": config}).encode())
        p.click("#rig-export")
        with ZipFile(self.workshop_download("pack-one")) as archive:
            clip = archive.read("knight-sword-combo.motion.json")
            self.assertEqual(json.loads(clip)["config"]["edits"],
                             {k: v for k, v in edits.items() if k.startswith("knight/combo/")})

        # A batch can span characters or actions. Each folder is independent.
        for mode in ("looks", "moves"):
            p.click("#batch-open")
            p.select_option("#batch-mode", mode)
            if mode == "looks":
                p.fill("#quantity", "3")
            with ZipFile(self.workshop_download("run-batch")) as archive:
                jobs = json.loads(archive.read("manifest.json"))["animations"]
                seen = set()
                for job in jobs:
                    saved = json.loads(archive.read(job["motion"]))["config"]
                    prefix = f"{saved['skin']}/{saved['motion']}/"
                    seen.add(prefix)
                    self.assertEqual(saved["edits"],
                                     {k: v for k, v in edits.items() if k.startswith(prefix)})
                self.assertIn("skeleton/combo/" if mode == "looks" else "knight/idle/", seen)

        p.click("#rig-export")
        project = self.workshop_download("save-motion").read_bytes()
        self.assertEqual(json.loads(project)["config"], config)
        load_combo(clip)
        p.click("#rig-export")
        self.assertEqual(json.loads(self.workshop_download("save-motion").read_bytes()),
                         json.loads(clip))
        load_combo(project)
        p.click('#roster [data-value="skeleton"]')
        self.assertEqual(p.inner_text("#frame-time"), "470 ms")

    def test_signature_rigs_and_legacy_upgrade(self):
        from zipfile import ZipFile
        p = self.page
        p.click("#motion-tab")
        self.assertEqual(p.locator("#strip button").count(), 28)
        p.click("#rig-bones")
        self.assertTrue(p.locator("#joints").is_visible())
        p.click("#pose-mode")
        pin = p.locator('#joints [data-part="front"]')
        def foot():
            return pin.evaluate("el => ['cx','cy'].map(k=>Math.floor(el.getAttribute(k)))")
        x, y = foot()
        self.drag_in_scene((x,y), (x+2,y-1))
        self.assertEqual(foot(), [x+2,y-1])
        p.click('#roster [data-value="ranger"]')
        self.assertEqual(p.locator("#hit-links button").count(), 3)
        self.assertIn("솔잎 삼연격", p.inner_text("#rig-name"))
        self.assertTrue(p.locator("#reset-pose").is_disabled())
        p.click('#roster [data-value="knight"]')
        self.assertEqual(foot(), [x+2,y-1])
        p.click("#lineup-open")
        p.check("#group-lock")
        self.assertTrue(all("장검" in caption for caption in p.locator(
            "#group-view figcaption").evaluate_all("els=>els.slice(0,5).map(el=>el.title)")))
        p.keyboard.press("Escape")
        config = p.evaluate("motionEngine.preset()")
        del config["model"]
        config["edits"] = {"combo/10": {"ms": 230}, "walk/1": {"ms": 160}}
        legacy = {"name":"old.motion.json", "mimeType":"application/json",
                  "buffer":json.dumps({"version":1, "config":config}).encode()}
        p.set_input_files("#rig-file", legacy)
        p.wait_for_selector("#upgrade")
        self.assertEqual(p.locator("#strip button").count(), 54)
        self.assertTrue(pin.is_hidden())
        p.click("#hit-links button:first-child")
        self.assertEqual(p.inner_text("#frame-time"), "230 ms")
        p.click("#rig-export")
        with ZipFile(self.workshop_download("pack-one")) as archive:
            clip = json.loads(archive.read("knight-sword-combo.motion.json"))
            self.assertEqual(clip["version"], 1)
            self.assertEqual(clip["config"]["edits"], {"combo/10": {"ms": 230}})
        p.click("#rig-export")
        project = json.loads(self.workshop_download("save-motion").read_bytes())
        self.assertEqual(project["config"]["edits"], config["edits"])
        p.click("#upgrade")
        self.assertTrue(pin.is_visible())
        self.assertEqual(p.inner_text("#frame-time"), "230 ms")
        p.click("#rig-undo")
        self.assertTrue(p.locator("#upgrade").is_visible())
