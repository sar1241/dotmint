"""Reject unexpected output files, private data, remote dependencies and weak CSP."""
import base64
import gzip
import hashlib
import io
import json
import re
import subprocess
from html.parser import HTMLParser
from pathlib import Path

from PIL import Image, ImageSequence

if __package__:
    from .public_policy import policy
else:
    from public_policy import policy

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = {
    "email": r"[\w.%+-]{1,64}@[\w.-]{1,255}\.[a-zA-Z]{2,}\b",
    "phone": r"(?<!\d)(?:\+82[. -]?|0)1[016789][. -]?\d{3,4}[. -]?\d{4}(?!\d)",
    "personal ID": r"(?<!\d)\d{2}(?:0[1-9]|1[012])(?:0[1-9]|[12]\d|3[01])-[1-8]\d{6}(?!\d)",
    "credentials": r"sk-[\w-]{20,}|gh[pousr]_[\w-]{24,}|github_pat_\w{30,}|(?:AKIA|ASIA)[A-Z0-9]{16}|"
                   r"-----BEGIN [\w ]*PRIVATE KEY-----|Bearer [\w.-]{20,}|AIza[\w-]{35}|xox[baprs]-[\w-]{20,}",
    "embedded credential": r"""(?i)https?://[^\s/]+:[^\s/]+@|\b(?:password|api[_-]?key|token|secret)["']?\s*[:=]\s*["'][^"'\n]{10,}["']""",
    "assigned credential": r"""(?i)\b(?:\w+_)?(?:password|passphrase|api[_-]?key|access[_-]?token|secret[_-]?key|client[_-]?secret)["']?\s*[:=]\s*["']?[a-z0-9_+/.-]{10,}""",
    "personal directory": r"(?i)(?:/Users/|/home/|C:\\Users\\|/workspace/)[\w.-]+",
}
OFFLINE = {
    "credential reference": r"(?i)\b(password|secret|api[_-]?key|access[_-]?token|authorization|private[_-]?key)\b",
    "local-only data": r"(?i)(localhost|127\.0\.0\.1|/api/|openai|pixel-sprite|\.git/|sourceMappingURL|dotmint:(?:local|public))",
    "network access": r"\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|RTCPeerConnection|"
                      r"importScripts|SharedWorker|Worker|window\.open)\s*\(|https?://(?!www\.w3\.org/2000/svg[\x22'])",
    "dynamic code or markup": r"\b(eval|Function|import|document\.write(?:ln)?|insertAdjacentHTML)\s*\(|"
                              r"\.(innerHTML|outerHTML|srcdoc)\s*=",
    "persistent storage": r"\b(localStorage|sessionStorage|indexedDB|serviceWorker|document\.cookie)\b",
}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def scan(text, *, offline=True):
    # Do not echo matched values in public workflow logs.
    for rules in (PRIVATE, OFFLINE) if offline else (PRIVATE,):
        for label, pattern in rules.items():
            require(not re.search(pattern, text), f"Review required: {label}")


def check_image(stream, expected_format):
    # Restrict decoders before Pillow examines any untrusted image data.
    with Image.open(stream, formats=[expected_format]) as image:
        for frame in ImageSequence.Iterator(image):
            frame.load()
            require(not frame.getexif() and not getattr(frame, "text", {}) and
                    not {"comment", "xmp", "exif"}.intersection(frame.info), "Image contains metadata")


def check_path(name):
    scan(name, offline=False)
    require(not re.search(r"(^|/)(?:\.env(?:\..*)?|\.npmrc|id_rsa|id_ed25519|.*\.(?:pem|key|p12|pfx))$", name, re.I),
            "Remove private configuration files from source control")


def check_contents(name, data):
    suffix = Path(name).suffix.lower()
    if suffix in {".png", ".gif"}:
        check_image(io.BytesIO(data), suffix[1:].upper())
    else:
        require(b"\0" not in data, "Unsupported binary content")
        scan(data.decode("utf8"), offline=False)


def check_sources():
    paths = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode().split("\0")
    for name in filter(None, paths):
        path = ROOT / name
        require(not path.is_symlink() and path.is_file(), "Unexpected tracked file type")
        check_path(name)
        check_contents(name, path.read_bytes())


class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.csp = None
        self.referrer = None
        self.blocks = {"script": [], "style": []}
        self.active = None

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        require(len(attr) == len(attrs), "Duplicate HTML attribute")
        require(tag not in {"base", "embed", "iframe", "object", "frame", "applet", "audio", "video"},
                "Embedded content is not permitted")
        for key, value in attrs:
            require(not key.startswith("on") and key not in
                    {"style", "action", "formaction", "src", "srcset", "ping", "srcdoc", "xlink:href"},
                    "External or inline HTML attribute")
            if key == "href":
                require(tag == "link" and attr.get("rel") == "icon" and value == "data:,", "Unexpected link")
        if tag == "meta" and "http-equiv" in attr:
            require(self.csp is None and attr["http-equiv"] == "Content-Security-Policy", "Unexpected HTTP directive")
            self.csp = attr.get("content")
        if tag == "meta" and attr.get("name") == "referrer":
            require(self.referrer is None, "Duplicate referrer policy")
            self.referrer = attr.get("content")
        if tag in self.blocks:
            require(self.csp and not attrs, "Scripts and styles must follow the policy and be inline")
            self.active = tag
            self.blocks[tag].append("")

    def handle_data(self, data):
        if self.active:
            self.blocks[self.active][-1] += data
        else:
            scan(data)

    def handle_endtag(self, tag):
        if tag in self.blocks:
            require(self.active == tag, "Unexpected closing tag")
            self.active = None

    def verify(self):
        require(not self.active and self.referrer == "no-referrer", "Invalid document policy")
        require(self.csp == policy(self.blocks["script"], self.blocks["style"]), "CSP or inline hash mismatch")


def embedded(script, variable):
    pattern = rf"\bconst\s+{variable}\s*=\s*"
    matches = list(re.finditer(pattern, script))
    require(len(matches) == 1, f"Missing or duplicate {variable}")
    values, _ = json.JSONDecoder().raw_decode(script, matches[0].end())
    require(isinstance(values, dict) and values, "Invalid embedded data")
    return values.values()


def check_html(html):
    scan(html)
    doc = Document()
    doc.feed(html)
    doc.close()
    doc.verify()
    scripts = "\n".join(doc.blocks["script"])
    for value in embedded(scripts, "packedPoses"):
        raw = base64.b64decode(value, validate=True)
        with gzip.GzipFile(fileobj=io.BytesIO(raw)) as gz:
            decoded = gz.read(8 * 1024 * 1024 + 1)
        require(len(decoded) <= 8 * 1024 * 1024, "Oversized pose")
        pose = json.loads(decoded)
        require(set(pose) == {"name", "frames", "palette"}, "Unexpected pose fields")
        scan(json.dumps(pose, ensure_ascii=False))
    prefix = "data:image/png;base64,"
    for value in embedded(scripts, "rigStages"):
        require(value.startswith(prefix), "Expected an embedded PNG")
        check_image(io.BytesIO(base64.b64decode(value[len(prefix):], validate=True)), "PNG")


def check_release(directory):
    require(not directory.is_symlink() and {item.name for item in directory.iterdir()} ==
            {"index.html", ".nojekyll"}, "Unexpected release file set")
    require(all(item.is_file() and not item.is_symlink() and item.stat().st_nlink == 1
                for item in directory.iterdir()), "No directories or links may be published")
    require(not (directory / ".nojekyll").read_bytes(), "Expected empty Pages flag")
    data = (directory / "index.html").read_bytes()
    check_html(data.decode("utf-8"))
    return hashlib.sha256(data).hexdigest()


if __name__ == "__main__":
    check_sources()
    print("Privacy and offline policy checks passed. HTML SHA-256", check_release(ROOT / "dist/public"))
