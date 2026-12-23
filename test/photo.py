"""Exercise local photo fitting, sculpting and storage with fictional faces only."""
from base64 import b64decode
import json
import re
import sys
from threading import Thread

sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


LANDMARKS = sorted("le re lc rc ln rn lm rm lj rj chin".split())
ALBUM = "montage-forge.portraits.v1"


def check(browser, url, width, lang, fmt):
    mobile = width < 500
    page = browser.new_page(viewport={"width": width, "height": 800}, locale=lang,
                            has_touch=mobile, reduced_motion="reduce")
    page.set_default_timeout(18000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("websocket", lambda ws: errors.append("unexpected WebSocket"))
    photo_error = page.locator("#photoError")
    points = page.locator("#photoBoard button[data-landmark]")
    apply = page.locator("#photoApply")

    def settle():
        page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))")
        assert not errors, errors
        assert page.evaluate("""() => [document.documentElement, ...document.querySelectorAll('dialog[open]')]
            .every(el => el.scrollWidth <= el.clientWidth + 1)"""), (width, lang, "overflow")

    def hit(selector):
        button = page.locator(selector)
        button.tap() if mobile else button.click()
        settle()

    def image(selector="#portrait", mime="image/png"):
        return page.locator(selector).evaluate("(c, mime) => c.toDataURL(mime)", mime)

    def ready():
        expect(apply).to_be_enabled()
        expect(photo_error).to_be_hidden()
        expect(page.locator("canvas#photoModel")).to_be_visible()
        expect(points).to_have_count(11)
        assert points.evaluate_all("bs => bs.map(b => b.dataset.landmark).sort()") == LANDMARKS
        assert points.evaluate_all("""bs => bs.every(b => {
            const r = b.getBoundingClientRect();
            return r.width && r.height && r.left >= 0 && r.right <= innerWidth + 1 && !b.disabled;
        })""")
        settle()

    page.goto(url + "?lang=" + lang)
    hit('[data-angle="0"]')
    initial = image()
    hit('[data-preset="1"]')
    mime = "image/" + fmt
    header, encoded = image(mime=mime).split(",", 1)
    assert header == "data:" + mime + ";base64"
    fixture = dict(name="fictional-local-only-4791." + fmt, mimeType=mime, buffer=b64decode(encoded))
    hit("#undo")
    assert image() == initial

    # Cancelling even a fully rendered sample must leave the previous history intact.
    hit("#fromPhoto")
    expect(photo_error).to_be_hidden()
    hit("#photoSample")
    ready()
    if mobile:
        hit("#photoDown")
        expect(page.locator("#photoModel")).to_be_in_viewport()
        hit("#photoUp")
        expect(page.locator("#photoBoard")).to_be_in_viewport()
    else:
        eye = page.locator('[data-landmark="le"]')
        bounds = eye.bounding_box()
        x, y = bounds["x"]+bounds["width"]/2, bounds["y"]+bounds["height"]/2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x-10, y+5, steps=3)
        page.mouse.up()
        assert eye.bounding_box()["x"] < bounds["x"]-8
        hit("#photoUndo")
        assert abs(eye.bounding_box()["x"]-bounds["x"]) < 1
    hit("#photoZoom")
    expect(page.locator("#photoZoom")).to_have_attribute("aria-pressed", "true")
    hit("#photoEyes")
    expect(apply).to_be_disabled()
    board = page.locator("#photoBoard")
    rect = board.bounding_box()
    for x in [.38,.62]:
        position = {"x":round(rect["width"]*x),"y":round(rect["height"]*.45)}
        board.tap(position=position) if mobile else board.click(position=position)
    ready()
    hit("#photoUndo")
    hit('[data-photo-yaw="90"]')
    expect(page.locator('[data-photo-yaw="90"]')).to_have_attribute("aria-pressed","true")
    hit("#close")
    assert image() == initial
    expect(page.locator("#undo")).to_be_disabled()
    expect(page.locator("#redo")).to_be_enabled()

    def watch(request):
        if request.url.startswith(("http:", "https:")):
            errors.append("unexpected HTTP request during photo editing: " + request.resource_type)

    def private(text):
        for token in ("fictional-local-only-4791", "broken-local-only-4791", "data:image/",
                      "blob:", encoded[:96], encoded[512:608]):
            assert token not in text, "source image or filename in saved data"

    hit("#fromPhoto")
    page.on("request", watch)
    page.set_input_files("#photoFile", dict(name="broken-local-only-4791.png",
                                            mimeType="image/png", buffer=b"not a PNG"))
    expect(photo_error).to_be_visible()
    expect(photo_error).to_have_text(re.compile("[ぁ-んァ-ン一-龯]" if lang == "ja" else "[a-zA-Z]"))
    assert image() == initial
    page.set_input_files("#photoFile", fixture)
    ready()

    # A keyboard correction must move both the control and the rendered model.
    mouth = page.locator('#photoBoard [data-landmark="lm"]')
    before = image("#photoModel")
    x = mouth.bounding_box()["x"]
    for _ in range(8):
        mouth.press("ArrowLeft")
    settle()
    assert mouth.bounding_box()["x"] < x
    assert image("#photoModel") != before, "mouth adjustment did not change the preview"
    assert image() == initial, "preview modified the studio before Apply"
    private(page.evaluate("JSON.stringify([localStorage, sessionStorage])"))
    hit("#photoApply")
    expect(page.locator("#dialog")).to_be_hidden()
    hit('[data-angle="0"]')
    fitted = image()
    assert fitted != initial
    hit("#photoCompare")
    fade = page.locator("#photoFade")
    fade.press("ArrowRight")
    assert page.locator(".photoOverlay canvas").last.evaluate("c=>c.style.opacity") == "0.51"
    hit("#photoResume")
    assert image() == fitted
    hit("#undo")
    expect(page.locator("#photoRef")).to_have_count(0)
    assert image() == initial
    expect(page.locator("#undo")).to_be_disabled()
    hit("#redo")
    assert image() == fitted

    # Use the normal profile sculpt handle to edit depth after fitting a front view.
    hit('[data-angle="90"]')
    hit('[data-group="2"]')
    hit('[data-sculpt-mode="shape"]')
    profile = image()
    depth = int(page.input_value("#val-nose"))
    delta = 1 if depth < 4 else -1
    page.locator('[data-handle="nose"]').press("ArrowRight" if delta == 1 else "ArrowLeft")
    settle()
    expect(page.locator("#val-nose")).to_have_value(str(depth + delta))
    edited = image()
    assert edited != profile
    hit("#undo")
    assert image() == profile
    hit("#redo")
    assert image() == edited
    hit('[data-sculpt-mode="rotate"]')
    hit("#quickSave")
    with page.expect_download() as export:
        hit("#json")
    raw = export.value.path().read_bytes()
    private(export.value.suggested_filename)
    private(raw.decode("utf-8"))
    record = json.loads(raw)
    assert record["params"]["nose"] == depth + delta
    hit("#commit")
    private(page.evaluate("JSON.stringify([localStorage, sessionStorage])"))
    saved = page.evaluate("key => JSON.parse(localStorage.getItem(key))", ALBUM)
    assert len(saved) == 1 and saved[0]["params"] == record["params"]
    page.remove_listener("request", watch)

    # Both routes must reconstruct the same edited profile without the source file.
    page.reload()
    hit('[data-page="3"]')
    hit(".entryActions button:first-child")
    hit('[data-angle="90"]')
    assert image() == edited, "album lost the fitted portrait"
    hit('[data-preset="0"]')
    hit('[data-page="3"]')
    page.set_input_files("#file", dict(name="portrait.json", mimeType="application/json", buffer=raw))
    hit('[data-angle="90"]')
    assert image() == edited, "JSON lost the fitted portrait"
    # Reuse the same base twice. Only the latest import has a reference.
    for keep in (False, True):
        hit("#fromPhoto")
        hit("#photoSample")
        ready()
        if not keep:
            page.locator("#photoKeep").uncheck()
        hit("#photoApply")
        expect(page.locator("#photoRef")).to_have_count(int(keep))
    hit("#undo")
    expect(page.locator("#photoRef")).to_have_count(0)
    hit("#fromPhoto")
    hit("#photoSample")
    ready()
    hit("#photoApply")
    hit("#photoRemove")
    expect(page.locator("#photoRef")).to_have_count(0)
    page.close()
    print("PASS photo", browser.browser_type.name, width, lang, fmt, flush=True)


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            for engine in sys.argv[1:] or ["chromium", "webkit", "firefox"]:
                browser = getattr(pw, engine).launch()
                try:
                    check(browser, (ROOT / "index.html").as_uri(), 320, "ja", "png")
                    check(browser, f"http://127.0.0.1:{server.server_port}/index.html", 1280, "en", "jpeg")
                finally:
                    browser.close()
    finally:
        server.shutdown()
        server.server_close()
