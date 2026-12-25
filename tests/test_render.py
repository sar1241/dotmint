"""Exercise the installed skill layout through its command line."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image


CLI = Path(__file__).resolve().parents[1] / "skills/pixel-sprite/scripts/render.py"


class RenderTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.source = self.root / "spark.json"
        self.out = self.root / "build"
        self.data = {
            "name": "spark",
            "palette": {"k": "#000000", "R": "#fF0021"},
            "frames": [
                {"ms": 20, "rows": ["k.R", "k.."]},
                {"ms": 90, "rows": ["k.R", "k.."]},
                {"ms": 5000, "rows": ["...", "..."]},
                {"ms": 120, "rows": ["..R", ".Rk"]},
            ],
        }
        self.write(self.data)

    def write(self, data):
        self.source.write_text(json.dumps(data), "utf-8")

    def cli(self, *args, error=None):
        run = subprocess.run([sys.executable, CLI, self.source, *args], cwd=self.root,
                             capture_output=True, text=True, timeout=10)
        self.assertEqual(run.returncode, 2 if error else 0, run.stderr)
        if error:
            self.assertIn(error, run.stderr)
        return run

    def metadata(self):
        return json.loads((self.out / "spark.json").read_text("utf-8"))

    def test_rejects_oversized_input_before_parsing(self):
        with self.source.open("ab") as stream:
            stream.truncate(8 * 1024 * 1024 + 1)
        self.cli("--check", error="exceeds 8 MiB")

    def test_check_does_not_write(self):
        self.assertIn("3x2, 4 frame(s), 5230 ms", self.cli("--check").stdout)
        self.assertEqual(list(self.root.iterdir()), [self.source])

    def test_atlas_png_and_gif_pixels_and_timing(self):
        self.cli("--out", self.out, "--columns", "3", "--scale", "5")
        meta = self.metadata()
        self.assertEqual((meta["columns"], meta["rows"]), (3, 2))
        self.assertEqual((meta["width"], meta["height"]), (9, 4))
        self.assertEqual(meta["duration_ms"], 5230)
        self.assertEqual(len(meta["frames"]), 4)
        with (Image.open(self.out / meta["sheet"], formats=["PNG"]) as sheet,
              Image.open(self.out / "spark.gif", formats=["GIF"]) as gif):
            self.assertEqual(sheet.size, (9, 4))
            self.assertIsNone(sheet.crop((3, 2, 9, 4)).getbbox())
            self.assertEqual(gif.size, (15, 10))
            self.assertEqual(gif.n_frames, 4)
            self.assertEqual(gif.info["loop"], 0)
            rgba = {".": (0, 0, 0, 0), "k": (0, 0, 0, 255), "R": (255, 0, 33, 255)}
            for i, frame in enumerate(self.data["frames"]):
                x, y = i % 3 * 3, i // 3 * 2
                rect = meta["frames"][i]
                self.assertEqual(rect, {
                    "file": f"frames/spark-{i:02d}.png", "x": x, "y": y,
                    "w": 3, "h": 2, "ms": frame["ms"],
                })
                expected = Image.new("RGBA", (3, 2))
                expected.putdata([rgba[key] for row in frame["rows"] for key in row])
                self.assertEqual(sheet.crop((x, y, x + 3, y + 2)), expected)
                with Image.open(self.out / rect["file"], formats=["PNG"]) as png:
                    self.assertEqual((png.mode, png.size), ("RGBA", expected.size))
                    self.assertEqual(png.tobytes(), expected.tobytes())
                gif.seek(i)
                self.assertEqual(gif.info["duration"], frame["ms"])
                scaled = expected.resize(gif.size, Image.Resampling.NEAREST)
                self.assertEqual(gif.convert("RGBA").tobytes(), scaled.tobytes())

    def test_reexport_rebuilds_manifest_and_warns_about_old_frames(self):
        self.cli("--out", self.out)
        self.assertEqual(self.metadata()["width"], 12)
        self.write({**self.data, "frames": self.data["frames"][:1]})
        result = self.cli("--out", self.out)
        self.assertIn("spark-03.png", result.stderr)
        self.assertEqual(len(self.metadata()["frames"]), 1)
        with Image.open(self.out / "spark.gif", formats=["GIF"]) as gif:
            self.assertEqual((gif.n_frames, gif.size), (1, (24, 16)))

    def test_output_guards(self):
        self.cli("--out", self.root, error="overwrite the source")
        self.assertEqual(json.loads(self.source.read_text("utf-8")), self.data)
        self.cli("--out", self.out, "--columns", "0", error="--columns must")
        self.cli("--out", self.out, "--scale", "17", error="--scale must")
        self.assertFalse(self.out.exists())

    def test_invalid_sources(self):
        first = self.data["frames"][0]
        for change, error in [
            ({"extra": True}, "exactly"),
            ({"name": "../escape"}, "name"),
            ({"palette": {".": "#000000"}}, "palette key"),
            ({"palette": {"a": "#abc"}}, "#RRGGBB"),
            ({"frames": [first] * 129}, "128 frames"),
            ({"frames": [dict(first, ms=25)]}, "frame 1: ms"),
            ({"frames": [dict(first, ms=20.0)]}, "frame 1: ms"),
            ({"frames": [first, dict(first, rows=["..."])]}, "frame 2: expected 2 rows"),
            ({"frames": [dict(first, rows=["...", "."])]}, "frame 1, row 2: expected 3"),
            ({"frames": [dict(first, rows=["..x"])]}, "frame 1, row 1, column 3"),
        ]:
            with self.subTest(error=error):
                self.write({**self.data, **change})
                self.cli("--check", error=error)
        self.source.write_text('{"palette":{"a":1,"a":2}}', "utf-8")
        self.cli("--check", error="duplicate JSON key")
        self.source.write_text("{", "utf-8")
        self.cli("--check", error="line 1 column")


if __name__ == "__main__":
    unittest.main()
