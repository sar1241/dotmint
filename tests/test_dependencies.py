"""Exercise the daily PyPI check without making network requests."""
from contextlib import redirect_stdout
from datetime import datetime, timezone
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

    def check(self, expected, error=None, *, warnings=0):
        with patch.object(deps, "build_opener") as opener, redirect_stdout(StringIO()) as log:
            request = opener.return_value.open
            request.side_effect = error or (lambda *a, **kw: BytesIO(json.dumps(self.data).encode()))
            self.assertEqual(deps.main(self.root), expected)
        self.assertNotIn("private-marker", log.getvalue())
        self.assertEqual(log.getvalue().count("::warning::"), warnings)
        return request

    def pillow_notice(self):
        self.data["vulnerabilities"] = [{
            "id": "GHSA-rr9w-vmjp-9cg9", "aliases": ["CVE-2026-137940"],
            "withdrawn": None, "fixed_in": [],
        }]
        clock = patch.object(deps, "datetime")
        self.addCleanup(clock.stop)
        self.clock = clock.start()
        self.clock.now.return_value = datetime(2026, 12, 25, tzinfo=timezone.utc)
        listing = patch.object(deps.subprocess, "check_output", return_value=b"sprite.py\0")
        self.addCleanup(listing.stop)
        self.files = listing.start()
        self.script = self.root / "sprite.py"
        self.script.write_text("from PIL import Image\n")

    def test_only_the_reviewed_notice_warns_once_for_both_pins(self):
        self.pillow_notice()
        calls = self.check(0, warnings=1).call_args_list
        self.assertEqual([call.args[0] for call in calls], [
            "https://pypi.org/pypi/pillow/13.0.0/json", "https://pypi.org/pypi/pillow/json"])
        self.files.assert_called_once()
        notice = self.data["vulnerabilities"][0]
        for change in ({"id": "other"}, {"aliases": []}, {"fixed_in": ["13.1.0"]}):
            with self.subTest(change=change), patch.dict(notice, change):
                self.check(1)
        self.data["vulnerabilities"].append({"id": "other"})
        self.check(1)
        self.data["vulnerabilities"].pop()
        self.data["urls"][0]["yanked"] = True
        self.check(1)

    def test_pillow_exception_never_overrides_a_bad_hash_or_another_pin(self):
        self.pillow_notice()
        self.data["urls"][0]["digests"]["sha256"] = "b" * 64
        self.check(1, warnings=1)  # Only the separate, unhashed skill pin qualifies.
        for name, version in (("greenlet", "13.0.0"), ("pillow", "13.0.1")):
            self.data["info"].update(name=name, version=version)
            self.assertEqual(deps.check_release(self.data, name, version, None), "Active security advisory")

    def test_pillow_exception_ends_on_release_lookup_failure_or_kst_deadline(self):
        self.pillow_notice()
        for latest in ({"info": dict(self.data["info"], version="13.1.0")}, {}, TimeoutError("private-marker")):
            with patch.object(deps, "fetch", side_effect=[self.data, latest, latest]), redirect_stdout(StringIO()) as log:
                self.assertEqual(deps.main(self.root), 1)
                self.assertNotIn("private-marker", log.getvalue())
                self.assertNotIn("::warning::", log.getvalue())
        self.clock.now.return_value = datetime(2027, 1, 14, 15, tzinfo=timezone.utc)
        self.check(1).assert_called_once()

    def test_pillow_exception_requires_readable_sources_without_image_math(self):
        self.pillow_notice()
        for source in ("from PIL import ImageMath as math", "import PIL.ImageMath as math",
                       "from PIL._imagingmath import binop", "PIL.ImageMath", "import (",
                       "importlib.import_module('PIL.ImageMath')", "getattr(PIL, 'ImageMath')"):
            with self.subTest(source=source):
                self.script.write_text(source)
                self.check(1).assert_called_once()
        self.script.unlink()
        self.check(1)
        self.files.return_value = b""
        self.check(1)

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
