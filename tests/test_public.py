"""Deployment gates must fail closed and leave local-only features intact."""
import io
from pathlib import Path
import tempfile
import unittest

from PIL import Image

from tools.build import bundle, select_target
from tools.check_public import check_contents, check_html, check_release, scan
from tools.public_policy import add_policy


class PublicBuildTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = bundle(public=True)
        cls.html = add_policy(cls.source)

    def test_public_and_local_builds(self):
        check_html(self.html)
        notice = (Path(__file__).resolve().parents[1] / "LICENSE").read_text("utf8").strip()
        for html in (self.html, bundle()):
            self.assertIn(notice, html)
            self.assertIn("CC0 1.0", html)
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

    def test_reject_mislabeled_images_before_decoding(self):
        for fmt in ("PNG", "GIF", "TIFF"):
            buf = io.BytesIO()
            Image.new("RGB", (2, 2)).save(buf, fmt)
            for ext in ("png", "gif"):
                with self.subTest(fmt=fmt, ext=ext):
                    if fmt == ext.upper():
                        check_contents("sprite." + ext, buf.getvalue())
                    else:
                        with self.assertRaises(OSError):
                            check_contents("sprite." + ext, buf.getvalue())

    def test_metadata_on_a_later_gif_frame(self):
        buf = io.BytesIO()
        frames = [Image.new("RGB", (2, 2), color) for color in ("red", "blue")]
        frames[0].save(buf, "GIF", save_all=True, append_images=frames[1:], duration=40)
        data = buf.getvalue()
        check_contents("motion.gif", data)
        # Insert a comment extension immediately before the second frame.
        pos = data.rindex(b"!\xf9")
        with self.assertRaisesRegex(ValueError, "metadata"):
            check_contents("motion.gif", data[:pos] + b"!\xfe\x04test\0" + data[pos:])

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
