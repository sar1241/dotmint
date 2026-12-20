"""Check the project's direct Python pins against PyPI without installing them."""
from functools import cache
import json
from pathlib import Path
import re
from urllib.request import HTTPRedirectHandler, build_opener


ROOT = Path(__file__).resolve().parents[1]
FILES = (".github/requirements.txt", "skills/pixel-sprite/requirements.txt")
# Explicit package names keep unknown input out of both URLs and public logs.
PIN = re.compile(r"(pillow|greenlet|playwright)==([0-9]{1,5}(?:\.[0-9]{1,5}){2})"
                 r"(?:\s+--hash=sha256:([0-9a-f]{64}))?", re.ASCII | re.IGNORECASE)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def fetch(name, version):
    url = f"https://pypi.org/pypi/{name}/{version}/json"
    with build_opener(NoRedirect).open(url, timeout=20) as response:
        data = response.read(8_000_001)
    if len(data) > 8_000_000:
        raise ValueError("Oversized PyPI response")
    return json.loads(data)


def check_release(data, name, version, digest):
    info, files, advisories = data["info"], data["urls"], data["vulnerabilities"]
    if (info["name"].lower() != name or info["version"] != version or
            not isinstance(files, list) or not files or not isinstance(advisories, list)):
        return "Unexpected PyPI metadata"
    if any(not entry.get("withdrawn") for entry in advisories):
        return "Active security advisory"
    if digest:
        files = [f for f in files if f["digests"]["sha256"] == digest]
        if not files:
            return "Pinned SHA-256 missing from release"
    if info["yanked"] is not False or any(f["yanked"] is not False for f in files):
        return "Release or distribution yanked"
    return None


def main(root=ROOT):
    release = cache(fetch)
    failed = False
    for filename in FILES:
        try:
            lines = (root / filename).read_text(encoding="utf8").splitlines()
        except (OSError, UnicodeError):
            lines = []
        pins = [(i, s.strip()) for i, s in enumerate(lines, 1) if s.strip() and not s.lstrip().startswith("#")]
        if not pins:
            print(f"{filename}: missing or empty requirements")
            failed = True
        for number, line in pins:
            match = PIN.fullmatch(line)
            if not match:
                print(f"{filename}:{number}: unsupported dependency or pin")
                failed = True
                continue
            name, version, digest = match.groups()
            name = name.lower()
            try:
                problem = check_release(release(name, version), name, version, digest)
            except Exception:
                # Never copy remote response bodies, URLs or exceptions into CI logs.
                problem = "Could not verify PyPI metadata"
            print(f"{filename}:{number}: {name} {version} - {problem or 'OK'}")
            failed |= bool(problem)
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
