"""Inspect Git's proposed commit, including partial and path-limited commits."""
import argparse
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

try:
    from check_public import check_contents, check_path, scan
except ImportError:
    sys.exit("커밋 차단 · 검사 도구를 불러올 수 없습니다. Python 환경과 Pillow 설치를 확인하세요.")


class Rejected(Exception):
    """Only safe, fixed descriptions belong in hook diagnostics."""


def git(*args):
    # Inherit GIT_INDEX_FILE. Git may supply a temporary index for this commit.
    return subprocess.check_output(["git", *args], stderr=subprocess.PIPE)


def scanner():
    bindir = Path(git("rev-parse", "--git-common-dir").decode().strip()) / "dotmint-bin"
    exe = bindir / ("gitleaks.exe" if os.name == "nt" else "gitleaks")
    if exe.is_file():
        return str(exe.resolve())
    installed = shutil.which("gitleaks")
    if not installed:
        raise Rejected("Gitleaks가 없습니다. python3 tools/install_hooks.py 를 실행하세요.")
    return installed


def secrets(exe, data, label):
    result = subprocess.run(
        [exe, "stdin", "--redact=100", "--ignore-gitleaks-allow", "--no-banner",
         "--no-color", "--exit-code=42"],
        input=data, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=45)
    if result.returncode == 42:
        raise Rejected(f"{label}에서 Gitleaks가 인증 정보 패턴을 발견했습니다.")
    if result.returncode:
        raise Rejected("Gitleaks 검사에 실패했습니다. 설치와 설정을 확인하세요.")


def identity(exe):
    for role, label in (("AUTHOR", "작성자"), ("COMMITTER", "커미터")):
        raw = git("var", f"GIT_{role}_IDENT").decode().strip()
        name, sep, rest = raw.partition(" <")
        address = rest.partition(">")[0]
        if not sep or not re.fullmatch(
            r"(?:[0-9]+\+)?[a-zA-Z0-9-]+@users\.noreply\.github\.com", address
        ):
            raise Rejected(f"{label} 이메일을 GitHub 설정의 비공개용 noreply 주소로 지정하세요.")
        try:
            scan(name, offline=False)
        except ValueError:
            raise Rejected(f"{label} 이름에 개인정보 또는 인증 정보가 있습니다.") from None
        secrets(exe, name.encode(), f"{label} 이름")


def check_index(exe):
    identity(exe)
    records = git("diff", "--cached", "--raw", "--no-abbrev", "--no-renames",
                  "--no-ext-diff", "--diff-filter=ACMT", "-z").split(b"\0")
    if records.pop() or len(records) % 2:
        raise Rejected("Git 스테이징 목록을 읽을 수 없습니다.")
    for position, (header, path) in enumerate(zip(records[::2], records[1::2]), 1):
        label = f"커밋 대상 중 {position}번째 파일"
        _, mode, _, oid, _ = header.split()
        if mode not in (b"100644", b"100755"):
            raise Rejected("심볼릭 링크와 서브모듈은 커밋할 수 없습니다.")
        name = path.decode("utf8")
        try:
            check_path(name)
        except ValueError:
            raise Rejected(f"{label}의 경로에 개인정보나 민감한 파일명이 있습니다.") from None
        data = git("cat-file", "blob", oid.decode("ascii"))
        # Only the staged blob is inspected. Never execute a textconv filter.
        try:
            check_contents(name, data)
        except (OSError, ValueError, SyntaxError):
            raise Rejected(f"{label}에 민감한 정보나 검사할 수 없는 데이터가 있습니다.") from None
        secrets(exe, path + b"\n" + data, label)


def check_message(exe, filename):
    data = filename.read_bytes()
    try:
        # Allow GitHub's masked address on sign-off and co-author lines.
        text = re.sub(r"<(?:[0-9]+\+)?[a-zA-Z0-9-]+@users\.noreply\.github\.com>", "", data.decode())
        scan(text, offline=False)
    except ValueError:
        raise Rejected("커밋 메시지에 개인정보 또는 인증 정보가 있습니다.") from None
    secrets(exe, data, "커밋 메시지")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--message", type=Path)
    args = parser.parse_args()
    try:
        exe = scanner()
        if args.message:
            check_message(exe, args.message)
        else:
            check_index(exe)
    except Rejected as error:
        sys.exit(f"커밋 차단 · {error}")
    except Exception:
        # Git, image decoders and command errors can contain private input.
        sys.exit("커밋 차단 · 개인정보 검사를 완료하지 못했습니다. Git, Python, Pillow, Gitleaks를 확인하세요.")


if __name__ == "__main__":
    main()
