#!/usr/bin/env python3
"""Compare each pose to the preceding one, including the return to frame 01."""

import argparse
from functools import lru_cache
from math import ceil, sqrt
from pathlib import Path
from statistics import median

from render import indexed_frame, load_sprite

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    raise SystemExit("Review requires Pillow. Install the skill's requirements.txt")


BG, CARD, PANEL = "#161823", "#262d3e", "#191e2c"
INK, MUTED = "#f5f8ff", "#b9c7db"
ADDED, REMOVED, RECOLORED, STEADY = "#81f4c8", "#ff907b", "#ffda78", "#51617a"


def difference(before, after):
    """Compare visible colors, so two symbols for the same color are a hold."""
    diff = Image.new("RGB", after.size, PANEL)
    old, new = before.load(), after.load()
    pen = ImageDraw.Draw(diff)
    count = 0
    for y in range(after.height):
        for x in range(after.width):
            a, b = old[x, y], new[x, y]
            if not (a[3] or b[3]):
                continue
            count += a != b
            if a == b:
                color = STEADY
            elif not a[3]:
                color = ADDED
            elif not b[3]:
                color = REMOVED
            else:
                color = RECOLORED
            pen.point((x, y), color)
    return diff, count


@lru_cache(maxsize=8)
def font(size):
    try:
        return ImageFont.load_default(size=size)
    except TypeError:  # Pillow 10.0 has a fixed-size bitmap font.
        return ImageFont.load_default()


def checker(side):
    tile = Image.new("RGB", (side, side), "#f5f6fc")
    draw = ImageDraw.Draw(tile)
    for y in range(0, side, 12):
        for x in range(y % 24, side, 24):
            draw.rectangle((x, y, x + 11, y + 11), fill="#e4e8f2")
    return tile


def review(data):
    frames = data["frames"]
    poses = [indexed_frame(frame, data["palette"]).convert("RGBA") for frame in frames]
    n = len(frames)
    w, h = poses[0].size
    total = sum(frame["ms"] for frame in frames)
    cols = min(n, 8, ceil(sqrt(n * 1.5)))
    side = 300 if n == 1 else 208 if n <= 4 else 184 if n <= 12 else 144
    zoom = min(24, (side - 16) // max(w, h))
    size = w * zoom, h * zoom
    card_w, card_h = 2 * side + 40, side + 60
    width = cols * (card_w + 12) + 36
    canvas = Image.new("RGB", (width, 122 + ceil(n / cols) * (card_h + 12)), BG)
    draw = ImageDraw.Draw(canvas)

    def label(x, y, text, color=INK, px=15, align="l"):
        face = font(px)
        if align == "r":
            x -= draw.textlength(text, font=face)
        draw.text((x, y), text, font=face, fill=color)

    for i, color in enumerate((ADDED, RECOLORED, REMOVED, STEADY)):
        x, y = 24 + i % 2 * 14, 22 + i // 2 * 14
        draw.rectangle((x, y, x + 10, y + 10), color)
    title = data["name"]
    title_size = min(26, int(26 * (width - 370) / draw.textlength(title, font=font(26))))
    label(62, 34 - title_size // 2, title, px=title_size)
    metrics = f"{w} x {h} px    /    {n} frame{'s' if n > 1 else ''}    /    {total} ms"
    label(width - 24, 27, metrics, MUTED, align="r")
    label(24, 71, "Changes from previous pose", MUTED)
    for i, (word, color) in enumerate((
        ("Added", ADDED), ("Removed", REMOVED), ("Recolored", RECOLORED), ("Steady", STEADY)
    )):
        x = 258 + i * 106
        draw.rectangle((x, 73, x + 10, 83), color)
        label(x + 18, 71, word, px=14)

    board = checker(side)
    changes, bottoms = [], []
    print(f"{title}  |  {metrics}  |  rows measured from y=0")
    for i, (pose, frame) in enumerate(zip(poses, frames)):
        prev = i or n
        diff, changed = difference(poses[i - 1], pose)
        changes.append(changed)
        bbox = pose.getbbox()
        if bbox:
            bottoms.append(bbox[3] - 1)
        ground = f"bottom {bbox[3] - 1}" if bbox else "empty frame"
        hold = " (identical hold)" if n > 1 and not changed else ""
        print(f"{prev:02d} -> {i + 1:02d}   {frame['ms']:4d} ms   {changed:5d} px changed   {ground}{hold}")

        x = 24 + (i % cols) * (card_w + 12)
        y = 110 + (i // cols) * (card_h + 12)
        draw.rounded_rectangle((x, y, x + card_w, y + card_h), radius=12, fill=CARD)
        x += 14
        right = x + side + 12
        label(x, y + 13, f"{i + 1:02d}", ADDED, 19)
        label(x + side, y + 16, f"{frame['ms']} ms", align="r")
        label(right, y + 16, f"{prev:02d} -> {i + 1:02d}", MUTED, 14)
        label(right + side, y + 16, f"{changed} px", MUTED, 14, "r")
        y += 44
        canvas.paste(board, (x, y))
        draw.rectangle((right, y, right + side - 1, y + side - 1), PANEL)
        dx, dy = (side - size[0]) // 2, (side - size[1]) // 2
        enlarged = pose.resize(size, Image.Resampling.NEAREST)
        canvas.paste(enlarged, (x + dx, y + dy), enlarged)
        canvas.paste(diff.resize(size, Image.Resampling.NEAREST), (right + dx, y + dy))

    if bottoms:
        print(f"Lowest visible row: y={min(bottoms)}..{max(bottoms)} (nonempty poses)")
    if n > 2:
        typical = median(changes[1:])
        print(f"Loop seam: {changes[0]} px changed, other transitions median {typical:g} px")
        if changes[0] > max(1, 2.5 * typical):
            print("Review the loop seam. Is the larger change intentional?")
    return canvas


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    try:
        sprite = load_sprite(args.source)
        target = args.out / f"{sprite['name']}-review.png"
        if target.is_symlink() or target.resolve() == args.source.resolve():
            raise ValueError(f"unsafe output {target}, choose another --out")
        args.out.mkdir(parents=True, exist_ok=True)
        review(sprite).save(target)
        print(target)
    except (ValueError, OSError, RecursionError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
