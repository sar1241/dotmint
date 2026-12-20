"""Enable Dotmint checks in this clone, leaving global Git settings untouched."""
import hashlib
import io
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import tarfile
import tempfile
from urllib.request import urlopen
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION = "8.30.1"
# SHA-256 values from the corresponding official Gitleaks release assets.
ARCHIVES = {
    "darwin_arm64": "b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5",
    "darwin_x64": "dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709",
    "linux_arm64": "e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080",
    "linux_x64": "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb",
    "windows_arm64": "b95f5e4f5c425cedca7ee203d9afd29597e692c4924a12ed42f970537c72cc0f",
    "windows_x64": "d29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e",
}


def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()


def install_binary(folder):
    machine = platform.machine().lower()
    arch = {"x86_64": "x64", "amd64": "x64", "aarch64": "arm64"}.get(machine, machine)
    target = platform.system().lower() + "_" + arch
    if target not in ARCHIVES:
        sys.exit("Gitleaks 8.30.1을 PATH에 설치하고 다시 실행하세요.")
    extension = ".zip" if os.name == "nt" else ".tar.gz"
    url = (f"https://github.com/gitleaks/gitleaks/releases/download/v{VERSION}/"
           f"gitleaks_{VERSION}_{target}{extension}")
    with urlopen(url, timeout=45) as response:
        data = response.read(32 * 1024 * 1024)
    if hashlib.sha256(data).hexdigest() != ARCHIVES[target]:
        sys.exit("Gitleaks 다운로드 검증에 실패하여 설치를 중단합니다.")
    if os.name == "nt":
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            binary = archive.read("gitleaks.exe")
    else:
        with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as archive:
            binary = archive.extractfile("gitleaks").read()
    folder.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        name = "gitleaks.exe" if os.name == "nt" else "gitleaks"
        path = Path(tmp) / name
        path.write_bytes(binary)
        path.chmod(0o755)
        path.replace(folder / name)


def main():
    os.chdir(ROOT)
    if Path(git("rev-parse", "--show-toplevel")).resolve() != ROOT:
        sys.exit("Dotmint Git 저장소에서 실행하세요.")
    hooks = ROOT / ".githooks"
    current = Path(git("rev-parse", "--git-path", "hooks")).resolve()
    default = Path(git("rev-parse", "--git-common-dir")).resolve() / "hooks"
    if current != hooks and (current != default or
                             any(not h.name.endswith(".sample") for h in current.glob("*"))):
        sys.exit("기존 Git 훅을 보존하기 위해 중단했습니다. 기존 설정에 Dotmint 검사를 연결하세요.")
    if not all((hooks / name).is_file() and os.access(hooks / name, os.X_OK)
               for name in ("pre-commit", "commit-msg", "pre-merge-commit", "applypatch-msg", "pre-applypatch")):
        sys.exit(".githooks의 파일과 실행 권한을 확인하세요.")
    if subprocess.run(["python3", "-c", "from PIL import Image"], capture_output=True).returncode:
        sys.exit("먼저 python3 -m pip install -r skills/pixel-sprite/requirements.txt 를 실행하세요.")
    from check_commit import scanner, secrets, Rejected
    try:
        binary = scanner()
    except Rejected:
        install_binary(default.parent / "dotmint-bin")
        binary = scanner()
    try:
        secrets(binary, b"clean\n", "설치 테스트")
    except (Rejected, OSError, subprocess.TimeoutExpired):
        sys.exit("Gitleaks 검사에 실패했습니다. Gitleaks 8.30.1을 설치하고 다시 실행하세요.")
    git("config", "--local", "core.hooksPath", ".githooks")
    if Path(git("rev-parse", "--git-path", "hooks")).resolve() != hooks:
        sys.exit("Git 훅 경로를 확인할 수 없습니다. 이 작업 트리의 Git 설정을 확인하세요.")
    print("Dotmint 커밋 전 검사가 이 저장소에서 활성화되었습니다.")


if __name__ == "__main__":
    main()
