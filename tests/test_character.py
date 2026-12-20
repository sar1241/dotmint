"""Render offline character combinations and check their actual pixels."""
import json
from pathlib import Path
import shutil
import subprocess
import unittest

from tools.check_public import scan

SOURCE = Path(__file__).resolve().parents[1] / "docs" / "character.js"
BRIEFS = [
    "민트색 머리와 주황색 목도리를 한 여우 귀 모험가",
    "은발에 남색 망토를 입은 달빛 마법사",
    "붉은 투구와 황금 갑옷을 입은 사막 전사",
    "보라색 후드에 초록 눈을 가진 고양이 도적",
    "A red robot with blue eyes",
]


def make(pairs):
    # Keep descriptions out of the program source, including punctuation.
    script = SOURCE.read_text("utf-8") + """
const pairs = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
process.stdout.write(JSON.stringify(pairs.map(args => characterMaker.create(...args))));
"""
    out = subprocess.run(["node", "-e", script], input=json.dumps(pairs), text=True,
                         capture_output=True, timeout=15, check=True)
    return json.loads(out.stdout)


@unittest.skipUnless(shutil.which("node"), "Node.js is needed for character tests")
class CharacterTests(unittest.TestCase):
    def test_native_size_palette_and_contact(self):
        scan(SOURCE.read_text("utf-8"))
        prompts = BRIEFS + [
            "검은 뿔이 달린 청록색 장발 마법사", "짙은 피부의 금발 엘프 궁수",
            "고글을 쓴 곱슬머리 기공사", "흰 수염을 기른 드워프 해적",
            "A smiling princess with round glasses and a green robe",
            "검은색 갑옷과 은발의 토끼 검사", "보라 공작새의 꿈", "", "🪶'{}",
        ]
        for doc in make([[prompt, n] for prompt in prompts for n in range(3)]):
            self.assertEqual(set(doc), {"name", "palette", "frames"})
            self.assertRegex(doc["name"], r"^[a-z0-9][a-z0-9_-]{0,47}$")
            self.assertEqual(len(doc["frames"]), 1)
            frame = doc["frames"][0]
            self.assertEqual(frame["ms"], 100)
            rows = frame["rows"]
            self.assertEqual(len(rows), 44)
            self.assertTrue(all(len(row) == 40 for row in rows))
            self.assertEqual(set("".join(rows)), set(doc["palette"]) | {"."})
            for key, value in doc["palette"].items():
                self.assertRegex(key, r"^[a-zA-Z0-9]$")
                self.assertRegex(value, r"^#[0-9a-fA-F]{6}$")
            self.assertEqual(rows[0], "."*40)
            self.assertTrue(all(row[0] == row[-1] == "." for row in rows))
            self.assertEqual(max(i for i, row in enumerate(rows) if row.strip(".")), 41)
            for x, y in [(22, 16), (14, 32), (30, 31), (22, 32), (17, 41), (27, 41)]:
                self.assertNotEqual(rows[y][x], ".", (doc["name"], x, y))

    def test_colors_belong_to_named_parts(self):
        # Look in a relevant rectangle, not just anywhere in the palette.
        expected = [
            [(10, 3, 32, 14, "#20baa0"), (1, 20, 16, 27, "#f46a1f")],
            [(10, 16, 20, 24, "#859abc"), (5, 28, 14, 36, "#354780")],
            [(10, 6, 33, 15, "#ce3142"), (10, 24, 32, 33, "#e69a2c")],
            [(11, 6, 32, 16, "#733daf"), (20, 15, 31, 20, "#82de69")],
            [(12, 8, 31, 14, "#ce3142"), (18, 15, 33, 19, "#366bd5")],
        ]
        for doc, regions in zip(make([[s] for s in BRIEFS]), expected):
            for x, y, right, bottom, tone in regions:
                region = doc["frames"][0]["rows"][y:bottom]
                visible = {doc["palette"].get(k) for row in region for k in row[x:right]}
                self.assertIn(tone, visible, doc["name"])

    def test_deterministic_and_structurally_different_variants(self):
        for prompt in BRIEFS:
            a, b, c, d = make([[prompt], [prompt, 1], [prompt, 2], [prompt, 0]])
            self.assertEqual(a, d)
            self.assertEqual(3, len({tuple(doc["frames"][0]["rows"]) for doc in (a, b, c)}))
