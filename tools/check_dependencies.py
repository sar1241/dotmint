"""Check the project's direct Python pins against PyPI without installing them."""
import ast
from datetime import datetime, timedelta, timezone
from functools import cache
import json
from pathlib import Path
import re
import subprocess
from urllib.request import HTTPRedirectHandler, build_opener


ROOT = Path(__file__).resolve().parents[1]
FILES = (".github/requirements.txt", "skills/pixel-sprite/requirements.txt")
# Explicit package names keep unknown input out of both URLs and public logs.
PIN = re.compile(r"(pillow|greenlet|playwright)==([0-9]{1,5}(?:\.[0-9]{1,5}){2})"
                 r"(?:\s+--hash=sha256:([0-9a-f]{64}))?", re.ASCII | re.IGNORECASE)
PILLOW_NOTICE = "GHSA-rr9w-vmjp-9cg9"
REVIEW_BY = datetime(2027, 1, 15, tzinfo=timezone(timedelta(hours=9)))


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def fetch(name, version=None):
    url = f"https://pypi.org/pypi/{name}/" + (f"{version}/" if version else "") + "json"
    with build_opener(NoRedirect).open(url, timeout=20) as response:
        data = response.read(8_000_001)
    if len(data) > 8_000_000:
        raise ValueError("Oversized PyPI response")
    return json.loads(data)


def uses_image_math(source):
    """Catch direct imports, aliased imports and attribute access without running project code."""
    blocked = {"ImageMath", "_imagingmath"}
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.alias) and blocked.intersection(node.name.split(".")):
            return True
        if isinstance(node, ast.ImportFrom) and blocked.intersection((node.module or "").split(".")):
            return True
        if isinstance(node, ast.Attribute) and node.attr in blocked:
            return True
        if isinstance(node, ast.Call):
            func = getattr(node.func, "id", None) or getattr(node.func, "attr", None)
            if func in {"__import__", "import_module", "getattr"}:
                for arg in node.args:
                    if isinstance(arg, ast.Constant) and isinstance(arg.value, str):
                        if blocked.intersection(arg.value.split(".")):
                            return True
    return False


def pillow_mitigated(root, release):
    # Only while 13.0.0 is still current. Fail closed on missing or unreadable sources.
    if datetime.now(timezone.utc) >= REVIEW_BY:
        return False
    paths = subprocess.check_output(["git", "ls-files", "-z", "--", "*.py"], cwd=root,
                                    stderr=subprocess.DEVNULL).decode().split("\0")
    sources = [root / path for path in paths if path]
    if not sources or any(p.is_symlink() or uses_image_math(p.read_bytes()) for p in sources):
        return False
    latest = release("pillow")["info"]
    return (latest["name"].lower() == "pillow" and latest["version"] == "13.0.0"
            and latest["yanked"] is False)


def check_release(data, name, version, digest):
    info, files, advisories = data["info"], data["urls"], data["vulnerabilities"]
    if (info["name"].lower() != name or info["version"] != version or
            not isinstance(files, list) or not files or not isinstance(advisories, list)):
        return "Unexpected PyPI metadata"
    if digest:
        files = [f for f in files if f["digests"]["sha256"] == digest]
        if not files:
            return "Pinned SHA-256 missing from release"
    if info["yanked"] is not False or any(f["yanked"] is not False for f in files):
        return "Release or distribution yanked"
    active = [entry for entry in advisories if not entry.get("withdrawn")]
    if (name == "pillow" and version == "13.0.0" and len(active) == 1
            and active[0].get("id") == PILLOW_NOTICE
            and active[0].get("aliases") == ["CVE-2026-137940"]
            and active[0].get("fixed_in") == []):
        return PILLOW_NOTICE
    return "Active security advisory" if active else None


def main(root=ROOT):
    release = cache(fetch)

    @cache
    def mitigated():
        if not pillow_mitigated(root, release):
            return False
        print(f"::warning::Pillow 13.0.0 {PILLOW_NOTICE} remains active. No direct ImageMath use. "
              "Update both pins on release or review before 2027-01-15 KST.")
        return True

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
            label = f"{filename}:{number}: {name} {version}"
            try:
                problem = check_release(release(name, version), name, version, digest)
                if problem == PILLOW_NOTICE and mitigated():
                    print(f"{label} - warning: {PILLOW_NOTICE}")
                    continue
            except Exception:
                # Never copy remote response bodies, URLs or exceptions into CI logs.
                problem = "Could not verify PyPI metadata or local protections"
            print(f"{label} - {problem or 'OK'}")
            failed |= bool(problem)
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
