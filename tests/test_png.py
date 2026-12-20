"""Decode generated sheets under the public offline policy, without external assets."""

import io
import os
import shutil
import unittest
from pathlib import Path

from PIL import Image

from tools.public_policy import add_policy

try:
    from playwright.sync_api import Error as PlaywrightError, sync_playwright
except ImportError:
    sync_playwright = None


JS = Path(__file__).resolve().parents[1] / "docs/png.js"


def png(image, **options):
    buffer = io.BytesIO()
    image.save(buffer, format="PNG", **options)
    return buffer.getvalue()


@unittest.skipUnless(sync_playwright, "Install Playwright and Chromium for PNG tests")
class PNGTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        engine = sync_playwright().start()
        cls.addClassCleanup(engine.stop)
        cls.browser = engine.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"))
        cls.addClassCleanup(cls.browser.close)
        script = JS.read_text(encoding="utf8")
        cls.html = add_policy('<meta charset="utf-8"><style>canvas{display:block}</style>'
                              '<input type="file" multiple><canvas></canvas><script>' + script + '</script>')

    def setUp(self):
        p = self.page = self.browser.new_page(offline=True)
        self.addCleanup(p.close)
        self.errors = []
        p.on("request", lambda req: self.errors.append(req.url))
        p.on("pageerror", lambda e: self.errors.append(str(e)))
        p.on("console", lambda msg: self.errors.append(msg.text) if msg.type == "error" else None)
        p.set_content(self.html)

    def tearDown(self):
        self.assertEqual([], self.errors)

    def upload(self, *files):
        self.page.set_input_files("input", [
            {"name": "private-file.png", "mimeType": "image/png", "buffer": data} for data in files
        ])

    def read(self, image):
        self.upload(png(image))
        self.page.evaluate("async () => { window.sheet = await spritePNG.read(document.querySelector('input').files[0]); }")

    def cut(self, width, height, **args):
        return self.page.evaluate("opts => sheet.slice(opts)", dict(width=width, height=height, **args))

    def test_margins_spacing_order_and_alpha(self):
        sheet = Image.new("RGBA", (7, 5), "#ff00ff")
        sheet.putpixel((1, 1), (255, 0, 0, 255))
        sheet.putpixel((2, 1), (0, 255, 0, 127))
        sheet.putpixel((4, 1), (0, 0, 255, 128))
        sheet.putpixel((5, 1), (255, 0, 0, 255))
        sheet.putpixel((1, 3), (0, 0, 0, 0))
        sheet.putpixel((2, 3), (0, 0, 0, 0))
        sheet.putpixel((4, 3), (0, 0, 0, 255))
        sheet.putpixel((5, 3), (0, 255, 0, 255))
        self.read(sheet)
        preview = self.page.evaluate("""() => {
            const c = document.querySelector("canvas");
            sheet.draw(c);
            const ctx = c.getContext("2d");
            const sample = [...ctx.getImageData(4,1,1,1).data];
            ctx.clearRect(0,0,c.width,c.height);
            return [sheet.width,sheet.height,c.width,c.height,sample];
        }""")
        self.assertEqual(preview, [7, 5, 7, 5, [0, 0, 255, 128]])
        cut = self.cut(2, 1, gap=1, margin=1, ms=140)
        self.assertTrue(cut["translucent"])
        self.assertFalse(cut["quantized"])
        self.assertEqual(cut["doc"], {
            "name": "imported-sprite",
            "palette": {"a": "#ff0000", "b": "#0000ff", "c": "#000000", "d": "#00ff00"},
            "frames": [{"rows": [row], "ms": 140} for row in ("a.", "ba", "..", "cd")],
        })
        compact = self.cut(2, 1, gap=1, margin=1, skipEmpty=True)
        self.assertEqual(compact["doc"]["frames"], [{"rows": [row], "ms": 100} for row in ("a.", "ba", "cd")])

    def test_grid_and_frame_limits(self):
        self.read(Image.new("RGBA", (129, 1), "blue"))
        for opts in ({"width": 0}, {"width": 129}, {"height": -1}, {"width": 2}, {"width": 2.5},
                     {"gap": -1}, {"margin": 65}, {"ms": 21}, {"ms": 0}, {"ms": 5010}, {},
                     {"skipEmpty": True}):
            msg = self.page.evaluate("""opts => {
                try { sheet.slice(opts); return ""; } catch (e) { return e.message; }
            }""", {"width": 1, "height": 1, **opts})
            self.assertRegex(msg, "[가-힣]")
        padded = Image.new("RGBA", (129, 1))
        padded.paste("green", (0, 0, 128, 1))
        self.read(padded)
        self.assertEqual(len(self.cut(1, 1, skipEmpty=True)["doc"]["frames"]), 128)
        self.read(Image.new("RGBA", (1, 1)))
        blank = self.cut(1, 1)["doc"]
        self.assertTrue(blank["palette"])
        self.assertEqual(blank["frames"][0]["rows"], ["."])
        self.assertRaisesRegex(PlaywrightError, "빈 칸", self.cut, 1, 1, skipEmpty=True)

    def test_palette_and_deterministic_reduction(self):
        gray = Image.new("L", (62, 1))
        gray.putdata(list(range(62)))
        self.read(gray)
        exact = self.cut(31, 1)
        self.assertFalse(exact["quantized"])
        self.assertFalse(exact["translucent"])
        self.assertEqual(len(exact["doc"]["palette"]), 62)
        gradient = Image.new("RGB", (128, 128))
        gradient.putdata([(2*x, 2*y, x+y) for y in range(128) for x in range(128)])
        self.read(gradient)
        result = self.cut(64, 64)
        self.assertTrue(result["quantized"])
        self.assertEqual(result, self.cut(64, 64))
        colors = result["doc"]["palette"]
        self.assertEqual(len(colors), 62)
        for key, color in colors.items():
            self.assertRegex(key, r"^[a-zA-Z0-9]$")
            self.assertRegex(color, r"^#[0-9a-f]{6}$")
        # Check that the global palette preserves the original color regions.
        for i, frame in enumerate(result["doc"]["frames"]):
            for y, row in enumerate(frame["rows"]):
                for x, code in enumerate(row):
                    actual = bytes.fromhex(colors[code][1:])
                    expected = gradient.getpixel((x + (i%2)*64, y + (i//2)*64))
                    self.assertLess(max(abs(a-b) for a, b in zip(actual, expected)), 40)

    def test_reject_invalid_oversize_and_animated_input(self):
        image = Image.new("RGB", (2, 2), "red")
        data = png(image)
        corrupt = bytearray(data)
        corrupt[-17] ^= 1
        animation = png(image, save_all=True, append_images=[Image.new("RGB", image.size, "blue")])
        self.upload(b"", b"not a PNG", data[:-2], bytes(corrupt), animation,
                    png(Image.new("L", (4097, 1))), png(Image.new("L", (1, 4097))))
        messages = self.page.evaluate("""async () => {
            const files = [...document.querySelector('input').files, new Blob([new Uint8Array(16*1024*1024+1)])];
            return Promise.all(files.map(async file => {
                try { await spritePNG.read(file); return ""; } catch (e) { return e.message; }
            }));
        }""")
        for msg in messages:
            self.assertRegex(msg, "[가-힣]")
        self.assertIn("움직이는", messages[4])
        self.assertIn("4096", messages[5])
        self.assertIn("4096", messages[6])
        self.assertIn("16MB", messages[7])

    def test_parallel_reads_keep_independent_pixels(self):
        self.upload(png(Image.new("RGB", (3, 2), "red")), png(Image.new("RGB", (1, 1), "blue")))
        pairs = self.page.evaluate("""async () => {
            const sheets = await Promise.all(Array.from(document.querySelector("input").files, spritePNG.read));
            return sheets.map(sheet => {
                const {doc} = sheet.slice({width:1,height:1});
                return [doc.frames.length,doc.palette.a];
            });
        }""")
        self.assertEqual(pairs, [[6, "#ff0000"], [1, "#0000ff"]])
