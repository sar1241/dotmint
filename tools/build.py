"""Validate the samples, refresh the editor and build a portable HTML file."""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skills/pixel-sprite"
WEB = ROOT / "docs"
sys.path.insert(0, str(SKILL / "scripts"))
from render import load_sprite


def select_target(source, *, public):
    """Read paired local/public branches without matching UI text or JS code.

    The source works directly in a browser: local content is live, the public
    alternative is a block comment. Branches may omit one side, but never nest.
    """
    result = []
    branch = None
    for number, line in enumerate(source.splitlines(keepends=True), 1):
        tag = line.strip()
        if tag in ("<!-- dotmint:local -->", "// dotmint:local") and branch is None:
            branch = "local"
        elif tag in ("<!-- dotmint:public", "/* dotmint:public") and branch != "public":
            branch = "public"
        elif tag in ("dotmint:end -->", "dotmint:end */") and branch == "public":
            branch = None
        elif tag == "// dotmint:end" and branch == "local":
            branch = None
        elif tag.startswith(("<!-- dotmint:", "// dotmint:", "/* dotmint:", "dotmint:end")):
            raise ValueError(f"Unexpected Dotmint build marker on line {number}")
        elif branch is None or public == (branch == "public"):
            result.append(line)
    if branch is not None:
        raise ValueError("Unclosed Dotmint build marker")
    return "".join(result)


def bundle(*, public=False):
    def source(name):
        text = (WEB / name).read_text("utf8")
        if public and name in ("samples.js", "poses.js"):
            # Omit generator header comments, including local repository paths.
            text = re.sub(r"\A(?://[^\n]*\n)+", "", text)
        return select_target(text, public=public)

    html = source("index.html")
    # Standalone downloads and Pages include the software license without
    # making another request or bundling the rest of the repository.
    notice = (ROOT / "LICENSE").read_text("utf8").strip()
    if "--" in notice or "<" in notice or not notice.startswith("MIT License\n"):
        raise ValueError("Invalid software license notice")
    html = html.replace("</head>", f"<!--\n{notice}\n-->\n</head>", 1)
    for name in ("studio.css", "creator.css"):
        html = html.replace(f'<link rel="stylesheet" href="{name}">', f"<style>\n{source(name)}</style>")

    # Keep both applications in exactly the same dependency order as index.html.
    def inline(match):
        return f"<script>\n{source(match.group(1))}</script>"

    return re.sub(r'<script src="([a-z]+\.js)"></script>', inline, html)


def build():
    names = ["shroomcat", "knight", "sprout", "potion"]
    sprites = [load_sprite(SKILL / "assets" / (name + ".json")) for name in names]
    assert names == [sprite["name"] for sprite in sprites]
    packed = json.dumps(sprites, separators=(",", ":"))
    (WEB / "samples.js").write_text(
        "// Generated from skills/pixel-sprite/assets by tools/build.py\n"
        f"const samples = {packed};\n", encoding="utf8"
    )
    output = ROOT / "dist/Dotmint.html"
    output.parent.mkdir(exist_ok=True)
    output.write_bytes(bundle().encode("utf8"))
    print(output)


if __name__ == "__main__":
    build()
