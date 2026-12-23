"""Follow an intentionally wrong answer and three stand-ins through export and reload."""
import json
import sys
from threading import Thread

sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def check(browser, origin, width, lang):
    touch = width < 500
    page = browser.new_page(viewport={"width": width, "height": 800},
                            has_touch=touch, locale=lang, reduced_motion="reduce")
    page.set_default_timeout(30000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)

    def hit(selector):
        button = page.locator(selector) if isinstance(selector, str) else selector
        button.tap() if touch else button.click()

    page.goto(origin + "?lang=" + lang)
    ja = lang=="ja"
    hit('[data-group="4"]')
    hit('[data-field="glasses"][data-opt="1"]')
    hit('#store')
    hit('#commit')
    hit('[data-page="3"]')
    hit('.entryActions button:nth-child(5)')
    hit(page.get_by_text("顔を隠して答える" if ja else "Hide face and answer",exact=True))
    for key, answer in zip(("hair","glasses","beard","mark"),("forgot",2,"forgot","unseen")):
        expect(page.locator('.rec-notebook canvas')).to_have_count(0)
        expect(page.locator('.rec-answer-list dd')).to_have_count(4)
        if key in ('beard','mark'):
            hit('.rec-magnify')
            expect(page.locator('.rec-magnify')).to_have_attribute('aria-pressed','true')
            expect(page.locator('.rec-samples input:checked')).to_have_count(0)
        hit(f'label:has(input[name="rec-{key}"][value="{answer}"])')
        hit(".rec-next")
    toggle=page.get_by_text("ほくろ・傷を囲む" if ja else "Circle mole or scar",exact=True)
    hit(toggle)
    expect(toggle).to_have_attribute("aria-pressed","true")
    hit(page.get_by_text("仮のパーツを替える" if ja else "Swap stand-ins",exact=True))
    hit(page.get_by_text("再現した顔を作業台へ" if ja else "Open yours in studio",exact=True))
    original = 'お題は丸、回答は角' if ja else 'Original Round / answered Square'
    placeholder = '見なかった' if ja else 'Didn’t look'
    for phrase in [original,placeholder]:
        expect(page.locator('#source')).to_contain_text(phrase)
    hit('#store')
    with page.expect_download() as dl:
        hit('#json')
    raw = dl.value.path().read_bytes()
    assert json.loads(raw)['observed']=={"glasses":1}
    hit('#commit')
    page.reload()
    hit('[data-page="3"]')
    expect(page.locator('.origin').first).to_contain_text(original)
    page.set_input_files('#file',dict(name='again.json',mimeType='application/json',buffer=raw))
    expect(page.locator('#source')).to_contain_text(original)
    hit('#finish')
    for phrase in [original,placeholder]:
        expect(page.locator('#finishCredit')).to_contain_text(phrase)
    photo = page.locator('[data-save-finish="photo"]')
    expect(photo).to_be_enabled(timeout=45000)
    for img in page.locator('.finishPrint img').all():
        assert original in img.get_attribute('alt') and placeholder in img.get_attribute('alt')
        assert img.evaluate("""async img=>{
            await img.decode();
            const c=document.createElement('canvas');
            c.width=c.height=1200;
            const ctx=c.getContext('2d');
            ctx.drawImage(img,0,0);
            const footer=ctx.getImageData(0,1170,1200,18).data;
            let fg=0,bg=0;
            for(let i=0;i<footer.length;i+=4){
                if(footer[i]>200)fg++;
                if(footer[i]<70)bg++;
            }
            return fg>90&&bg>8000;
        }""")
    hit('#close')
    hit('#rate')
    hit('#jumpRatingNote')
    expect(page.locator('#ratedResult')).to_be_in_viewport()
    page.select_option('[data-rate="teeth"]','2')
    hit('#toBoard')
    hit('#close')
    hit('#rate')
    expect(page.locator('[data-rate="teeth"]')).to_have_value('2')
    page.select_option('[data-rate="eyes"]','4')
    hit('#rateDone')
    hit('#finishNearSave')
    note=page.locator('#finishCredit')
    for expected in (['歯 · 自信がない','目 · 未観察'] if ja else ['Teeth · Unsure','Eyes · Unobserved']):
        expect(note).to_contain_text(expected)
    assert note.inner_text().count(placeholder)==1
    hit('#close')
    hit('[data-angle="90"]')
    hit('#rate')
    hit('#toBoard')
    if touch:
        hit('#proofGrid button:first-child')
    expect(page.locator('#pairEyes')).to_be_visible()
    expect(page.locator('#pairEyes canvas')).to_have_count(2)
    expect(page.locator('#pairTeeth')).to_be_visible()
    expect(page.locator('#pairTeeth canvas')).to_have_count(2)
    hit('#useProof')
    assert page.inner_text('#angle').strip().startswith('0°')
    expect(page.locator('#store')).to_contain_text('B')
    hit('#store')
    expect(page.locator('#dialogTitle')).to_contain_text('B')
    hit('#close')
    hit('[data-page="1"]')
    expect(page.locator('.cf-optional details')).to_be_hidden()
    hit('[data-case="more"]')
    box = page.locator('[data-case="assist"]')
    expect(box).not_to_be_checked()
    expect(page.locator('[data-case="mark"]')).to_have_count(0)
    hit('[data-case="A"]')
    hit('[data-case="check"]')
    expect(page.locator('.cf-hint')).to_contain_text('ヒント' if ja else 'guides')
    hit('.cf-assist')
    expect(box).to_be_checked()
    expect(page.locator('.cf-caption')).to_contain_text('前端' if ja else 'front of the rim')
    expect(page.locator('[data-case="A"]')).to_have_attribute('aria-pressed', 'true')
    hit('.cf-assist')
    expect(box).not_to_be_checked()
    for key in ('A', 'B', 'C', 'check'):
        hit(f'[data-case="{key}"]')
    expect(page.locator('.cf-caption')).to_contain_text('前端' if ja else 'front of the rim')
    expect(page.locator('[data-case="overlay"]')).to_have_attribute('aria-pressed', 'true')
    for key in ('tab1', 'seat1', 'model', 'seat1'):
        hit(f'[data-case="{key}"]')
    expect(page.locator('.cf-scene')).to_contain_text('覚えていない' if ja else 'forgetting')
    hit('[data-case="seat2"]')
    hit('[data-case="unknown"]')
    expect(page.locator('.cf-note')).to_contain_text('未確認' if ja else 'Unconfirmed')
    assert not errors,errors
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    print("PASS evidence",browser.browser_type.name,width,lang,flush=True)
    page.close()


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
