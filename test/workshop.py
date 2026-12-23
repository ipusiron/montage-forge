"""Exercise the studio, marks, confidence and saved versions in a real browser."""
import sys
from threading import Thread
sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def exercise(browser, url, width, ja):
    p = browser.new_page(locale="ja" if ja else "en", viewport={"width": width, "height": 800},
                         has_touch=ja, reduced_motion="reduce")
    p.set_default_timeout(10000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    p.goto(url + ("?lang=ja" if ja else "?lang=en"))
    def hit(selector):
        btn = p.locator(selector).first
        btn.tap() if ja else btn.click()
    def stable():
        p.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))")
        assert not errors, errors
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    def read():
        return p.evaluate("JSON.parse(localStorage.getItem('montage-forge.portraits.v1'))")
    stable()
    hit("#recenter")
    p.select_option("#scene", "3")
    hit('[data-sculpt-mode="shape"]')
    jaw = p.locator('[data-handle="jaw"]')
    before = p.input_value("#val-jaw")
    jaw.press('ArrowRight')
    stable()
    assert p.input_value("#val-jaw") != before
    hit("#undo")
    assert p.input_value("#val-jaw") == before
    hit('[data-angle="90"]')
    expect(p.locator('[data-handle="nose"]')).to_be_visible()
    hit('[data-angle="0"]')
    hit('[data-sculpt-mode="marks"]')
    hit('[data-spot-type="1"]')
    stable()
    p.locator("#markPad").focus()
    p.keyboard.press("Enter")
    stable()
    expect(p.locator("#deleteSpot")).to_be_enabled()
    hit('[data-spot-color="2"]')
    hit('[data-sculpt-mode="rotate"]')
    hit('[data-group="2"]')
    hit('.swatches summary')
    hit('.swatches button')
    expect(p.locator("#val-bridge")).to_have_value("4")
    hit('#rate')
    p.select_option('[data-rate="eyes"]', '0')
    p.select_option('[data-rate="mouth"]', '2')
    p.select_option('[data-rate="beard"]', '4')
    hit('#rateDone')
    expect(p.locator('#mask')).to_have_attribute("aria-pressed","true")
    hit('#mask')
    prefix = '案 ' if ja else 'Portrait '
    hit('#store')
    expect(p.locator('#entryName')).to_have_value(prefix+'01')
    expect(p.locator('#commit')).to_be_focused()
    p.fill('#entryTags','港町')
    hit('#commit')
    stable()
    initial = read()[0]
    assert initial['name'] == prefix+'01'
    assert initial["params"]["spots"][0]["type"]==1 and initial["params"]["spots"][0]["color"]==2
    assert initial["confidence"] == dict(eyes=0,mouth=2,beard=4)
    hit('[data-angle="90"]')
    hit('#rate')
    hit('#vary')
    hit('#alternates button:nth-child(2)')
    assert p.inner_text('#angle').strip().startswith('0°')
    hit('[data-view-mode="2"]')
    p.locator('#cut').press('ArrowRight')
    expect(p.locator('#cut')).to_have_value('51')
    hit('[data-view-mode="1"]')
    p.locator('#peek').focus()
    p.keyboard.down("Space")
    assert p.locator('#glass.peeking').count()
    p.keyboard.up("Space")
    assert not p.locator('#glass.peeking').count()
    hit('#swap')
    stable()
    hit('#swap')
    hit('#compare')
    hit('#store')
    expect(p.locator('#entryName')).to_have_value(prefix+'01')
    expect(p.locator('#newName')).to_contain_text(prefix+'02')
    hit('#saveRevision')
    v2, v1 = read()
    assert v2['family']==v1['family'] and v2['revision']==2
    diffs={k for k,v in v2['params'].items() if v!=v1['params'][k]}
    assert diffs=={'mouth','lips','smile','expression','beard','beardGrey'},diffs
    hit("#store")
    p.fill("#entryNote","A")
    hit("#replacePortrait")
    hit("#confirmReplace")
    assert len(read())==2 and read()[0]["note"]=="A"
    p.reload()
    hit('[data-page="3"]')
    p.fill('#albumSearch','港町')
    assert p.locator('.albumGrid article:visible').count()==2
    hit('.albumStar')
    hit('#onlyFavorites')
    assert p.locator('.albumGrid article:visible').count()==1
    hit('.entryActions button')
    stable()
    hit('#png')
    expect(p.locator('#saveImage')).to_be_in_viewport(ratio=0.99)
    with p.expect_download() as dl:
        hit('#saveImage')
    data=dl.value.path().read_bytes()
    assert int.from_bytes(data[16:20],'big')==1500 and int.from_bytes(data[20:24],'big')>=1490
    hit('#close')
    hit('#mix')
    hit('#store')
    expect(p.locator('#entryName')).to_have_value(prefix+'02')
    hit('#close')
    hit('#store')
    expect(p.locator('#entryName')).to_have_value(prefix+'02')
    if ja:
        hit('#commit')
    else:
        p.keyboard.press('Enter')
    assert read()[0]['name'] == prefix+'02'
    hit('#mix')
    hit('#store')
    expect(p.locator('#entryName')).to_have_value(prefix+'03')
    p.fill('#entryName','Harbor')
    hit('#commit')
    assert read()[0]['name'] == 'Harbor'
    hit('#store')
    expect(p.locator('#entryName')).to_have_value('Harbor')
    hit('#close')
    stable()
    print('PASS studio',browser.browser_type.name,width,'ja' if ja else 'en',flush=True)
    p.close()


if __name__=="__main__":
    server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as w:
            for which in sys.argv[1:] or ["chromium","webkit","firefox"]:
                b=getattr(w,which).launch()
                try:
                    exercise(b,f"http://127.0.0.1:{server.server_port}/index.html",360,True)
                    exercise(b,(ROOT/"index.html").as_uri(),1280,False)
                finally:
                    b.close()
    finally:
        server.shutdown()
        server.server_close()
