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
        # Avoid printing subprocess output even when redaction itself regresses.
        output = result.stdout + result.stderr
        self.assertFalse(any(value.encode() in output for value in (EMAIL, PHONE, KEY, GITLAB, ASSIGNMENT)),
                         "Git or a hook echoed a private value")
        if reject:
            self.assertGreater(result.returncode, 0, "Expected the hook to reject this commit")
        else:
            self.assertEqual(result.returncode, 0, f"git {args[0]} failed")
        return result.stdout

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

    @unittest.skipIf(os.name == "nt", "Shell scanner fixture requires POSIX")
    def test_scanner_failure_blocks_commit(self):
        binary = self.root / ".git" / "dotmint-bin" / "gitleaks"
        binary.parent.mkdir()
        binary.write_text("#!/bin/sh\nexit 2\n", encoding="utf8")
        binary.chmod(0o755)
        self.stage("clean")
        self.git("commit", "-m", "Add note", reject=True)
        self.assertEqual(self.git("rev-list", "--count", "--all").strip(), b"0")
