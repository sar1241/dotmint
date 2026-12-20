"""Exercise the HTTP boundary and OpenAI contract entirely in memory."""

import io
import json
import os
import unittest
from contextlib import redirect_stderr
from unittest.mock import Mock, patch

from tools import serve


def drawing():
    return {
        "name": "mint", "width": 3, "height": 2,
        "palette": [{"symbol": "a", "hex": "#00FF9a"}],
        "frames": [{"ms": 120, "rows": [".a", "aaa."]}, {"ms": 90, "rows": ["aaa"]}],
    }


def response(data):
    content = [{"type": "output_text", "text": json.dumps(data)}]
    return io.BytesIO(json.dumps({
        "status": "completed", "output": [{"type": "message", "content": content}],
    }).encode())


class ServeTests(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ, {"OPENAI_API_KEY": "mock-key", "OPENAI_MODEL": ""})
        opener = patch.object(serve, "build_opener")
        self.addCleanup(env.stop)
        self.addCleanup(opener.stop)
        env.start()
        self.open = opener.start().return_value.open
        self.open.return_value = response(drawing())

    def request(self, method="POST", path="/api/generate", prompt="초록 고양이",
                host="127.0.0.1:8765", origin="http://127.0.0.1:8765", raw=None,
                content_type="application/json"):
        body = raw if raw is not None else json.dumps({"prompt": prompt}).encode()
        head = (f"{method} {path} HTTP/1.1\r\nHost: {host}\r\n"
                f"Content-Type: {content_type}\r\nContent-Length: {len(body)}\r\n")
        if origin is not None:
            head += f"Origin: {origin}\r\n"
        conn = Mock()
        conn.makefile.return_value = io.BytesIO((head + "\r\n").encode() + body)
        output = io.BytesIO()
        conn.sendall.side_effect = output.write
        with redirect_stderr(io.StringIO()) as logs:
            serve.Handler(conn, ("127.0.0.1", 3333), Mock(server_port=8765))
        self.assertEqual(logs.getvalue(), "")
        headers, payload = output.getvalue().split(b"\r\n\r\n", 1)
        self.assertNotIn(b"mock-key", output.getvalue())
        self.assertNotIn(b"Access-Control-Allow-Origin", headers)
        status = int(headers.split()[1])
        return status, json.loads(payload) if b"application/json" in headers else payload

    def test_success(self):
        code, sprite = self.request()
        self.assertEqual(code, 200)
        self.assertEqual(sprite, {
            "name": "mint", "palette": {"a": "#00FF9a"},
            "frames": [{"ms": 120, "rows": [".a.", "aaa"]}, {"ms": 90, "rows": ["aaa", "..."]}],
        })
        self.open.assert_called_once()
        request = self.open.call_args.args[0]
        self.assertEqual(request.full_url, "https://api.openai.com/v1/responses")
        self.assertEqual(request.get_header("Authorization"), "Bearer mock-key")
        body = json.loads(request.data)
        self.assertEqual(body["model"], "gpt-4.1-mini")
        self.assertEqual(body["input"], "초록 고양이")
        self.assertIs(body["store"], False)
        self.assertEqual(body["tools"], [])
        self.assertIs(body["text"]["format"]["strict"], True)

    def test_only_editor_and_status_are_readable(self):
        with patch.object(serve, "EDITOR") as file:
            file.read_bytes.return_value = b"<html>"
            self.assertEqual(self.request("GET", "/", origin=None), (200, b"<html>"))
        self.assertEqual(self.request("GET", "/api/status"), (200, {"enabled": True}))
        self.assertEqual(self.request("GET", "/tools/serve.py")[0], 404)
        self.assertEqual(self.request("GET", "/api/generate")[0], 404)
        os.environ.pop("OPENAI_API_KEY")
        self.assertEqual(self.request("GET", "/api/status"), (200, {"enabled": False}))
        self.assertEqual(self.request()[0], 503)
        self.open.assert_not_called()

    def test_rejects_cross_origin_and_invalid_prompts(self):
        for kwargs in ({"origin": None}, {"origin": "http://localhost:8765"},
                       {"host": "other:8765"}, {"origin": "null"}):
            self.assertEqual(self.request(**kwargs)[0], 403)
        for text in ("", "  ", "가" * 401, {}, None):
            self.assertEqual(self.request(prompt=text)[0], 400)
        for raw in (b"bad", b'{"prompt":"a","prompt":"b"}', b" " * 9000):
            self.assertEqual(self.request(raw=raw)[0], 400)
        self.assertEqual(self.request(content_type="text/plain")[0], 415)
        self.open.assert_not_called()

    def test_rejects_invalid_model_data(self):
        for updates in ({"name": "../../x"}, {"height": True}, {"width": 129},
                        {"width": 2}, {"height": 1}, {"palette": drawing()["palette"] * 2},
                        {"frames": [{"ms": 120, "rows": ["z"]}]},
                        {"frames": [{"ms": 21, "rows": ["a"]}]},
                        {"frames": [{"ms": 200, "rows": ["."]}]}):
            with self.subTest(updates=updates):
                self.open.return_value = response({**drawing(), **updates})
                self.assertEqual(self.request()[0], 502)

    def test_no_leaked_failures_or_automatic_retry(self):
        self.open.side_effect = TimeoutError("mock-key secret")
        code, data = self.request(prompt="secret")
        self.assertEqual(code, 502)
        self.assertEqual(list(data), ["error"])
        self.assertNotIn("secret", data["error"])
        self.open.assert_called_once()

    def test_override_model_and_reject_incomplete_responses(self):
        os.environ["OPENAI_MODEL"] = "custom-model"
        self.open.return_value = io.BytesIO(b'{"status":"incomplete","output":["private"]}')
        code, data = self.request()
        self.assertEqual(code, 502)
        self.assertNotIn("private", data["error"])
        self.assertEqual(json.loads(self.open.call_args.args[0].data)["model"], "custom-model")

    def test_repairs_only_transparent_margins(self):
        self.open.return_value = response({
            **drawing(), "frames": [{"ms": 100, "rows": ["...", ".aaa", "a.."]}],
        })
        code, sprite = self.request()
        self.assertEqual(code, 200)
        self.assertEqual(sprite["frames"][0]["rows"], ["aaa", "a.."])


if __name__ == "__main__":
    unittest.main()
