#!/usr/bin/env python3
"""Check a pixel-sprite source or render it to a PNG atlas, frames and a GIF."""

import argparse
import json
import re
import sys
from pathlib import Path
from tempfile import TemporaryDirectory


def unique_object(pairs):
    obj = {}
    for key, value in pairs:
        if key in obj:
            raise ValueError(f"duplicate JSON key {key!r}")
        obj[key] = value
    return obj


def require_keys(obj, keys, location):
    if not isinstance(obj, dict) or obj.keys() != set(keys):
        raise ValueError(f"{location} must be an object with exactly {', '.join(keys)}")


def load_sprite(source):
    limit = 8 * 1024 * 1024
    with source.open("rb") as stream:
        raw = stream.read(limit + 1)
    if len(raw) > limit:
        raise ValueError("sprite JSON exceeds 8 MiB")
    data = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique_object)
    require_keys(data, ("name", "palette", "frames"), "sprite")
    name, palette, frames = data["name"], data["palette"], data["frames"]
    if not isinstance(name, str) or not re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,47}", name):
        raise ValueError("name must match [a-z0-9][a-z0-9_-]{0,47}")
    if not isinstance(palette, dict) or not 1 <= len(palette) <= 62:
        raise ValueError("palette must be an object with 1 to 62 colors")
    for key, color in palette.items():
        if not re.fullmatch(r"[A-Za-z0-9]", key):
            raise ValueError(f"invalid palette key {key!r}, use a letter A-Z, a-z or digit 0-9")
        if not isinstance(color, str) or not re.fullmatch(r"#[0-9A-Fa-f]{6}", color):
            raise ValueError(f"palette key {key!r} needs a #RRGGBB color")
    if not isinstance(frames, list) or not 1 <= len(frames) <= 128:
        raise ValueError("frames must be an array of 1 to 128 frames")
    for i, frame in enumerate(frames, 1):
        require_keys(frame, ("ms", "rows"), f"frame {i}")
        ms, rows = frame["ms"], frame["rows"]
        if type(ms) is not int or not 20 <= ms <= 5000 or ms % 10:
            raise ValueError(f"frame {i}: ms must be an integer from 20 to 5000 in steps of 10")
        if not isinstance(rows, list) or not 1 <= len(rows) <= 128:
            raise ValueError(f"frame {i}: rows must be an array of 1 to 128 strings")
        if i == 1:
            height = len(rows)
        if len(rows) != height:
            raise ValueError(f"frame {i}: expected {height} rows, got {len(rows)}")
        for y, row in enumerate(rows, 1):
            label = f"frame {i}, row {y}"
            if not isinstance(row, str) or not 1 <= len(row) <= 128:
                raise ValueError(f"{label}: expected a string of 1 to 128 pixels")
            if i == y == 1:
                width = len(row)
            if len(row) != width:
                raise ValueError(f"{label}: expected {width} pixels, got {len(row)}")
            for x, pixel in enumerate(row, 1):
                if pixel != "." and pixel not in palette:
                    raise ValueError(f"{label}, column {x}: unknown pixel {pixel!r}")
    return data


def layout(data, columns):
    name, frames = data["name"], data["frames"]
    w, h = len(frames[0]["rows"][0]), len(frames[0]["rows"])
    rows = (len(frames) + columns - 1) // columns
    return {
        "name": name,
        "sheet": f"{name}.png",
        "width": columns * w,
        "height": rows * h,
        "columns": columns,
        "rows": rows,
        "duration_ms": sum(frame["ms"] for frame in frames),
        "frames": [
            {
                "file": f"frames/{name}-{i:02d}.png",
                "x": i % columns * w, "y": i // columns * h,
                "w": w, "h": h, "ms": frame["ms"],
            }
            for i, frame in enumerate(frames)
        ],
    }


def indexed_frame(frame, palette):
    from PIL import Image

    indices = {key: i for i, key in enumerate(palette, 1)}
    indices["."] = 0
    colors = bytes.fromhex("000000" + "".join(color[1:] for color in palette.values()))
    rows = frame["rows"]
    pixels = bytes(indices[p] for row in rows for p in row)
    image = Image.frombytes("P", (len(rows[0]), len(rows)), pixels)
    image.putpalette(colors)
    image.info["transparency"] = 0
    return image


def render(data, atlas, dest, scale):
    from PIL import GifImagePlugin, Image

    name = data["name"]
    sheet = Image.new("RGBA", (atlas["width"], atlas["height"]))
    (dest / "frames").mkdir()
    with (dest / f"{name}.gif").open("wb") as gif:
        for i, (frame, rect) in enumerate(zip(data["frames"], atlas["frames"])):
            w, h = rect["w"], rect["h"]
            image = indexed_frame(frame, data["palette"])

            # Stream full frames to keep identical poses and transparent pauses.
            # Pillow's save_all can merge frames and holds the whole loop in RAM.
            preview = image.resize((w * scale, h * scale), Image.Resampling.NEAREST)
            if i == 0:
                header, _ = GifImagePlugin.getheader(preview, info={"loop": 0})
                gif.writelines(header)
            gif.writelines(GifImagePlugin.getdata(
                preview, duration=frame["ms"], transparency=0, disposal=2
            ))

            # Do this last: RGBA conversion can mutate the internal RGB palette.
            rgba = image.convert("RGBA")
            rgba.save(dest / rect["file"])
            sheet.paste(rgba, (rect["x"], rect["y"]))
        gif.write(b";")
    sheet.save(dest / atlas["sheet"])
    (dest / f"{name}.json").write_text(json.dumps(atlas, indent=2) + "\n", "utf-8")


def export(data, atlas, source, out, scale):
    name = data["name"]
    files = [frame["file"] for frame in atlas["frames"]]
    files.extend([atlas["sheet"], f"{name}.gif", f"{name}.json"])
    source = source.resolve()
    frames = out / "frames"
    if frames.is_symlink():
        raise ValueError("output frames directory cannot be a symlink")
    for file in files:
        target = out / file
        if target.resolve() == source:
            raise ValueError(f"{target} would overwrite the source, choose another --out")
        if target.is_dir():
            raise ValueError(f"{target} is a directory")
    frames.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=out) as tmp:
        render(data, atlas, Path(tmp), scale)
        for file in files:
            (Path(tmp) / file).replace(out / file)
    extras = sorted(p.name for p in frames.glob(f"{name}-[0-9]*.png")
                    if f"frames/{p.name}" not in files)
    if extras:
        print("Warning: older or unrelated files excluded from the atlas:", *extras, file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="pixel-sprite JSON file")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true", help="validate without writing")
    mode.add_argument("--out", type=Path, help="export directory")
    parser.add_argument("--columns", type=int, help="sheet columns (default: all frames in one row)")
    parser.add_argument("--scale", type=int, default=8, help="GIF zoom from 1 to 16 (default: 8)")
    args = parser.parse_args()
    try:
        data = load_sprite(args.source)
        count = len(data["frames"])
        columns = args.columns if args.columns is not None else count
        if not 1 <= columns <= count:
            raise ValueError(f"--columns must be between 1 and {count}")
        if not 1 <= args.scale <= 16:
            raise ValueError("--scale must be between 1 and 16")
        atlas = layout(data, columns)
        if args.out is not None:
            export(data, atlas, args.source, args.out, args.scale)
    except ImportError:
        parser.error("export requires Pillow. Install the skill's requirements.txt")
    except (ValueError, OSError, RecursionError) as exc:
        parser.error(str(exc))
    first = atlas["frames"][0]
    result = f"{data['name']}: {first['w']}x{first['h']}, {count} frame(s), {atlas['duration_ms']} ms"
    print(result if args.check else f"{result} -> {args.out}")


if __name__ == "__main__":
    main()
