"""Offline browser checks for creating, editing and reopening a character."""
from io import BytesIO
import json
import os
from pathlib import Path
from zipfile import ZipFile
import shutil
import unittest

from PIL import Image

try:
    from playwright.sync_api import expect, sync_playwright
except ImportError:
    sync_playwright = None


ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://dotmint.test/"


@unittest.skipUnless(sync_playwright, "Install Playwright and Chromium to test the editor")
class CreatorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        engine = sync_playwright().start()
        cls.addClassCleanup(engine.stop)
        cls.browser = engine.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"))
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        p = self.page = self.browser.new_page(offline=True, reduced_motion="reduce")
        self.addCleanup(p.close)
        self.errors = []
        p.on("pageerror", lambda error: self.errors.append(str(error)))
        p.on("dialog", lambda dialog: dialog.accept())
        # Chromium can disallow file URLs. Serve only the editor's local assets.
        assets = {ORIGIN + f.name: f for f in (ROOT / "docs").iterdir()
                  if f.name == "index.html" or f.suffix in {".js", ".css"}}

        def asset(route):
            path = assets.get(route.request.url)
            if path is None:
                self.errors.append("Unexpected request")
                route.abort()
            else:
                route.fulfill(path=path)

        p.route("**/*", asset)
        p.set_default_timeout(4000)
        p.goto(ORIGIN + "index.html")
        expect(p.locator("#creator")).to_be_visible()

    def tearDown(self):
        self.assertEqual([], self.errors)

    def project(self):
        with self.page.expect_download() as job:
            self.page.click("#creator-save")
        self.assertTrue(job.value.suggested_filename.endswith(".dotmint.json"))
        return json.loads(job.value.path().read_bytes())

    def upload(self, data, name="saved.dotmint.json"):
        self.page.set_input_files("#creator-file", {
            "name": name, "mimeType": "application/json", "buffer": json.dumps(data).encode(),
        })

    def test_prompt_edit_frames_and_reopen_combo(self):
        p = self.page
        p.fill("#character-brief", "은발에 붉은 망토를 두른 토끼 검사")
        p.click("#make-character")
        p.click('[data-action="walk"]')
        p.fill("#action-brief", "대검으로 3단 콤보")
        p.click("#make-action")
        frames = p.locator("#creator-frames button")
        expect(frames).to_have_count(40)
        expect(p.locator("#creator-weapon")).to_have_value("greatsword")
        hits = p.locator("#contact-jumps button")
        expect(hits).to_have_count(3)
        positions = []
        for button in hits.all():
            button.click()
            positions.append(int(p.input_value("#creator-scrub")))
        self.assertLess(positions[0], positions[1])
        self.assertLess(positions[1], positions[2])
        original = self.project()
        self.assertEqual(original["settings"]["action"], "combo")
        self.assertEqual(original["settings"]["weapon"], "greatsword")
        self.assertEqual(len(original["source"]["frames"]), 1)
        self.assertIn("hare", original["source"]["name"])
        self.assertEqual(original["clips"], {})

        p.click("#tweak-frames")
        p.locator("#frames button").nth(2).click()
        before = p.evaluate("sprite.frames")
        self.assertEqual(len(before), 40)
        self.assertGreater(len({tuple(frame["rows"]) for frame in before}), 3)
        p.click("#more")
        p.click("#apply-frames")
        edited = self.project()
        self.assertEqual(edited["source"], original["source"])
        before[2]["ms"] += 10
        self.assertTrue(edited["clips"]["combo"]["doc"]["frames"] == before,
                        "Only the selected frame duration should change")

        p.click('[data-action="walk"]')
        expect(frames).not_to_have_count(40)
        p.click('[data-action="combo"]')
        expect(p.locator("#edited-hint")).to_be_visible()
        p.click("#creator-export")
        with p.expect_download() as download:
            p.click('[data-output="json"]')
        exported = json.loads(download.value.path().read_bytes())
        self.assertTrue(exported == edited["clips"]["combo"]["doc"],
                        "Switching actions discarded the hand-edited clip")

        # Replace the entire character so a stale clip cannot mask a failed import.
        p.fill("#character-brief", "초록색 갑옷의 로봇")
        p.click("#make-character")
        expect(frames).not_to_have_count(40)
        self.upload(edited)
        expect(frames).to_have_count(40)
        restored = self.project()
        for key in ("source", "points", "settings", "moves", "clips"):
            self.assertTrue(restored[key] == edited[key], f"Project lost {key} on import")

    def test_bundle_keeps_painted_pixels_after_flip(self):
        p = self.page
        p.click('[data-action="walk"]')
        p.click("#tweak-frames")
        p.click("#drawing", position={"x": 1, "y": 1})
        before = p.evaluate("sprite.frames[0].rows")
        self.assertNotEqual(before[0][0], ".")
        p.click("#apply-frames")
        p.click("#face-left")
        p.click('[data-action="idle"]')
        p.click("#creator-export")
        with p.expect_download() as job:
            p.click('[data-output="bundle"]')
        with ZipFile(job.value.path()) as archive:
            clips = [n for n in archive.namelist() if n.endswith(".sprite.json")]
            self.assertEqual(len(clips), 8)
            walk = json.loads(archive.read(next(n for n in clips if n.startswith("002-walk/"))))
            self.assertEqual(walk["frames"][0]["rows"], [line[::-1] for line in before])

    def test_mobile_controls_and_joint_pointer(self):
        p = self.page
        for w in (320, 390, 800, 1024):
            p.set_viewport_size({"width": w, "height": 810})
            self.assertLessEqual(p.evaluate("document.documentElement.scrollWidth"), w)
            self.assertGreater(p.locator("#vista").bounding_box()["height"], 120)
        p.click("#adjust-points")
        box = p.locator("#joint-canvas").bounding_box()
        p.mouse.move(box["x"] + box["width"] * 0.2, box["y"] + box["height"] * 0.2)
        p.mouse.down()
        p.mouse.move(box["x"] + box["width"] * 0.53, box["y"] + box["height"] * 0.35)
        p.mouse.up()
        p.click("#apply-points")
        self.assertEqual(self.project()["points"]["head"], [21, 15])

    def test_playback_and_independent_action_settings(self):
        p = self.page
        p.click('[data-action="walk"]')
        p.select_option("#creator-weapon", "dagger")
        p.click("#creator-play")
        p.wait_for_function("document.querySelector('#creator-scrub').value !== '0'")
        p.click("#creator-play")
        p.click('[data-action="combo"]')
        p.select_option("#creator-weapon", "greatsword")
        p.click('[data-action="walk"]')
        weapon = p.locator("#creator-weapon")
        expect(weapon).to_have_value("dagger")
        p.click("#creator-undo")
        expect(weapon).to_have_value("greatsword")
        p.click("#creator-redo")
        expect(weapon).to_have_value("dagger")

    def test_preset_transfer_cannot_overwrite_a_creator_clip(self):
        p = self.page
        p.click("#motion-tab")
        p.click('#roster [data-value="rogue"]')
        p.click('#motion-list [data-value="slash"]')
        p.click("#creator-tab")
        p.click('[data-action="walk"]')
        before = self.project()
        p.click("#tweak-frames")
        p.click("#more")
        expect(p.locator("#apply-frames")).to_be_visible()
        p.click("#motion-tab")
        for selector in ('#roster [data-value="rogue"]', '#motion-list [data-value="slash"]'):
            expect(p.locator(selector)).to_have_attribute("aria-pressed", "true")
        p.click("#to-pixel")
        expect(p.locator("#apply-frames")).to_be_hidden()
        self.assertIn("rogue", p.evaluate("sprite.name"))
        p.click("#creator-tab")
        self.assertEqual(self.project(), before)

    def test_invalid_project_preserves_work(self):
        self.page.click('[data-action="walk"]')
        before = self.project()
        source = before["source"]
        bad_clip = {**source, "frames": [{**source["frames"][0], "ms": 1}]}
        toast = self.page.locator("#toast")
        for key, invalid in (("points", {**before["points"], "head": [-1, -1]}),
                             ("clips", {"jump": {"doc": bad_clip}}),
                             ("settings", {**before["settings"], "action": "custom"})):
            with self.subTest(field=key):
                previous = toast.text_content()
                self.upload({**before, key: invalid})
                expect(toast).not_to_have_text(previous)
                expect(toast).to_be_visible()
                self.assertEqual(self.project(), before)

    def test_draw_and_transfer_source(self):
        p = self.page
        p.click("#creator-draw")
        expect(p.locator("#drawing")).to_be_visible()
        self.assertEqual(p.evaluate("sprite.frames[0].rows"), ["." * 32] * 32)
        p.click("#drawing")
        drawn = p.evaluate("sprite")
        self.assertEqual(sum(c != "." for row in drawn["frames"][0]["rows"] for c in row), 1)
        p.click("#use-pixel")
        expect(p.locator("#creator")).to_be_visible()
        self.assertEqual(self.project()["source"]["frames"], drawn["frames"])

    def test_import_sprite_and_adjust_head(self):
        p = self.page
        sprite = json.loads((ROOT / "skills/pixel-sprite/assets/knight.json").read_text())
        sprite["frames"] = sprite["frames"][:1]
        self.upload(sprite, "knight.sprite.json")
        p.wait_for_selector("#toast")
        original = self.project()
        self.assertEqual(original["source"]["frames"], sprite["frames"])
        x, y = original["points"]["head"]
        p.click("#adjust-points")
        expect(p.locator("#joint-x")).to_have_value(str(x))
        p.fill("#joint-x", str(x + 1))
        p.press("#joint-x", "Tab")
        p.click("#apply-points")
        updated = self.project()
        self.assertEqual(updated["points"], {**original["points"], "head": [x + 1, y]})
        self.assertEqual(updated["source"], original["source"])

    def test_png_sheet_preserves_frames_and_selected_source(self):
        p = self.page
        sheet = Image.new("RGBA", (32, 16))
        sheet.paste("#ee1122", (4, 2, 12, 14))
        sheet.paste("#3366ee", (20, 2, 28, 14))
        buffer = BytesIO()
        sheet.save(buffer, "PNG")
        p.set_input_files("#import-png-file", {
            "name": "sheet.png", "mimeType": "image/png", "buffer": buffer.getvalue(),
        })
        p.fill("#slice-width", "16")
        p.fill("#slice-height", "16")
        p.fill("#slice-ms", "140")
        p.fill("#slice-index", "3")
        expect(p.locator("#slice-import")).to_be_disabled()
        p.fill("#slice-index", "2")
        p.click("#slice-import")
        expect(p.locator("#creator-frames button")).to_have_count(2)
        project = self.project()
        self.assertEqual(project["settings"]["action"], "custom")
        clip = project["clips"]["custom"]["doc"]
        self.assertEqual(len(clip["frames"]), 2)
        for frame, color in zip(clip["frames"], ("#ee1122", "#3366ee")):
            self.assertEqual(frame["ms"], 140)
            self.assertEqual(frame["rows"][0], "." * 16)
            self.assertEqual(clip["palette"][frame["rows"][8][8]].lower(), color)
        source = project["source"]
        self.assertEqual(len(source["frames"]), 1)
        pixel = source["frames"][0]["rows"][8][8]
        self.assertEqual(source["palette"][pixel].lower(), "#3366ee")
        p.click('[data-action="walk"]')
        p.click('[data-action="custom"]')
        self.assertEqual(self.project()["clips"]["custom"]["doc"], clip)
