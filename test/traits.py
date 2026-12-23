"""Check skin, eye asymmetry, teeth, eyewear and their saved values in the UI."""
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
        button = page.locator(selector) if isinstance(selector, str) else selector
        button.tap() if touch else button.click()

    def group(index):
        hit(f'[data-group="{index}"]')
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), (width, index)
        assert not errors, errors

    def pixels(save=False):
        # Compare only images at the same size and in the same browser.
        # Also count changes per side of the eye band in the front view.
        return page.locator("#portrait").evaluate("""async (c, save) => {
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const {width:w, height:h} = c;
            const now = c.getContext("2d").getImageData(0, 0, w, h).data;
            if (save) {window.testPortrait = now; return;}
            const old = window.testPortrait;
            if (old.length !== now.length) throw Error("Canvas size changed");
            const changes = {total:0, left:0, right:0};
            for (let i = 0; i < now.length; i += 4) {
                const difference = Math.abs(now[i]-old[i]) + Math.abs(now[i+1]-old[i+1])
                                 + Math.abs(now[i+2]-old[i+2]);
                if (difference <= 10) continue;
                changes.total++;
                const x = (i/4 % w) / w, y = Math.floor(i/4 / w) / h;
                if (y > .39 && y < .55 && x > .29 && x < .71)
                    changes[x < .5 ? "left" : "right"]++;
            }
            return changes;
        }""", save)

    def change(field, value):
        selector = f'button[data-field="{field}"][data-opt="{value}"]'
        pixels(save=True)
        hit(selector)
        expect(page.locator(selector)).to_have_attribute("aria-pressed", "true")
        changed = pixels()["total"]
        assert changed > 5, (field, value, "too few pixels changed", changed)
        assert not errors, errors

    page.goto(origin + "?lang=" + lang)
    # Preset 02 starts without glasses or a beard. Keep the mouth and eyes visible.
    hit('[data-preset="1"]')
    hit("#recenter")
    group(1)
    for side, target, affected, other in [("Left", -4, "right", "left"),
                                          ("Right", 4, "left", "right")]:
        slider = page.locator("#val-aperture" + side)
        pixels(save=True)
        slider.press("Home" if target < 0 else "End")
        expect(slider).to_have_value(str(target))
        changes = pixels()
        assert changes[affected] > max(15, 4 * changes[other]), (side, changes)

    hit("#resetEyes")
    for key in ("apertureRight","apertureLeft"):
        assert page.input_value("#val-"+key)=="0"
    hit("#undo")
    assert page.input_value("#val-apertureLeft")=="-4"
    assert page.input_value("#val-apertureRight")=="4"
    group(6)
    for key, level in [("wrinkles", 4), ("sagging", 4), ("pigmentation", 3), ("acne", 3)]:
        change(key, level)
    group(7)
    closeup=page.locator('#mouthInset' if touch else '#mouthDetail')
    expect(closeup).to_be_visible()
    expect(page.locator('[data-field="toothColor"][data-opt="2"]')).to_be_disabled()
    for condition in (1, 2, 3, 4, 5, 6, 0, 2):
        change("teeth", condition)
    for color in (1, 2, 3):
        change("toothColor", color)
        if touch:
            expect(closeup).to_be_in_viewport()
    group(4)
    expect(page.locator('#mouthInset')).to_be_hidden()
    for glasses in (1, 2, 3, 4, 5, 0, 6):
        change("glasses", glasses)
    pixels(save=True)
    hit('[data-angle="90"]')
    assert pixels()["total"] > 100
    hit("#recenter")
    assert pixels()["total"] == 0, "front view changed after rotation"

    hit("#store")
    with page.expect_download() as export:
        hit("#json")
    raw = export.value.path().read_bytes()
    values = json.loads(raw)["params"]
    edited = dict(wrinkles=4, sagging=4, pigmentation=3, acne=3, apertureLeft=-4,
                  apertureRight=4, teeth=2, toothColor=3, glasses=6)
    assert {key: values[key] for key in edited} == edited, values
    hit("#close")
    hit('[data-page="3"]')
    page.set_input_files("#file", dict(name="traits.json", mimeType="application/json", buffer=raw))
    page.wait_for_selector("#portrait")
    assert pixels()["total"] == 0, "reopened portrait looks different"

    hit("#store")
    hit("#commit")
    hit('[data-page="3"]')
    hit(".entryActions button:nth-child(5)")
    hit(page.get_by_text("顔を隠して答える" if lang == "ja" else "Hide face and answer", exact=True))
    for key in ("hair", "glasses", "beard", "mark"):
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), (width, key)
        hit(f'label:has(input[name="rec-{key}"][value="{values[key]}"])')
        hit(".rec-next")
    expect(page.locator(".rec-ledger .rec-match")).to_have_count(4)
    expect(page.locator(".rec-ledger tbody tr").nth(1).locator("td").first).to_contain_text(
        "サングラス" if lang == "ja" else "Sunglasses")
    assert not errors, errors
    page.close()
    print("PASS traits", browser.browser_type.name, width, lang, flush=True)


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
