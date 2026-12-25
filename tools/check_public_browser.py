"""Smoke-test a Pages build offline with Playwright Chromium and Pillow."""

import argparse
import json
import os
from pathlib import Path
from zipfile import ZipFile

from PIL import Image
from playwright.sync_api import expect, sync_playwright


URL = "https://pages.invalid/editor/"


def download(page, menu, action):
    page.click(menu)
    with page.expect_download() as job:
        page.click(action)
    return job.value.path()


def upload(page, selector, data):
    page.set_input_files(selector, {
        "name": "test.json", "mimeType": "application/json", "buffer": data,
    })


def reject_invalid(page, selector):
    toast = page.locator("#toast")
    previous = toast.text_content()
    upload(page, selector, b"{}")
    expect(toast).not_to_have_text(previous)
    expect(toast).to_be_visible()


def check_creator(page):
    expect(page.locator("#creator")).to_be_visible()
    page.fill("#character-brief", "은발에 푸른 망토를 입은 토끼 검사")
    page.click("#make-character")
    page.fill("#action-brief", "대검으로 묵직한 3단 콤보")
    page.click("#make-action")
    expect(page.locator("#creator-frames button")).to_have_count(40)
    page.click("#contact-jumps button:first-child")
    page.click("#tweak-frames")
    page.click("#more")
    page.click("#apply-frames")
    with page.expect_download() as job:
        page.click("#creator-save")
    project = job.value.path().read_bytes()
    assert "은발".encode() not in project, "Character prompts must stay out of project files"
    page.click('[data-action="walk"]')
    upload(page, "#creator-file", project)
    expect(page.locator("#creator-frames button")).to_have_count(40)
    with ZipFile(download(page, "#creator-export", '[data-output="game"]')) as archive:
        assert archive.testzip() is None
        assert all(any(n.endswith(ext) for n in archive.namelist())
                   for ext in (".png", ".png.meta", ".tres", ".anim", ".sprite.json"))
        name = next(n for n in archive.namelist() if n.endswith(".sprite.json"))
        assert json.loads(archive.read(name)) == json.loads(project)["clips"]["combo"]["doc"]
    png = download(page, "#creator-export", '[data-output="source"]').read_bytes()
    page.set_input_files("#import-png-file", {"name": "hero.png", "mimeType": "image/png", "buffer": png})
    page.click("#slice-import")
    expect(page.locator('[data-action="idle"]')).to_have_attribute("aria-pressed", "true")


def check_editors(page):
    check_creator(page)
    page.click("#motion-tab")
    combo = page.locator('#motion-list [data-value="combo"]')
    combo.click()
    page.click("#rig-play")
    initial = page.input_value("#scrub")
    page.wait_for_function("v => document.querySelector('#scrub').value !== v", arg=initial)
    page.click("#rig-play")
    reject_invalid(page, "#rig-file")
    expect(combo).to_have_attribute("aria-pressed", "true")

    page.click("#pose-mode")
    page.click('#motion-list [data-value="idle"]')
    page.fill("#hold", "610")
    page.press("#hold", "Tab")
    combo.click()
    page.click("#hit-links button:first-child")
    page.fill("#hold", "310")
    page.press("#hold", "Tab")
    page.click("#pose-mode")
    with ZipFile(download(page, "#rig-export", "#pack-one")) as archive:
        assert archive.testzip() is None, "Corrupt game ZIP"
        names = archive.namelist()
        assert len(names) == len(set(names)), "Duplicate ZIP paths"
        assert all("/" not in n and "\\" not in n and ":" not in n for n in names), names
        motion = archive.read(next(n for n in names if n.endswith(".motion.json")))
        clip = json.loads(motion)
        assert len(clip["hits"]) == 3, "Expected a three-hit combo"
        assert clip["config"]["edits"] == {"knight/combo/10": {"ms": 310}}
        with archive.open(next(n for n in names if n.endswith(".png"))) as png:
            with Image.open(png, formats=["PNG"]) as sheet:
                assert sheet.format == "PNG"
                sheet.verify()
    page.click('#motion-list [data-value="idle"]')
    upload(page, "#rig-file", motion)
    expect(combo).to_have_attribute("aria-pressed", "true")
    page.click("#hit-links button:first-child")
    expect(page.locator("#frame-time")).to_have_text("310 ms")

    page.click("#pixel-tab")
    expect(page.locator("#ai-mode")).to_have_count(0)
    reject_invalid(page, "#file")
    sprite = {"name": "demo", "palette": {"a": "#125764"},
              "frames": [{"ms": 100, "rows": [".a", "a."]}]}
    upload(page, "#file", json.dumps(sprite).encode())
    expect(page.locator("#title")).to_have_text("demo")
    page.click("#more")
    duration = int(page.input_value("#ms"))
    assert duration > sprite["frames"][0]["ms"]
    sprite["frames"][0]["ms"] = duration
    saved = download(page, "#export", '[data-save="json"]')
    assert json.loads(saved.read_bytes()) == sprite, "Edited sprite did not round-trip"

    page.fill("#brief", "기사가 도깨비에게 3단 콤보 공격")
    page.click("#generate")
    expect(page.locator("#title")).to_have_text("duel")
    with Image.open(download(page, "#export", '[data-save="gif"]'), formats=["GIF"]) as gif:
        assert gif.format == "GIF" and gif.is_animated
        gif.seek(gif.n_frames - 1)
        gif.load()


def check(html):
    errors = []
    served = False

    def intercept(route):
        nonlocal served
        req = route.request
        if not served and req.url == URL and req.method == "GET" and req.resource_type == "document":
            served = True
            route.fulfill(content_type="text/html; charset=utf-8", body=html)
        else:
            errors.append(f"Unexpected request: {req.method} {req.url}")
            route.abort()

    def block_socket(socket):
        errors.append(f"Unexpected WebSocket: {socket.url}")
        socket.close()

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None)
        context = browser.new_context(offline=True, service_workers="block", reduced_motion="reduce")
        context.route("**/*", intercept)
        context.route_web_socket("**/*", block_socket)
        context.on("weberror", lambda event: errors.append(str(event.error)))
        context.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        context.add_init_script("""addEventListener('securitypolicyviolation', e =>
            console.error('CSP violation: ' + e.violatedDirective))""")
        page = context.new_page()
        page.set_default_timeout(10000)
        try:
            page.goto(URL)
            assert served and page.url == URL, "Did not load the local Pages document"
            csp = page.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute("content")
            assert "connect-src 'none'" in csp and "'unsafe-" not in csp, "Unexpected CSP"
            check_editors(page)
        finally:
            context.close()
            browser.close()
            if errors:
                raise AssertionError("\n".join(errors))
    print("Offline Pages check passed for character projects, animation, JSON, combo, game ZIP, PNG and GIF.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("html", type=Path)
    check(parser.parse_args().html.read_bytes())
