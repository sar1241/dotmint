"""Verify Dotmint's GitHub settings. --apply requires the owner's GitHub CLI."""
import argparse
import json
from pathlib import Path
import subprocess
import sys


REPO = "sar1241/dotmint"
RULES = Path(__file__).resolve().parents[1] / ".github" / "rulesets"


def api(path="", method="GET", data=None):
    command = ["gh", "api", "--hostname", "github.com", "--method", method, "repos/" + REPO + path]
    if data is not None:
        command.extend(["--input", "-"])
    result = subprocess.run(command, input=json.dumps(data) if data is not None else "",
                            capture_output=True, text=True, timeout=45)
    if result.returncode:
        # Avoid copying credentials or error response bodies into the console.
        reason = "관리 권한 부족" if "403" in result.stderr else "설정 또는 GitHub CLI 권한 확인 필요"
        raise RuntimeError(f"{method} {path} · {reason}")
    return json.loads(result.stdout) if result.stdout.strip() else None


def alerts(apply):
    if apply:
        api("/vulnerability-alerts", "PUT")
    api("/vulnerability-alerts")


def protect(branch, apply):
    policy = json.loads((RULES / f"{branch}.json").read_text("utf8"))
    if policy["conditions"]["ref_name"] != {"include": ["refs/heads/" + branch], "exclude": []}:
        raise RuntimeError("브랜치 범위를 확인하세요.")
    existing = [r for r in api("/rulesets?per_page=100") if r["name"] == policy["name"]]
    if not existing and apply:
        # Require evidence of a successful check before enforcing it.
        if branch == "main":
            runs = api("/commits/main/check-runs")["check_runs"]
            ready = any(r["app"]["id"] == 15368 and r["name"] == "check" and
                        r["conclusion"] == "success" for r in runs)
        else:
            # The combined status endpoint omits creators. This list includes
            # the publisher and returns statuses in reverse chronological order.
            latest = next((s for s in api("/commits/gh-pages/statuses")
                           if s["context"] == "dotmint-pages-artifact"), {})
            ready = (latest.get("state") == "success" and
                     (latest.get("creator") or {}).get("login") == "github-actions[bot]")
        if not ready:
            raise RuntimeError(f"{branch}의 최신 검사 성공을 확인한 뒤 다시 실행하세요.")
        existing = [api("/rulesets", "POST", policy)]
    if len(existing) != 1:
        raise RuntimeError("규칙 세트를 확인하세요.")
    active = api("/rules/branches/" + branch)
    rules = {r["type"]: r.get("parameters", {}) for r in active if r.get("ruleset_id") == existing[0]["id"]}
    for expected in policy["rules"]:
        params = rules.get(expected["type"])
        if params is None or any(params.get(k) != v for k, v in expected.get("parameters", {}).items()):
            raise RuntimeError(f"{branch} 규칙이 일치하지 않습니다. 기존 설정은 변경하지 않았습니다.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Enable alerts and create missing rulesets")
    args = parser.parse_args()
    info = api()
    if info["id"] != 1503950312 or info["full_name"] != REPO or info["default_branch"] != "main":
        sys.exit("설정 대상 저장소가 다릅니다.")
    failures = 0
    for name, task in [("Dependabot", alerts), ("main", lambda a: protect("main", a)),
                       ("gh-pages", lambda a: protect("gh-pages", a))]:
        try:
            task(args.apply)
            print(name, "활성화 확인")
        except RuntimeError as exc:
            print(name, str(exc), file=sys.stderr)
            failures += 1
    return int(bool(failures))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, subprocess.TimeoutExpired, RuntimeError, ValueError, KeyError) as exc:
        sys.exit(str(exc) if isinstance(exc, RuntimeError) else "GitHub CLI 설치, 계정 및 응답을 확인하세요.")
