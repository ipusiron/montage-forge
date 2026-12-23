"""Visible hair, stubble and cosmetics changes, history and JSON round trip."""
import json
import sys
from threading import Thread

sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def check(browser, origin, width, lang):
    touch = width < 500
    page = browser.new_page(viewport={"width": width, "height": 800},
                            has_touch=touch, locale=lang, reduced_motion="reduce")
    page.set_default_timeout(18000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)

    def hit(selector):
        button = page.locator(selector)
        button.tap() if touch else button.click()

    def group(index):
        hit(f'[data-group="{index}"]')
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), (width, index)
        assert not errors, errors

    def delta(save=False):
        # Compare frames in this browser at one angle. Do not use cross-browser
        # golden pixels or rely on the labels to tell us if the picture changed.
        return page.locator("#portrait").evaluate("""async (c, save) => {
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
            if (save) { window.previousFrame = data; return; }
            const old = window.previousFrame;
            if (old.length !== data.length) throw Error('Unexpected portrait resize');
            let changed = 0;
            for (let i=0; i<data.length; i+=4) {
                if (Math.abs(old[i]-data[i])+Math.abs(old[i+1]-data[i+1])+
                    Math.abs(old[i+2]-data[i+2]) > 10) changed++;
            }
            return changed;
        }""", save)

    def change(field, value):
        sel = f'button[data-field="{field}"][data-opt="{value}"]'
        delta(save=True)
        hit(sel)
        expect(page.locator(sel)).to_have_attribute("aria-pressed", "true")
        assert delta() > 15, (field, value, "rendering unchanged")
        assert not errors, errors

    page.goto(origin + "?lang=" + lang)
    page.select_option("#filter-gender", "1")
    hit('[data-preset="1"]')
    hit("#recenter")
    group(5)
    change("lipTint", 3)
    change("lipTint", 0)
    hit("#undo")
    assert delta() == 0, "undo did not restore lipstick"
    change("eyeShadow", 2)
    change("eyeLine", 3)
    change("blusher", 2)
    group(1)
    change("browGrey", 6)
    group(3)
    change("hairGrey", 5)
    change("hairGrey", 6)
    change("beard", 3)
    change("beard", 4)
    change("beardGrey", 6)
    delta(save=True)
    hit('[data-angle="90"]')
    expect(page.locator("#angle")).to_contain_text("90°")
    assert delta() > 100
    hit("#recenter")
    assert delta() == 0, "details moved when returning to the front"

    hit("#store")
    with page.expect_download() as export:
        hit("#json")
    raw = export.value.path().read_bytes()
    values = json.loads(raw)["params"]
    edited = dict(hairGrey=6, browGrey=6, beard=4, beardGrey=6,
                  lipTint=3, blusher=2, eyeLine=3, eyeShadow=2)
    assert {k: values[k] for k in edited} == edited
    hit("#close")
    hit('[data-page="3"]')
    page.set_input_files("#file", dict(name="portrait.json", mimeType="application/json", buffer=raw))
    page.wait_for_selector("#portrait")
    assert delta() == 0, "reopened JSON changed the front view"
    group(5)
    hit('#noMakeup')
    assert delta() > 15
    for field in ['lipTint','eyeShadow','eyeLine','blusher']:
        expect(page.locator(f'[data-field="{field}"][data-opt="0"]')).to_have_attribute('aria-pressed','true')
    hit('#undo')
    assert delta() == 0
    hit('#rate')
    page.select_option('[data-rate="makeup"]','2')
    hit('#toBoard')
    expect(page.locator('.proofIntro')).to_contain_text('319')
    hit('#allSet')
    page.wait_for_selector('#proofGrid[aria-busy=false]')
    hit('#proofGrid button:nth-child(3)')
    hit('#useProof')
    hit('#listDiff')
    changes=page.locator('.differences tbody th').all_inner_texts()
    assert changes==(['アイライン'] if lang=='ja' else ['Eyeliner']),changes
    hit('#close')
    hit('#undo')
    hit('#store')
    hit('#commit')
    hit('[data-page="3"]')
    hit('.entryActions button:nth-child(5)')
    btn=page.get_by_text('顔を隠して答える' if touch else 'Hide face and answer',exact=True)
    btn.tap() if touch else btn.click()
    for key in ['hair','glasses','beard','mark']:
        hit(f'label:has(input[name="rec-{key}"][value="{values[key]}"])')
        hit('.rec-next')
    expect(page.locator('.rec-ledger .rec-match')).to_have_count(4)
    assert not errors, errors
    page.close()
    print("PASS detail", browser.browser_type.name, width, lang, flush=True)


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
