"""Pack the editor's hand-drawn motion references without requiring a CDN."""
import base64
import gzip
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "skills/pixel-sprite/scripts"))
from render import load_sprite


def pack(files):
    poses = {}
    for path in files:
        data = load_sprite(path)
        raw = json.dumps(data, separators=(",", ":")).encode()
        poses[data["name"]] = base64.b64encode(gzip.compress(raw, mtime=0)).decode("ascii")
    if set(poses) != {"knight-combo", "knight-slash", "goblin-hit", "duel", "puddle"}:
        raise ValueError("Expected knight-combo, knight-slash, goblin-hit, duel and puddle")
    text = json.dumps(poses, indent=2, sort_keys=True)
    (ROOT / "docs/poses.js").write_text(
        "// Dotmint sprite JSON, gzip + base64. Rebuild with tools/pack.py.\n"
        f"const packedPoses = {text};\n", encoding="utf8"
    )


if __name__ == "__main__":
    pack(list(map(Path, sys.argv[1:])))
