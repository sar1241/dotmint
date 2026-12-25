"""Decode the browser export independently with Pillow."""

import io
import json
import random
import shutil
import string
import subprocess
import unittest
from pathlib import Path

from PIL import Image, ImageColor


ENCODER = Path(__file__).resolve().parents[1] / "docs" / "gif.js"
RUN = """
const fs = require("node:fs");
const vm = require("node:vm");
const context = {};
vm.runInNewContext(fs.readFileSync(process.argv[1], "utf8"), context);
const [sprite, scale] = JSON.parse(fs.readFileSync(0, "utf8"));
process.stdout.write(context.encodeGIF(sprite, scale));
"""


@unittest.skipUnless(shutil.which("node"), "Node.js is needed for browser GIF tests")
class BrowserGIFTests(unittest.TestCase):
    def check_export(self, palette, frames, scale):
        sprite = {"name": "test", "palette": palette, "frames": frames}
        result = subprocess.check_output(
            ["node", "-e", RUN, str(ENCODER)],
            input=json.dumps([sprite, scale]).encode(),
        )
        colors = {k: ImageColor.getcolor(v, "RGBA") for k, v in palette.items()}
        colors["."] = (0, 0, 0, 0)
        with Image.open(io.BytesIO(result), formats=["GIF"]) as gif:
            self.assertEqual(gif.format, "GIF")
            self.assertEqual(gif.info["loop"], 0)
            self.assertEqual(gif.n_frames, len(frames))
            for index, frame in enumerate(frames):
                gif.seek(index)
                self.assertEqual(gif.info["duration"], frame["ms"])
                rows = frame["rows"]
                w, h = len(rows[0]), len(rows)
                self.assertEqual(gif.size, (w * scale, h * scale))
                expected = Image.new("RGBA", (w, h))
                expected.putdata([colors[k] for row in rows for k in row])
                expected = expected.resize(gif.size, Image.Resampling.NEAREST)
                self.assertEqual(gif.convert("RGBA").tobytes(), expected.tobytes())
        return len(result)

    def test_transparency_and_distinct_frame_holds(self):
        frames = [
            {"ms": 20, "rows": ["kkk.", ".rr."]},
            {"ms": 130, "rows": ["..k.", "r..r"]},
            {"ms": 5000, "rows": ["..k.", "r..r"]},
            {"ms": 80, "rows": ["....", "...."]},
        ]
        for scale in [1, 2, 4, 8]:
            with self.subTest(scale=scale):
                self.check_export({"k": "#000000", "r": "#FA6051"}, frames, scale)

    def test_single_color_and_long_run(self):
        self.check_export({"0": "#ffffff"}, [{"ms": 100, "rows": ["0"]}], 1)
        size = self.check_export(
            {"0": "#ffffff"}, [{"ms": 100, "rows": ["0" * 128] * 128}], 8
        )
        self.assertLess(size, 4096)

    def test_lzw_width_changes_and_dictionary_resets(self):
        keys = string.ascii_letters + string.digits
        rng = random.Random(77)
        palette = {k: f"#{i * 200301:06x}" for i, k in enumerate(keys)}
        rows = ["".join(rng.choices(keys + ".", k=128)) for _ in range(128)]
        self.check_export(palette, [{"ms": 100, "rows": rows}], 1)


if __name__ == "__main__":
    unittest.main()
