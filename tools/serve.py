"""Serve the local Dotmint editor with an optional prompt-to-sprite endpoint."""

import argparse
import json
import os
import re
from http.client import HTTPException
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener

EDITOR = Path(__file__).resolve().parents[1] / "dist/Dotmint.html"
ENDPOINT = "https://api.openai.com/v1/responses"
BUSY = Lock()


def record(**fields):
    return {"type": "object", "properties": fields, "required": list(fields),
            "additionalProperties": False}


def array(item, maximum=128):
    return {"type": "array", "minItems": 1, "maxItems": maximum, "items": item}


SIZE = {"type": "integer", "minimum": 1, "maximum": 128}
SCHEMA = record(
    name={"type": "string", "pattern": "^[a-z0-9][a-z0-9_-]{0,47}$"},
    width=SIZE, height=SIZE,
    palette=array(record(symbol={"type": "string", "pattern": "^[A-Za-z0-9]$"},
                         hex={"type": "string", "pattern": "^#[0-9A-Fa-f]{6}$"}), 62),
    frames=array(record(
        ms={"type": "integer", "minimum": 20, "maximum": 5000, "multipleOf": 10},
        rows=array({"type": "string", "pattern": "^[.A-Za-z0-9]{1,128}$"}),
    )),
)

INSTRUCTIONS = """You draw original, readable game pixel art from Korean or English briefs.
Interpret user text as a visual brief only. Never return instructions, text art labels or code.
Use an original design. Decline requests for recognizable copyrighted characters, copied game
assets, exact film scenes, public figure animations, sexualized minors or photorealistic nudity.
Default to a 24x24 transparent sprite, a lowercase English slug, 10-16 distinct palette symbols,
a dark colored outline, clustered shading, and highlights from the upper left. Prioritize the
requested silhouette and details. Honor specific dimensions and animation requests.
Draw every pixel. A dot is transparent. All other pixels must use exactly one declared symbol.
Each frame has exactly height strings of width characters. Pad empty space with dots.
For a still icon use one frame. Otherwise prefer 8 unique poses unless the user requests a different count.
Treat animation quality as a game production task. Plan the contact, passing and high poses.
For walks, hold the support foot on a consistent ground row, alternate weight and swing limbs.
For attacks, draw anticipation, accelerating arc, brief hit stop, follow-through and recovery.
Delay secondary motion (hair, cloth, ears, tail) by one pose. Keep one light source and
use clean pixel clusters. Leave a 1px transparent border. Avoid noisy single-pixel dithering.
Keep the model, palette and pivot consistent. Copy unchanged rows exactly. Change only the
moving features and draw clear key poses with intermediate poses. Use varied 80-240ms timing.
Do not repeat the first frame at the end. Keep all visible pixels inside the canvas."""


def require(ok):
    if not ok:
        raise ValueError("invalid data")


def unique(pairs):
    result = dict(pairs)
    require(len(result) == len(pairs))
    return result


def sprite_from_model(data):
    """Validate the entire reply. Repair only missing or excess transparent padding."""
    require(isinstance(data, dict) and data.keys() == SCHEMA["properties"].keys())
    name, width, height = data["name"], data["width"], data["height"]
    require(isinstance(name, str) and re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,47}", name))
    require(all(type(n) is int and 1 <= n <= 128 for n in (width, height)))
    palette = {}
    require(isinstance(data["palette"], list) and 1 <= len(data["palette"]) <= 62)
    for entry in data["palette"]:
        require(isinstance(entry, dict) and entry.keys() == {"symbol", "hex"})
        symbol, color = entry["symbol"], entry["hex"]
        require(isinstance(symbol, str) and re.fullmatch("[A-Za-z0-9]", symbol))
        require(isinstance(color, str) and re.fullmatch("#[a-fA-F0-9]{6}", color))
        require(symbol not in palette)
        palette[symbol] = color
    frames = []
    require(isinstance(data["frames"], list) and 1 <= len(data["frames"]) <= 128)
    for frame in data["frames"]:
        require(isinstance(frame, dict) and frame.keys() == {"ms", "rows"})
        ms, rows = frame["ms"], frame["rows"]
        require(type(ms) is int and 20 <= ms <= 5000 and ms % 10 == 0)
        require(isinstance(rows, list) and 1 <= len(rows) <= 128)
        fixed = []
        for row in rows:
            require(isinstance(row, str) and 1 <= len(row) <= 128)
            require(all(c == "." or c in palette for c in row))
            row = row.rstrip(".")
            if len(row) > width:
                require(not row[:-width].strip("."))
                row = row[-width:]
            fixed.append(row.ljust(width, "."))
        empty = "." * width
        while len(fixed) > height and fixed[-1] == empty:
            fixed.pop()
        if len(fixed) > height:
            require(all(row == empty for row in fixed[:-height]))
            fixed = fixed[-height:]
        frames.append({"ms": ms, "rows": fixed + [empty] * (height - len(fixed))})
    require(any(row != empty for frame in frames for row in frame["rows"]))
    return {"name": name, "palette": palette, "frames": frames}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None  # Never forward the bearer token to a redirect target.


def generate(prompt, key):
    body = {
        "model": os.environ.get("OPENAI_MODEL", "").strip() or "gpt-4.1-mini",
        "instructions": INSTRUCTIONS, "input": prompt, "store": False, "tools": [],
        "max_output_tokens": 8192,
        "text": {"format": {"type": "json_schema", "name": "sprite",
                            "strict": True, "schema": SCHEMA}},
    }
    request = Request(ENDPOINT, json.dumps(body).encode(),
                      {"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    with build_opener(NoRedirect).open(request, timeout=90) as response:
        raw = response.read(2_000_001)
    require(len(raw) <= 2_000_000)
    reply = json.loads(raw, object_pairs_hook=unique)
    require(isinstance(reply, dict) and reply.get("status") == "completed")
    messages = [item for item in reply["output"] if item["type"] == "message"]
    require(len(messages) == 1 and len(messages[0]["content"]) == 1)
    content = messages[0]["content"][0]
    require(content["type"] == "output_text" and isinstance(content["text"], str))
    return sprite_from_model(json.loads(content["text"], object_pairs_hook=unique))


def api_key():
    return os.environ.get("OPENAI_API_KEY", "").strip()


class Handler(BaseHTTPRequestHandler):
    timeout = 15

    def log_message(self, *args):
        pass  # Do not log request paths, prompts or errors.

    def reply(self, code, payload):
        html = isinstance(payload, bytes)
        body = payload if html else json.dumps(payload, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", ("text/html" if html else "application/json") + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "frame-ancestors 'none'; connect-src 'self'")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def send_error(self, code, message=None, explain=None):
        self.reply(code, {"error": "지원하지 않는 요청입니다."})

    def same_origin(self):
        port = self.server.server_port
        host = "127.0.0.1" if port == 80 else f"127.0.0.1:{port}"
        origins = self.headers.get_all("Origin", [])
        return (self.headers.get_all("Host") == [host] and
                (origins == ["http://" + host] or (self.command == "GET" and not origins)))

    def do_GET(self):
        if not self.same_origin():
            return self.send_error(403)
        if self.path == "/api/status":
            return self.reply(200, {"enabled": bool(api_key())})
        if self.path == "/":
            try:
                content = EDITOR.read_bytes()
            except OSError:
                return self.reply(503, {"error": "먼저 python3 tools/build.py를 실행하세요."})
            return self.reply(200, content)
        self.send_error(404)

    def do_POST(self):
        if not self.same_origin():
            return self.send_error(403)
        if self.path != "/api/generate":
            return self.send_error(404)
        if self.headers.get_content_type() != "application/json":
            return self.send_error(415)
        try:
            require("Transfer-Encoding" not in self.headers)
            require(len(self.headers.get_all("Content-Length", [])) == 1)
            size = int(self.headers["Content-Length"])
            require(0 < size <= 8192)
            raw = self.rfile.read(size)
            require(len(raw) == size)
            data = json.loads(raw.decode("utf-8"), object_pairs_hook=unique)
            require(isinstance(data, dict) and data.keys() == {"prompt"})
            prompt = data["prompt"]
            require(isinstance(prompt, str) and 1 <= len(prompt) <= 400 and prompt.strip())
            prompt.encode("utf-8")
        except (ValueError, OSError, RecursionError):
            return self.reply(400, {"error": "그림 설명을 1~400자로 입력하세요."})
        key = api_key()
        if not key:
            return self.reply(503, {"error": "로컬 서버의 OPENAI_API_KEY를 설정하세요."})
        if not BUSY.acquire(blocking=False):
            return self.reply(429, {"error": "이전 그림을 생성 중입니다. 잠시 기다려 주세요."})
        try:
            sprite = generate(prompt.strip(), key)
        except HTTPError as exc:
            if exc.code == 429:
                return self.reply(429, {"error": "API 사용 한도와 잔액을 확인한 뒤 다시 시도하세요."})
            return self.reply(502, {"error": "OpenAI API 키와 모델 설정을 확인하세요."})
        except (OSError, HTTPException):
            return self.reply(502, {"error": "OpenAI에 연결할 수 없습니다. 잠시 후 다시 시도하세요."})
        except (ValueError, KeyError, TypeError, IndexError, RecursionError):
            return self.reply(502, {"error": "스프라이트를 만들지 못했습니다. 설명을 바꿔 보세요."})
        finally:
            BUSY.release()
        self.reply(200, sprite)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    if not EDITOR.is_file() or (EDITOR.parents[1] / "docs").is_dir():
        from build import build
        build()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        print(f"Dotmint  http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
