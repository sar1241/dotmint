"""Exercise the actual commit hooks in disposable, offline repositories."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
TEST_PATH = os.pathsep.join((str(ROOT / ".git" / "dotmint-bin"), os.environ["PATH"]))
NOREPLY = "username" + "@" + "users.noreply.github.com"
EMAIL = "fixture" + "@" + "example.invalid"
PHONE = "-".join(("010", "0000", "0000"))
KEY = "gh" + "p_" + "aB12cD" * 6
GITLAB = "gl" + "pat-" + "AbcDef03Xy" * 2
ASSIGNMENT = "OPENAI_API_" + "KEY=" + "f" * 16


@unittest.skipUnless(all(shutil.which(cmd, path=TEST_PATH) for cmd in ("git", "python3", "gitleaks")),
                     "Requires Git, Python 3 and Gitleaks (run tools/install_hooks.py)")
class GitPrivacyTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        # In particular, never inherit GIT_DIR, GIT_INDEX_FILE or an identity.
        self.env = {
            "PATH": TEST_PATH, "HOME": temp.name, "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_CONFIG_GLOBAL": os.devnull, "GIT_ALLOW_PROTOCOL": "", "GIT_TERMINAL_PROMPT": "0",
        }
        if subprocess.run(["python3", "-c", "from PIL import Image"], cwd=self.root,
                          env=self.env, capture_output=True).returncode:
            self.skipTest("The Python 3 used by the hooks needs Pillow")
        self.git("init", "--quiet", "--template=", "--initial-branch=main")
        shutil.copytree(ROOT / ".githooks", self.root / ".githooks")
        shutil.copy2(ROOT / ".gitignore", self.root)
        (self.root / "tools").mkdir()
        for script in (ROOT / "tools").glob("*.py"):
            shutil.copy2(script, self.root / "tools")
        for name, value in (("user.name", "Example"), ("user.email", NOREPLY)):
            self.git("config", "--local", name, value)
        subprocess.run(["python3", "tools/install_hooks.py"], cwd=self.root,
                       env=self.env, capture_output=True, check=True, timeout=20)
        self.assertEqual(self.git("config", "--local", "core.hooksPath").strip(), b".githooks")

    def git(self, *args, reject=False, **env):
        result = subprocess.run(["git", *args], cwd=self.root, env={**self.env, **env},
                                capture_output=True, timeout=30)
        self.assert_redacted(result)
        if reject:
            self.assertGreater(result.returncode, 0, "Expected the hook to reject this commit")
        else:
            self.assertEqual(result.returncode, 0, f"git {args[0]} failed")
        return result.stdout

    def assert_redacted(self, result):
        # Avoid printing subprocess output even when redaction itself regresses.
        output = result.stdout + result.stderr
        self.assertFalse(any(value.encode() in output for value in (EMAIL, PHONE, KEY, GITLAB, ASSIGNMENT)),
                         "Git or a privacy check echoed a private value")

    def metadata_commit(self, message="Add note", parent=None, **env):
        tree = self.git("write-tree").strip().decode()
        parents = ["-p", parent] if parent else []
        return self.git("commit-tree", tree, *parents, "-m", message, **env).strip().decode()

    def history(self, revision, *, reject=False):
        result = subprocess.run(["python3", "tools/check_commit.py", "--history", revision],
                                cwd=self.root, env=self.env, capture_output=True, timeout=30)
        self.assert_redacted(result)
        self.assertEqual(result.returncode, 1 if reject else 0)

    def stage(self, text, name="note.txt"):
        path = self.root / name
        path.write_text(text, encoding="utf8")
        self.git("add", "--force", "--", name)
        return path

    def test_only_the_staged_version_matters(self):
        path = self.stage("clean")
        path.write_text(EMAIL, encoding="utf8")
        self.git("commit", "-m", "Initial note")
        self.assertEqual(self.git("show", "HEAD:note.txt"), b"clean")
        self.stage(EMAIL)
        path.write_text("clean again", encoding="utf8")
        self.git("commit", "-m", "Update note", reject=True)
        self.assertEqual(self.git("show", "HEAD:note.txt"), b"clean")

    def test_rejects_private_content_and_paths(self):
        for case, name, text in (("email", "note.txt", EMAIL), ("phone", "note.txt", PHONE),
                                 ("Gitleaks", "note.txt", GITLAB), ("assignment", "note.txt", ASSIGNMENT),
                                 ("key", "note.txt", KEY), ("filename", EMAIL + ".txt", "clean"),
                                 ("forced configuration", ".env", "clean")):
            with self.subTest(case=case):
                self.stage(text, name)
                self.git("commit", "-m", "Add note", reject=True)
                self.git("rm", "--cached", "--quiet", "--", name)
        self.assertEqual(self.git("rev-list", "--count", "--all").strip(), b"0")

    def test_rejects_private_commit_metadata(self):
        self.stage("clean")
        self.git("commit", "-m", "Contact " + EMAIL, reject=True)
        self.git("commit", "-m", GITLAB, reject=True)
        for role in ("GIT_AUTHOR_EMAIL", "GIT_COMMITTER_EMAIL"):
            with self.subTest(role=role):
                self.git("commit", "-m", "Add note", reject=True, **{role: EMAIL})
        self.assertEqual(self.git("rev-list", "--count", "--all").strip(), b"0")
        self.git("commit", "-m", "Add note")

    def test_history_range_uses_stored_identities_without_local_config(self):
        base = self.metadata_commit(message="Contact " + EMAIL)
        tip = base
        for bot in ("github-actions", "dependabot"):
            bot_name = bot + "[bot]"
            masked = "123+" + bot_name + "@" + "users.noreply.github.com"
            tip = self.metadata_commit(
                parent=tip, message=f"Update\n\nCo-authored-by: {bot_name} <{masked}>",
                GIT_AUTHOR_NAME=bot_name, GIT_AUTHOR_EMAIL=masked,
                GIT_COMMITTER_NAME="GitHub", GIT_COMMITTER_EMAIL="noreply" + "@" + "github.com")
        self.git("update-ref", "HEAD", tip)
        self.git("config", "--unset", "user.name")
        self.git("config", "--unset", "user.email")
        self.git("config", "user.useConfigOnly", "true")
        self.history(base + "..HEAD")
        self.history("HEAD", reject=True)
        self.history("missing-revision", reject=True)

    def test_history_checks_both_identities_and_complete_message(self):
        base = self.metadata_commit()
        self.history(base)
        system_address = "noreply" + "@" + "github.com"
        for field, value in (("GIT_AUTHOR_EMAIL", EMAIL), ("GIT_COMMITTER_EMAIL", EMAIL),
                             ("GIT_AUTHOR_NAME", PHONE), ("GIT_COMMITTER_NAME", GITLAB),
                             ("GIT_AUTHOR_EMAIL", system_address), ("GIT_COMMITTER_EMAIL", system_address),
                             ("message", "Update\n\n" + GITLAB)):
            with self.subTest(field=field):
                bad = self.metadata_commit(parent=base, **{field: value})
                tip = self.metadata_commit(parent=bad)
                self.history(base + ".." + tip, reject=True)

    @unittest.skipIf(os.name == "nt", "Shell scanner fixture requires POSIX")
    def test_scanner_failure_blocks_commit(self):
        binary = self.root / ".git" / "dotmint-bin" / "gitleaks"
        binary.parent.mkdir()
        binary.write_text("#!/bin/sh\nexit 2\n", encoding="utf8")
        binary.chmod(0o755)
        self.stage("clean")
        self.git("commit", "-m", "Add note", reject=True)
        self.assertEqual(self.git("rev-list", "--count", "--all").strip(), b"0")
