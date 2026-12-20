"""Hash only the exact inline CSS and JavaScript in the offline release."""
import base64
import hashlib
import re


def hash_sources(blocks):
    if not blocks:
        raise ValueError("The release needs both scripts and styles")
    return " ".join(
        "'sha256-" + base64.b64encode(hashlib.sha256(block.encode()).digest()).decode() + "'"
        for block in blocks
    )


def policy(scripts, styles):
    return "; ".join([
        "default-src 'none'", "base-uri 'none'", "object-src 'none'",
        "connect-src 'none'", "form-action 'none'", "frame-src 'none'",
        "worker-src 'none'", "img-src data:",
        "script-src " + hash_sources(scripts), "script-src-attr 'none'",
        "style-src " + hash_sources(styles), "style-src-attr 'none'",
        "require-trusted-types-for 'script'", "trusted-types 'none'",
    ])


def add_policy(html):
    charset = '<meta charset="utf-8">'
    if html.count(charset) != 1 or 'content-security-policy' in html.lower():
        raise ValueError("Expected one UTF-8 declaration and no pre-existing CSP")
    csp = policy(
        re.findall(r"<script>(.*?)</script>", html, re.S),
        re.findall(r"<style>(.*?)</style>", html, re.S),
    )
    return html.replace(charset, f'''{charset}
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="Content-Security-Policy" content="{csp}">''')
