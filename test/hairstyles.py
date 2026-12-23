"""Check hairstyle selection, profile rendering and saved studio portraits."""
import json
import sys
from threading import Thread

sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


STYLES = {
    "ja": ["短髪", "なし", "前髪あり", "長めの直毛", "坊主", "オールバック", "センター分け",
           "ボブ", "長めのウェーブ", "カーリー", "ポニーテール", "お団子"],
    "en": ["Short", "None", "Bangs", "Long straight", "Buzz cut", "Swept back", "Center part",
           "Bob", "Long waves", "Curls", "Ponytail", "Bun"],
}
OPTION = '#field-hair [data-field="hair"]'


def check(browser, url, width, lang):
    touch = width < 500
    page = browser.new_page(viewport={"width": width, "height": 800}, locale=lang,
                            has_touch=touch, reduced_motion="reduce")
    page.set_default_timeout(18000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    portrait = page.locator("#portrait")

    def hit(selector):
        button = page.locator(selector)
        button.tap() if touch else button.click()
        page.evaluate("() => new Promise(resolve => requestAnimationFrame(resolve))")
        assert not errors, errors
        assert page.evaluate("""() => [document.documentElement, ...document.querySelectorAll('dialog[open]')]
            .every(el => el.scrollWidth <= el.clientWidth + 1)"""), (width, selector)

    def labels(language):
        expect(page.locator(OPTION)).to_have_text(STYLES[language])
        assert page.locator(OPTION).evaluate_all("""buttons => buttons.every(b =>
            b.offsetWidth >= 44 && b.offsetHeight >= 44 && b.scrollWidth <= b.clientWidth + 1)
        """), (width, language, "small or overflowing hairstyle buttons")

    def selected(index, language=lang):
        expect(page.locator(OPTION + '[aria-pressed="true"]')).to_have_attribute("data-opt", str(index))
        label = ("髪型 " if language == "ja" else "Hairstyle ") + STYLES[language][index]
        assert label in portrait.get_attribute("aria-label"), label
        grey = page.locator("#field-hairGrey button").first
        expect(grey).to_be_disabled() if index == 1 else expect(grey).to_be_enabled()

    def image():
        return portrait.evaluate("c => c.toDataURL()")

    page.goto(url + "?lang=" + lang)
    # Keep the face fixed. A profile exposes both the ponytail and the bun.
    hit('[data-angle="90"]')
    hit('[data-group="3"]')
    labels(lang)
    profiles = {}
    for i in range(12):
        hit(OPTION + f'[data-opt="{i}"]')
        selected(i)
        # Compare the upper part of the actual studio canvas against every earlier
        # choice. A few isolated antialiasing differences do not count as a style.
        duplicate = portrait.evaluate("""c => {
            const pixels = c.getContext('2d').getImageData(0, 0, c.width, c.height * .7 | 0).data;
            const previous = c.testProfiles ||= [];
            const match = previous.findIndex(old => {
                let changed = 0;
                for (let k = 0; k < pixels.length; k += 4) {
                    const delta = Math.abs(pixels[k] - old[k]) + Math.abs(pixels[k+1] - old[k+1])
                                + Math.abs(pixels[k+2] - old[k+2]);
                    if (delta > 24 && ++changed >= 64) return false;
                }
                return true;
            });
            previous.push(pixels);
            return match;
        }""")
        assert duplicate == -1, (width, lang, "indistinguishable profiles", duplicate, i)
        if i in (10, 11):
            profiles[i] = image()

    hit("#undo")
    selected(10)
    assert image() == profiles[10]
    hit("#redo")
    selected(11)
    assert image() == profiles[11]
    hit("#quickSave")
    with page.expect_download() as export:
        hit("#json")
    raw = export.value.path().read_bytes()
    assert json.loads(raw)["hairStyles"]["params"] == 11
    hit("#commit")

    page.reload()
    hit('[data-page="3"]')
    hit(".entryActions button:first-child")
    hit('[data-angle="90"]')
    hit('[data-group="3"]')
    selected(11)
    assert image() == profiles[11], "album changed the saved profile"

    hit(OPTION + '[data-opt="4"]')
    selected(4)
    hit('[data-page="3"]')
    page.set_input_files("#file", dict(name="hair.json", mimeType="application/json", buffer=raw))
    hit('[data-angle="90"]')
    hit('[data-group="3"]')
    selected(11)
    assert image() == profiles[11], "JSON changed the saved profile"
    other = "en" if lang == "ja" else "ja"
    hit("#lang")
    labels(other)
    selected(11, other)
    assert image() == profiles[11], "language switch changed the profile"

    # A streak should follow the strands of close-cropped and parted styles.
    hit('[data-angle="0"]')
    for i in (4, 6, 8):
        hit(OPTION + f'[data-opt="{i}"]')
        hit('[data-field="hairGrey"][data-opt="1"]')
        plain = image()
        hit('[data-field="hairGrey"][data-opt="8"]')
        assert image() != plain, ("no front streak", i)
    hit(".swatches summary")
    page.wait_for_function("""() => {
        const samples = [...document.querySelectorAll('.swatches canvas')].slice(0,12);
        return samples.length === 12 && samples.every(c =>
          c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data[3] > 0);
    }""", timeout=30000)
    hit(".swatches button:nth-child(11)")
    selected(10, other)
    assert not errors, errors
    page.close()
    print("PASS hairstyles", browser.browser_type.name, width, lang, flush=True)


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
