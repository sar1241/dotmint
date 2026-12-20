"""Deployment gates must fail closed and leave local-only features intact."""
from pathlib import Path
import tempfile
import unittest

from tools.build import bundle, select_target
from tools.check_public import check_html, check_release, scan
from tools.public_policy import add_policy


class PublicBuildTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = bundle(public=True)
        cls.html = add_policy(cls.source)

    def test_public_and_local_builds(self):
        check_html(self.html)
        self.assertIn("/api/generate", bundle())
        self.assertNotIn("/api/", self.html)
        self.assertNotIn("dotmint:local", self.html)

    def test_unbalanced_markers(self):
        for marker in ("// dotmint:local", "<!-- dotmint:public", "dotmint:end */"):
            with self.subTest(marker=marker), self.assertRaises(ValueError):
                select_target(marker, public=True)

    def test_policy_and_hashes(self):
        for before, after in (("connect-src 'none'", "connect-src 'self'"),
                              ("<script>", "<script>\n"), ("<style>", "<style> "),
                              ("no-referrer", "origin")):
            with self.subTest(marker=before), self.assertRaises(ValueError):
                check_html(self.html.replace(before, after, 1))

    def test_private_data_and_network_are_rejected_without_echoing(self):
        for sample in ("demo" + "@" + "example.org", "github_" + "pat_" + "x" * 40,
                       "OPENAI" + "_API_KEY", "fetch('/sample')", "localStorage",
                       "new WebSocket('')", "api_key=" + repr("a" * 18)):
            with self.assertRaises(ValueError) as caught:
                scan(sample)
            self.assertNotIn(sample, str(caught.exception))

    def test_only_two_plain_files_can_ship(self):
        with tempfile.TemporaryDirectory() as folder:
            dest = Path(folder)
            (dest / '.nojekyll').touch()
            index = dest / 'index.html'
            index.write_text(self.html, encoding='utf-8')
            self.assertEqual(len(check_release(dest)), 64)
            extra = dest / 'extra'
            extra.touch()
            with self.assertRaises(ValueError):
                check_release(dest)
            extra.unlink()
            index.unlink()
            index.symlink_to(dest / '.nojekyll')
            with self.assertRaisesRegex(ValueError, 'links'):
                check_release(dest)
