"""A front portrait and a second, independent profile (synthetic images only)."""
from base64 import b64decode
from threading import Thread
import json
import sys
sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def check(browser, url, width, lang):
    touch = width < 500
    p = browser.new_page(viewport={"width": width, "height": 800}, locale=lang,
                         has_touch=touch, reduced_motion="reduce")
    errors = []
    p.set_default_timeout(20000)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    p.goto(url + "?lang=" + lang)
    p.wait_for_selector('#portrait')

    def check_page():
        p.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))")
        assert not errors, errors
        assert p.evaluate("""() => [document.documentElement,...document.querySelectorAll('dialog[open]')]
            .every(el=>el.scrollWidth<=el.clientWidth+1)"""), "horizontal overflow"

    def hit(selector):
        if touch:
            p.tap(selector)
        else:
            p.click(selector)
        check_page()

    def image(where):
        return p.locator(where).evaluate("c=>c.toDataURL()")

    def sample(yaw):
        data = p.evaluate("""yaw=>{
          const c=document.createElement('canvas');c.width=c.height=640;
          Forge3D.draw(c,ForgeModel.clean({nose:2,chin:-3,hair:4}),{yaw,fit:.93});
          return c.toDataURL().split(',')[1];
        }""", yaw)
        return dict(name="fixture_9719.png", mimeType="image/png", buffer=b64decode(data))

    hit('#rate')
    p.select_option('[data-rate="mouth"]', '2')
    hit('#rateDone')
    hit('#fromPhoto')
    hit('#photoPairSample')
    expect(p.locator('#photoBase')).to_have_value("draft")
    expect(p.locator('#photoApply')).to_be_enabled()
    p.on("request", lambda r: errors.append("unexpected network request")
         if r.url.startswith(("http:", "https:")) else None)
    hit('#profileTab')
    expect(p.locator("#photoBoard button")).to_have_count(5)
    hit('#removeProfile')
    expect(p.locator("#photoBoard button")).to_have_count(11)
    expect(p.locator('#profileTab')).to_be_hidden()
    front = sample(0)
    side = sample(-90)
    p.set_input_files("#photoFile", front)
    expect(p.locator('#photoApply')).to_be_enabled()
    p.set_input_files('#profileFile', dict(name="bad.png", mimeType="image/png", buffer=b"bad"))
    expect(p.locator('#photoError')).to_be_visible()
    expect(p.locator('#photoApply')).to_be_enabled()
    p.set_input_files('#profileFile', side)
    expect(p.locator('#profileTab')).to_have_attribute('aria-pressed', 'true')
    expect(p.locator("#photoError")).to_be_hidden()
    p.select_option('#profileDir', '-1')
    check_page()
    expect(p.locator('#photoApply')).to_be_enabled()
    nose = p.locator('[data-landmark="nose"]')
    before = image('#photoModel')
    original = nose.evaluate('b=>b.style.left')
    nose_value = p.inner_text('#profileReadings').split('/')[0].split('／')[0]
    direction = 'ArrowLeft' if '-4' in nose_value else 'ArrowRight'
    for _ in range(3):
        nose.press('Shift+'+direction)
        check_page()
        if before != image('#photoModel'):
            break
    x = nose.evaluate('b=>b.style.left')
    assert original != x and before != image('#photoModel')
    hit('#photoFrontTab')
    hit('#profileTab')
    assert nose.evaluate('b=>b.style.left') == x
    p.select_option('#profileDir','1')
    p.select_option('#profileDir','-1')
    assert nose.evaluate('b=>b.style.left') == x
    hit('#photoUndo')
    hit('#photoReset')
    assert nose.evaluate('b=>b.style.left') == original
    hit('#photoZoom')
    hit('#photoZoom')
    if touch:
        hit('#photoDown')
        expect(p.locator('#photoModel')).to_be_in_viewport()
        hit('#photoUp')
        expect(p.locator('#photoBoard')).to_be_in_viewport()
    hit('#photoApply')
    hit('#photoCompare')
    check = image('#photoFront')
    hit('#overlaySide')
    assert check != image('#photoFront')
    hit('#overlayFront')
    assert check == image('#photoFront')
    hit('#photoResume')
    hit('#quickSave')
    with p.expect_download() as export:
        hit('#json')
    raw = export.value.path().read_text(encoding='utf8')
    d = json.loads(raw)
    assert d['inputKind'] == 'pair' and d['confidence']['mouth']==2
    hit('#commit')
    stored = p.evaluate("JSON.stringify([localStorage,sessionStorage])")
    for token in ("fixture_9719", "data:image/", "blob:", "landmark", "profileFile", "sideX"):
        assert token not in stored+raw
    hit('#photoRemove')
    expect(p.locator('#photoRef')).to_have_count(0)
    p.close()
    print("PASS views", browser.browser_type.name, width, lang, flush=True)


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            for engine in sys.argv[1:] or ["chromium", "webkit", "firefox"]:
                browser = getattr(pw, engine).launch()
                try:
                    check(browser, (ROOT / "index.html").as_uri(), 320, "ja")
                    check(browser, f"http://127.0.0.1:{server.server_port}/index.html", 1280, "en")
                finally:
                    browser.close()
    finally:
        server.shutdown()
        server.server_close()
