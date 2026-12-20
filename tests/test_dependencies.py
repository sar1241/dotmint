"""Exercise the daily PyPI check without making network requests."""
from contextlib import redirect_stdout
from io import BytesIO, StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from tools import check_dependencies as deps


class DependencyTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.build, self.skill = [self.root / path for path in deps.FILES]
        for path in (self.build, self.skill):
            path.parent.mkdir(parents=True)
        digest = "a" * 64
        self.build.write_text("# CI\npillow==13.0.0 --hash=sha256:" + digest + "\n")
        self.skill.write_text("Pillow==13.0.0\n")
        self.data = {
            "info": {"name": "Pillow", "version": "13.0.0", "yanked": False},
            "urls": [{"digests": {"sha256": digest}, "yanked": False}],
            "vulnerabilities": [],
        }

    def check(self, expected, error=None):
        with patch.object(deps, "build_opener") as opener, redirect_stdout(StringIO()) as log:
            request = opener.return_value.open
            request.side_effect = error or (lambda *a, **kw: BytesIO(json.dumps(self.data).encode()))
            self.assertEqual(deps.main(self.root), expected)
        self.assertNotIn("private-marker", log.getvalue())
        return request

    def test_shared_release_and_withdrawn_advisory(self):
        self.data["vulnerabilities"] = [{"withdrawn": "2026-01-01T00:00:00Z"}]
        self.check(0).assert_called_once_with("https://pypi.org/pypi/pillow/13.0.0/json", timeout=20)

    def test_active_advisory_or_yanked_release(self):
        self.data["vulnerabilities"] = [{"withdrawn": None, "details": "private-marker"}]
        self.check(1)
        self.data["vulnerabilities"] = []
        self.data["info"]["yanked"] = True
        self.check(1)
        self.data["info"]["yanked"] = False
        self.data["urls"][0]["yanked"] = True
        self.check(1)

    def test_mismatch_and_missing_data_fail_closed(self):
        self.check(1, TimeoutError("private-marker"))
        self.data["urls"][0]["digests"]["sha256"] = "b" * 64
        self.check(1)
        self.data["urls"][0]["digests"]["sha256"] = "a" * 64
        del self.data["vulnerabilities"]
        self.check(1)

    def test_untrusted_or_empty_input_is_not_requested(self):
        self.skill.write_text("# No pins\n")
        self.check(1)
        self.build.write_text("private-marker==1.0.0\npillow==13.0.0/extra\n")
        self.check(1).assert_not_called()
