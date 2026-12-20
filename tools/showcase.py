"""Draw the README animation from the bundled sprite grids. Requires Pillow."""

import json
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "skills" / "pixel-sprite" / "assets"
WIDTH, HEIGHT, SCALE = 180, 55, 5
STEPS, DELAY = 56, 60
PARTY = (("sprout", 36, 18), ("shroomcat", 72, 22),
         ("knight", 108, 22), ("potion", 144, 22))

# The same hand-picked colors are used in every frame, with no GIF dithering.
COLORS = {}


def ink(code):
    return COLORS.setdefault(bytes.fromhex(code.lstrip("#")), len(COLORS))


def sprite(name):
    doc = json.loads((ASSETS / f"{name}.json").read_text(encoding="utf8"))
    palette = {symbol: ink(color) for symbol, color in doc["palette"].items()}
    return [
        (frame["ms"], [(x, y, palette[pixel])
                       for y, row in enumerate(frame["rows"])
                       for x, pixel in enumerate(row) if pixel != "."])
        for frame in doc["frames"]
    ]


def pose(clip, step):
    # Fit the nearest integer number of full cycles to the scene's loop.
    # Variable-length poses keep their proportions, including the cat's long hold.
    period = sum(ms for ms, _ in clip)
    cycles = max(1, round(DELAY * STEPS / period))
    elapsed = (step * cycles % STEPS) * period // STEPS
    for ms, pixels in clip:
        if elapsed < ms:
            return pixels
        elapsed -= ms


def sky(draw):
    bands = [
        "312b65", "38316f", "43397e", "50418f", "5f499f", "7355ad",
        "845fbd", "956cca", "ab7ed3", "c38bda", "d696d7", "eba2d3",
        "f8b1cd", "ffc1c1", "ffd1ba", "ffe1bd",
    ]
    for i, color in enumerate(bands):
        draw.rectangle((0, i * 2, WIDTH, i * 2 + 1), ink(color))
    # Crescent and two rings of twilight.
    for y in range(21):
        for x in range(14, 36):
            radius = (x - 25) ** 2 + (y - 11) ** 2
            cutout = (x - 28) ** 2 + (y - 9) ** 2
            if radius <= 85 and cutout > 38:
                color = "ffd09f" if radius <= 42 else bands[y // 2 + 1]
                if radius <= 32:
                    color = "fff2c8"
                draw.point((x, y), ink(color))

    # Long, low clouds.
    for x, y, w in [(0, 17, 12), (29, 20, 17), (116, 23, 22), (156, 16, 24)]:
        for a, b, dy in [(6, 10, -2), (3, 13, -1), (-1, w, 0), (-5, -3, 0), (7, w + 5, 1)]:
            draw.line((x + a, y + dy, x + b, y + dy), ink(bands[(y + dy) // 2 + 1]))


def pine(draw, x, base, height, shade):
    for y in range(height):
        width = (y + 1) // 5 + (y % 5) // 3
        draw.line((x - width, base - height + y, x + width, base - height + y), shade)


def forest(draw):
    rng = Random(153)
    for color, peaks in [
        ("b77cc2", [(0, 26), (16, 22), (34, 30), (58, 24), (72, 31),
                    (90, 23), (103, 30), (126, 24), (145, 29), (164, 22), (179, 25)]),
        ("8e65b0", [(0, 24), (22, 31), (37, 28), (56, 35), (78, 28),
                    (99, 33), (117, 29), (147, 32), (170, 24), (179, 26)]),
    ]:
        draw.polygon(peaks + [(179, 42), (0, 42)], ink(color))
    for depth, color in enumerate(["7159a2", "53447e", "363960"]):
        shade = ink(color)
        for x in range(-3, WIDTH + 5, 3 + depth):
            edge = max(0, 22 - min(x, WIDTH - x))
            height = rng.randint(8, 12) - 2 * depth + int(edge * 0.6)
            pine(draw, x, 43, height, shade)
    for x, h in [(0, 31), (11, 22), (18, 15), (160, 16), (171, 25), (179, 29)]:
        pine(draw, x, 43, h, ink("28264d"))


def meadow(draw):
    rng = Random(429)
    for y, color in [(41, "4cad89"), (42, "98da92"), (43, "62bf89"),
                     (46, "38787b"), (48, "284760"), (50, "272547")]:
        draw.rectangle((0, y, WIDTH, HEIGHT), ink(color))
    for x in range(WIDTH):
        tip = rng.choice([40, 41, 41, 42])
        draw.line((x, tip, x, 42), ink(rng.choice(["98da92", "65c38e", "ace296"])))
        if rng.random() < 0.45:
            draw.point((x, tip - 1), ink("67b991"))
        edge = rng.choice([45, 46, 46, 47])
        draw.line((x, 45, x, edge), ink("50a582"))
        draw.line((x, 48, x, edge + 3), ink("284760"))
    for _ in range(66):
        x, y = rng.randrange(WIDTH), rng.randrange(51, HEIGHT)
        draw.line((x, y, x + rng.randrange(3), y), ink("3c345d"))
    for _ in range(40):
        x, y = rng.randrange(WIDTH), rng.randrange(42, 46)
        draw.line((x, y, x + rng.randrange(3), y), ink("a0dc90"))
    for x, h, petals in [(5, 4, "ff958a"), (12, 6, "ffcf67"), (17, 3, "ffcc8d"),
                         (53, 3, "ff95ad"), (90, 4, "ffcf67"), (126, 3, "ffa2bf"),
                         (162, 4, "ffcf67"), (169, 6, "ff958a"), (175, 3, "ffcf67")]:
        y = 43 - h
        draw.line((x, y, x, 43), ink("378780"))
        draw.point((x - 1, y + 2), ink("97dc80"))
        draw.point((x + 1, y + 3), ink("388075"))
        draw.line((x - 1, y, x + 1, y), ink(petals))
        draw.line((x, y - 1, x, y + 1), ink(petals))
        draw.point((x, y), ink("fff2ad"))


# Chunky, hand-plotted ten-pixel capitals.
GLYPHS = {
    "D": ["######..", "#######.", "###..###", "###..###", "###..###",
          "###..###", "###..###", "###..###", "#######.", "######.."],
    "O": [".######.", "########", "###..###", "###..###", "###..###",
          "###..###", "###..###", "###..###", "########", ".######."],
    "T": ["########", "########"] + ["..####.."] * 8,
    "M": ["###....###", "####..####", "####..####", "##########", "##########",
          "###.##.###", "###.##.###", "###....###", "###....###", "###....###"],
    "I": ["####"] * 10,
    "N": ["###...###", "####..###", "####..###", "#####.###", "#########",
          "###.#####", "###..####", "###..####", "###...###", "###...###"],
}


def wordmark(draw):
    cursor = 57
    pixels = []
    for i, char in enumerate("DOTMINT"):
        glyph = GLYPHS[char]
        for y, row in enumerate(glyph):
            for x, mark in enumerate(row):
                if mark == "#":
                    pixels.append((cursor + x, y + 5, i < 3))
        cursor += len(glyph[0]) + 2
    for x, y, _ in pixels:
        draw.rectangle((x - 1, y - 1, x + 1, y + 3), ink("272043"))
    for x, y, warm in pixels:
        draw.point((x, y + 2), ink("c26264" if warm else "298994"))
    for x, y, warm in pixels:
        ramp = ("fffce9", "fff0bc", "ffc484") if warm else ("d6fff1", "83ffcf", "49dbbd")
        draw.point((x, y), ink(ramp[(y >= 7) + (y >= 12)]))


def stars(draw, step):
    rng = Random(72)
    for _ in range(52):
        x, y = rng.randint(2, WIDTH - 3), rng.randint(1, 20)
        if (52 <= x <= 128 and y < 19) or (x - 25) ** 2 + (y - 11) ** 2 < 92:
            continue
        phase = (step + rng.randrange(STEPS)) % 28
        draw.point((x, y), ink("ffe5be" if phase < 6 else "ad95da"))
    for x, y, offset in [(9, 7, 1), (41, 5, 6), (49, 12, 2),
                         (131, 10, 4), (150, 5, 12), (171, 10, 26)]:
        phase = (step + offset) % 28
        r = 2 if phase < 5 else 1 if phase < 12 or phase > 24 else 0
        draw.line((x, y - r, x, y + r), ink("ffe5a3"))
        draw.line((x - r, y, x + r, y), ink("ffe5a3"))
        draw.point((x, y), ink("fffce9"))
    # A single falling star with a short, tapering trail.
    age = step - 14
    if 0 <= age < 17:
        tail = ("fffbe2", "fff3ce", "fdd9be", "ecb6c6", "cc98c8", "aa83ca")
        for t in range(max(0, age - len(tail) + 1), min(12, age + 1)):
            x, y = 166 - 2 * t, 4 + t
            draw.line((x, y, x + 1, y), ink(tail[age - t]))
            if t == age:
                draw.line((x, y - 1, x, y + 1), ink("fffbe2"))


def render(step, party):
    image = Image.new("P", (WIDTH, HEIGHT))
    draw = ImageDraw.Draw(image)
    sky(draw)
    stars(draw, step)
    forest(draw)
    meadow(draw)
    wordmark(draw)
    for x, y, clip in party:
        draw.ellipse((x - 9, 43, x + 8, 45), ink("367074"))
        for dx, dy, color in pose(clip, step):
            draw.point((x - 12 + dx, y + dy), color)
    return image.resize((WIDTH * SCALE, HEIGHT * SCALE), Image.Resampling.NEAREST)


def main():
    party = [(x, y, sprite(name)) for name, x, y in PARTY]
    frames = [render(i, party) for i in range(STEPS)]
    palette = b"".join(COLORS)
    for frame in frames:
        frame.putpalette(palette)
    frames[0].save(ROOT / "examples" / "dotmint.gif", save_all=True,
                   append_images=frames[1:], duration=DELAY, loop=0, optimize=False)


if __name__ == "__main__":
    main()
