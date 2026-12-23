"""Recognize the current A/B pair on a phone and a desktop. No saved attempts."""
import sys
from threading import Thread

sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def check(browser, origin, small):
    lang, width, height = ("ja", 320, 568) if small else ("en", 1280, 820)
    page = browser.new_page(viewport={"width": width, "height": height}, locale=lang,
                            has_touch=small, reduced_motion="reduce",
                            is_mobile=small and browser.browser_type.name != "firefox")
    page.set_default_timeout(20000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text[:150]) if msg.type == "error" else None)
    hit = page.tap if small else page.click
    page.goto(origin + "?lang=" + lang)
    page.wait_for_selector("#portrait")

    def fit():
        assert not errors, errors
        assert page.evaluate("""[document.documentElement,...document.querySelectorAll('dialog[open],.spot')]
            .every(el => el.scrollWidth<=el.clientWidth+1)""")
        assert page.evaluate("""[...document.querySelectorAll('dialog[open] :is(button,select)')]
            .every(el => el.offsetWidth>=44 && el.offsetHeight>=44)""")

    def storage():
        return page.evaluate("JSON.stringify(localStorage)")

    def remember(part, timed=False):
        page.select_option("#spotView", part)
        hit("#spotTimed" if timed else "#spotFree")
        fit()
        assert page.locator(".spotSample").count(), page.inner_text(".spot")
        page.eval_on_selector(".spotSample canvas", """c=>{
            window.sample=c.toDataURL();
            if(!c.parentElement.getAttribute('aria-label'))throw Error('Empty portrait description');
        }""")

    def choose(timed=False):
        if not timed:
            page.locator("#spotNext").press("Enter")
        page.wait_for_selector("#spotUnsure")
        expect(page.locator("#spotStep")).to_be_focused()
        expect(page.locator(".spotSample")).to_have_count(0)
        fit()
        matches = page.eval_on_selector_all(".spotPair canvas",
            "cs=>cs.map(c=>c.toDataURL()===window.sample)")
        assert len(matches)==2 and sum(matches)==1, matches
        return matches.index(True)

    # The temple color is hidden when neither portrait wears glasses.
    hit("#toFeatures")
    hit('[data-group="4"]')
    hit('[data-field="glasses"][data-opt="0"]')
    hit("#compare")
    hit('[data-field="glasses"][data-opt="1"]')
    hit('[data-temple-color="3"]')
    hit('[data-field="glasses"][data-opt="0"]')
    hit("#listDiff")
    hit("#spotStart")
    hit("#spotFree")
    expect(page.locator("#spotStep")).to_contain_text("差が小さすぎます" if small else "Too little")
    expect(page.locator("#spotView option")).to_have_count(3)
    fit()
    hit("#spotBack")
    expect(page.locator("#spotStart")).to_be_focused()
    hit("#close")

    # Re-pin, so initially only a tooth differs. The close-up opens by default.
    hit("#compare")
    hit("#compare")
    hit('[data-group="7"]')
    hit('[data-tooth="10"]')
    hit('[data-condition="4"]')
    hit("#listDiff")
    hit("#spotStart")
    expect(page.locator("#spotView")).to_have_value("teeth")
    fit()
    hit("#close")
    hit('[data-group="0"]')
    page.locator("#val-ear").press("End")
    hit('[data-group="1"]')
    page.locator("#val-apertureLeft").press("Home")
    hit("#listDiff")
    def current_rows():
        return page.locator(".differences tbody").evaluate(
            "table=>Array.from(table.rows, row=>Array.from(row.cells,cell=>cell.textContent))"
        )

    def assert_order():
        sides = page.locator(".spotPair figcaption").evaluate_all("nodes=>nodes.map(c=>c.textContent[0])")
        assert sorted(sides)==["A","B"]
        assert page.locator(".differences thead th").all_text_contents()[1:]==sides
        expected = [[r[0], *[r[1 if side=="A" else 2] for side in sides]] for r in original_rows]
        assert current_rows()==expected

    original_rows=current_rows()
    before = page.locator(".differences tbody").inner_text()
    saved = storage()
    hit("#spotStart")
    expect(page.locator("#spotView option")).to_have_count(6)
    fit()
    remember("teeth")
    answer = choose()
    hit(f'[data-spot-pick="{answer}"]')
    expect(page.locator("#spotStep")).to_contain_text("正解" if small else "Correct!")
    assert page.eval_on_selector(".spotMatch canvas", "c=>c.toDataURL()===window.sample")
    assert_order()
    fit()
    hit("#spotAgain")
    page.eval_on_selector(".spotSample canvas","c=>window.sample=c.toDataURL()")
    answer = choose()
    page.locator(f'[data-spot-pick="{1-answer}"]').press("Space")
    expect(page.locator("#spotStep")).to_contain_text("もう一方" if small else "other one")
    assert page.eval_on_selector(".spotMatch canvas", "c=>c.toDataURL()===window.sample")
    assert_order()
    hit("#spotOptions")
    expect(page.locator("#spotView")).to_have_value("teeth")
    for part in (["eyes", "ear"] if small else ["face","right","left"]):
        remember(part)
        choose()
        hit("#spotUnsure")
        assert_order()
        expect(page.locator("#spotStep")).to_contain_text("見分けられない" if small else "Unsure")
        fit()
        hit("#spotOptions")
    if small:
        page.emulate_media(forced_colors="active")
        remember("eyes", True)
        choose(True)
        hit("#spotUnsure")
        fit()
        hit("#spotOptions")
        page.emulate_media(forced_colors="none")

    # Track the running timer to verify both exits release it.
    page.evaluate("""()=>{
        const schedule=window.setInterval, cancel=window.clearInterval;
        window.clocks=new Set();
        window.setInterval=(...args)=>{const id=schedule(...args);clocks.add(id);return id};
        window.clearInterval=id=>{clocks.delete(id);cancel(id)};
    }""")
    for exit_button in ("#spotBack", "Escape"):
        remember("eyes", True)
        assert page.evaluate("clocks.size===1")
        if exit_button=="Escape":
            page.keyboard.press("Escape")
            expect(page.locator("dialog")).not_to_be_visible()
        else:
            hit(exit_button)
            assert page.locator(".differences tbody").inner_text()==before
            hit("#spotStart")
        # WebKit compiles wait_for_function strings with eval, which the page blocks.
        # Wait until the dialog close event has run without weakening its policy.
        assert page.evaluate("""async () => {
            for(let n=0;n<60 && clocks.size;n++)
                await new Promise(resolve=>requestAnimationFrame(resolve));
            return clocks.size===0;
        }""")
    fit()
    assert storage()==saved
    expect(page.locator("#compare")).to_have_attribute("aria-pressed","true")
    print("PASS spot", browser.browser_type.name, width, lang, flush=True)
    page.close()


if __name__=="__main__":
    server = ThreadingHTTPServer(("127.0.0.1",0), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            for name in sys.argv[1:] or ["chromium","webkit","firefox"]:
                browser = getattr(pw,name).launch()
                try:
                    check(browser,(ROOT/"index.html").as_uri(),True)
                    check(browser,f"http://127.0.0.1:{server.server_port}/index.html",False)
                finally:
                    browser.close()
    finally:
        server.shutdown()
