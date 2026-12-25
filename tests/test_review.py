"""Loop review uses visible colors and treats frame 01 as a continuation."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image


SCRIPTS = Path(__file__).resolve().parents[1] / "skills/pixel-sprite/scripts"
sys.path.insert(0, str(SCRIPTS))
from review import ADDED, RECOLORED, REMOVED, STEADY, difference
sys.path.pop(0)


class ReviewTests(unittest.TestCase):
    def inspect_frames(self, *poses):
        with tempfile.TemporaryDirectory() as tmp:
            source, out = Path(tmp) / "sample.json", Path(tmp) / "review"
            source.write_text(json.dumps({
                "name": "sample",
                "palette": {"a": "#f00008", "b": "#F00008"},
                "frames": [{"ms": 120, "rows": rows} for rows in poses],
            }), "utf-8")
            run = subprocess.run([sys.executable, SCRIPTS / "review.py", source, "--out", out],
                                 capture_output=True, text=True, timeout=10)
            self.assertEqual(run.returncode, 0, run.stderr)
            sheet = out / "sample-review.png"
            self.assertEqual(list(out.iterdir()), [sheet])
            with Image.open(sheet, formats=["PNG"]) as image:
                self.assertEqual(image.format, "PNG")
                image.load()
            return run.stdout

    def test_visible_color_comparison(self):
        red, blue, clear = (255, 0, 0, 255), (0, 0, 255, 255), (0, 0, 0, 0)
        before, after = Image.new("RGBA", (5, 1)), Image.new("RGBA", (5, 1))
        before.putdata([clear, red, red, blue, clear])
        after.putdata([blue, clear, blue, blue, clear])
        diff, count = difference(before, after)
        self.assertEqual(count, 3)
        for i, color in enumerate((ADDED, REMOVED, RECOLORED, STEADY)):
            self.assertEqual(diff.getpixel((i, 0)), tuple(bytes.fromhex(color[1:])))

    def test_seam_outlier_and_baseline(self):
        report = self.inspect_frames(["..", ".."], ["a.", ".."], ["aa", ".."],
                                     ["aa", "a."], ["aa", "aa"])
        self.assertIn("600 ms", report)
        self.assertRegex(report, r"05 -> 01 +120 ms +4 px changed +empty frame")
        self.assertIn("y=0..1", report)
        self.assertIn("other transitions median 1 px", report)
        self.assertIn("Review the loop seam", report)

    def test_identical_holds_and_static_pose(self):
        report = self.inspect_frames(["a"], ["b"], ["a"])
        self.assertEqual(report.count("identical hold"), 3)
        self.assertNotIn("Review the loop seam", report)
        single = self.inspect_frames(["a"])
        self.assertNotIn("identical hold", single)
        self.assertNotIn("Loop seam", single)


if __name__ == "__main__":
    unittest.main()
