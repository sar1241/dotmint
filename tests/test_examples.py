"""Check that the shipped demos and editable sources stay in sync."""
import json
import unittest
from pathlib import Path

from PIL import Image, ImageColor

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "skills/pixel-sprite/assets"


class DemoTests(unittest.TestCase):
    def test_editor_has_every_sample(self):
        source = (ROOT / "docs/samples.js").read_text()
        data = json.loads(source.partition("const samples = ")[2].strip().removesuffix(";"))
        expected = [json.loads(p.read_text()) for p in sorted(ASSETS.glob("*.json"))]
        self.assertEqual(sorted(data, key=lambda sprite: sprite["name"]), expected)

    def test_poses_and_loops(self):
        for path in ASSETS.glob("*.json"):
            with self.subTest(asset=path.stem):
                data = json.loads(path.read_text())
                keys = {k: ImageColor.getcolor(v, "RGBA") for k, v in data["palette"].items()}
                keys["."] = (0, 0, 0, 0)
                with Image.open(ROOT / "examples" / (path.stem + ".gif"), formats=["GIF"]) as gif:
                    self.assertEqual(gif.n_frames, len(data["frames"]))
                    self.assertEqual(gif.info["loop"], 0)
                    for i, frame in enumerate(data["frames"]):
                        gif.seek(i)
                        self.assertEqual(gif.info["duration"], frame["ms"])
                        pixels = Image.new("RGBA", (24, 24))
                        pixels.putdata([keys[p] for row in frame["rows"] for p in row])
                        if path.stem in ("shroomcat", "knight", "potion"):
                            self.assertEqual(pixels.getbbox()[3] - 1, 22)
                        expected = pixels.resize((192, 192), Image.Resampling.NEAREST)
                        self.assertEqual(gif.convert("RGBA").tobytes(), expected.tobytes())
