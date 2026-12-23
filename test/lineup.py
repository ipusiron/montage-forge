"""Witness deductions and reversible filters. Run python test/lineup.py [chromium|firefox|webkit]."""
import re
import sys
from threading import Thread

sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def check(browser, url, small):
    lang, width, height = ("ja", 320, 568) if small else ("en", 1280, 820)
    page = browser.new_page(viewport={"width": width, "height": height}, locale=lang,
                            has_touch=small, reduced_motion="reduce",
                            is_mobile=small and browser.browser_type.name != "firefox")
    page.set_default_timeout(30000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text[:200]) if msg.type == "error" else None)
    page.on("request", lambda req: errors.append(req.url)
            if req.url.startswith(("http:", "https:")) and not req.url.startswith(url.rsplit("/", 1)[0] + "/")
            else None)
    page.goto(url + "?lang=" + lang)
    loc = page.locator
    expect(loc("html")).to_have_attribute("lang", lang)
    expect(loc("#portrait")).to_be_visible()

    def hit(selector, key="Enter"):
        button = loc(selector)
        expect(button).to_be_visible()
        expect(button).to_be_enabled()
        if small:
            button.tap()
        else:
            button.press(key)

    def fit():
        wide = page.evaluate("""() => [document.documentElement,
            ...document.querySelectorAll('dialog[open], .ln-board, .ln-contact, .ln-pair, .ln-challenge')]
            .filter(e => e.clientWidth && e.scrollWidth > e.clientWidth+1)
            .map(e => [e.id || e.className || e.tagName, e.scrollWidth, e.clientWidth])""")
        assert not wide, (width, wide)
        assert not errors, errors

    def matches(total, count):
        # Even when the last two portraits replace the grid, keep the original numbers.
        expect(loc(".ln-board")).to_be_visible()
        tiles = loc(".ln-board .ln-tile")
        expect(tiles).to_have_count(total)
        expect(loc('.ln-board .ln-tile[data-match="yes"]')).to_have_count(count)
        rows = tiles.evaluate_all(r"""tiles => tiles.map(tile => [
            tile.querySelector('span').textContent.match(/(\d+)$/)?.[1], tile.dataset.match
        ])""")
        assert [no for no, _ in rows] == [f"{i:02d}" for i in range(1, total + 1)], rows
        score = loc(".ln-score strong").last
        expect(score).to_be_visible()
        expect(score).to_contain_text(re.compile(rf"(?:^|\D){count}(?!\d)"))
        fit()
        return {no for no, match in rows if match == "yes"}

    hit('[data-page="1"]')
    hit('[data-case="tab2"]')
    matches(16, 16)
    page.wait_for_selector('.ln-contact[aria-busy="false"]')
    def columns():
        return loc(".ln-contact").evaluate("el=>getComputedStyle(el).gridTemplateColumns.split(' ').length")
    assert columns() == 4
    expect(loc(".ln-practice")).to_contain_text("練習用" if small else "practice")
    hair = '[data-clue="hair"]'
    glasses = '[data-clue="glasses"]'
    nose = '[data-clue="nose"]'
    hit(hair, "Space")
    expect(loc(".ln-practice")).to_contain_text("半分" if small else "halves")
    eight = matches(16, 8)
    hit('.ln-tile[data-match="no"]:nth-child(5)')
    expect(loc(".ln-info")).to_contain_text("合いません" if small else "Does not fit")
    hit(glasses, "Space")
    four = matches(16, 4)
    assert four < eight
    if not small:
        loc(".cf-sheet").evaluate("e=>e.scrollIntoView({block:'start'})")
        angle = loc('[data-ln-angle="90"]')
        y = angle.bounding_box()['y']
        hit('.ln-switch')
        expect(loc('.ln-contact .ln-tile:visible')).to_have_count(4)
        assert columns() == 2
        assert abs(angle.bounding_box()['y']-y)<2, (y,angle.bounding_box())
        hit('[data-ln-angle="90"]')
        hit('.ln-switch')
        expect(loc('.ln-contact .ln-tile:visible')).to_have_count(16)
        assert columns() == 4
    hit(nose, "Space")
    pair = matches(16, 2)
    assert pair == {"09", "11"} and pair < four
    expect(loc(".ln-contact")).to_be_hidden()
    expect(loc(".ln-pair")).to_be_visible()
    expect(loc(".ln-pair figcaption")).to_contain_text(["09", "11"])
    hit('[data-ln-angle="0"]')
    expect(loc(".ln-pair + label input")).to_have_value("0")
    hit('[data-ln-angle="90"]')
    expect(loc(".ln-pair + label input")).to_have_value("90")
    hit(nose, "Space")
    assert matches(16, 4) == four
    expect(loc(".ln-contact")).to_be_visible()
    hit(nose, "Space")
    assert matches(16, 2) == pair
    expect(loc(".ln-challenge")).to_be_visible()
    assert ("あご" if small else "chin") not in loc(".ln-pair").inner_text().lower()
    hit('[data-answer="first"]')
    expect(loc(".ln-hint")).to_contain_text("もう一方" if small else "other")
    assert loc(".ln-hint").evaluate("e=>e.getBoundingClientRect().bottom<=innerHeight+1")
    hit('[data-answer="both"]')
    expect(loc(".ln-challenge h3")).to_be_focused()
    expect(loc(".ln-challenge")).to_contain_text("自分なら" if small else "your own words")
    hit('[data-ask="glasses"]')
    expect(loc(".ln-hint")).to_contain_text("両方とも丸い" if small else "Both frames are round")
    assert matches(16, 2) == pair
    hit('[data-ask="chin"]')
    expect(loc(".ln-challenge h3")).to_contain_text("あご" if small else "Chin")
    expect(loc(".ln-challenge")).to_contain_text("あごの話は出ていません" if small else "Neither witness")
    assert matches(16, 2) == pair
    expect(loc('[data-case="tab2"] span')).to_have_text("03")
    assert ("あご" if small else "chin") not in loc(".ln-pair").inner_text().lower()
    assert ("1案" if small else "one sketch") not in loc(".ln-guide").inner_text().lower()
    hit('[data-assume="4"]', "Space")
    expect(loc('[data-case="tab2"] span')).to_have_text("✓")
    assert loc(".ln-guide").evaluate("e=>e.getBoundingClientRect().bottom<=innerHeight+1")
    assert matches(16, 1) == {"11"}
    expect(loc(".ln-pair figcaption").last).to_contain_text("仮置き" if small else "Guess")
    assert not any(symbol in loc(".ln-pair").inner_text() for symbol in "✓×")
    expect(loc(".ln-score strong").first).to_contain_text("2案" if small else "2 sketches")
    expect(loc(".ln-guide")).to_contain_text("あなたが" if small else "Your guess")
    tally = loc(".ln-tally")
    assert "2" in tally.inner_text() and "1" in tally.inner_text()
    expect(tally).to_be_in_viewport()
    expect(loc('#lnTake')).to_contain_text('11')
    hit('#lnTake')
    expect(loc('#source')).to_contain_text('仮置き' if small else 'filled in')
    expect(loc('#val-chin')).to_have_value('4')
    hit('#resumeCase')
    expect(loc('[data-case="tab1"]')).to_be_visible()
    hit('[data-case="tab2"]')
    assert matches(16, 1) == {"11"}
    hit('[data-assume="-4"]', "Space")
    assert matches(16, 1) == {"09"}
    expect(loc('#lnTake')).to_contain_text('09')
    expect(loc('.ln-live')).to_contain_text("案11 → 案09" if small else "No. 11 → No. 09")
    hit('[data-assume="4"]', "Space")
    hit('[data-assume="4"]', "Space")
    assert matches(16, 2) == pair
    hit('#lang')
    expect(loc('.ln-score strong')).to_contain_text(['2'])
    hit('#lang')
    expect(loc('#lnTake')).to_have_count(0)
    hit('#lnMine')
    expect(loc('#toBoard')).to_be_visible()
    hit('#close')
    hit('[data-page="1"]')
    assert matches(16, 2) == pair
    hit('[data-case="reset"]')
    matches(16, 16)
    expect(loc(".ln-contact")).to_be_visible()

    # Return to the initial free portrait. A case locks the three witness traits.
    hit('[data-page="0"]')
    expect(loc('#source')).to_contain_text('仮置き' if small else 'filled in')
    hit('#undo')
    expect(loc('#source')).to_be_hidden()
    # A second draw and a non-default selection make accidental reinitialization visible.
    hit("#rate")
    page.select_option('[data-rate="glasses"]', "3")
    hit("#toBoard")
    page.wait_for_selector('#proofGrid[aria-busy="false"]')
    hit("#drawAgain")
    page.wait_for_selector('#proofGrid[aria-busy="false"]')
    hit("#proofGrid button:nth-child(4)")
    hit("#keepProof")
    if small:
        hit("#toSheet")

    def sheet():
        expect(loc("#proofBoard")).to_be_visible()
        page.wait_for_selector('#proofGrid[aria-busy="false"]')
        expect(loc("#proofGrid button")).to_have_count(6)
        expect(loc("#proofGrid button:nth-child(4)")).to_have_attribute("aria-pressed", "true")
        expect(loc('#proofGrid button[aria-pressed="true"]')).to_have_count(1)
        expect(loc("#keptGrid button")).to_have_count(1)
        keys = loc("#proofGrid button").evaluate_all("buttons => buttons.map(b => b.dataset.key)")
        assert len(set(keys)) == 6
        assert loc("#keptGrid button").get_attribute("data-key") == keys[3]
        fit()
        return keys, loc("#batchLabel").text_content(), loc("#chosenNo").text_content()

    before = sheet()
    keys = before[0]
    original = page.evaluate("String(ForgeModel.presets[0].glasses)")
    assert set(keys) == {str(i) for i in range(7)} - {original}, keys
    hit("#lineupOpen")
    matches(6, 6)
    expect(loc("#lnUndo")).to_be_disabled()
    expect(loc("#lnApply")).to_be_disabled()
    page.select_option("#lnField", "glasses")
    choices = loc("[data-value]").evaluate_all("buttons => buttons.map(b => b.dataset.value)")
    values = [v for v in choices if v in keys]
    assert sorted(values) == sorted(keys), (choices, keys)
    for value in values[:2]:
        hit(f'[data-value="{value}"]', "Space")
    hit("#lnApply")
    kept = matches(6, 2)
    assert kept == {f"{keys.index(v) + 1:02d}" for v in values[:2]}, (keys, values, kept)

    # New testimony contradicts both remaining choices. Undo must restore the very same two.
    expect(loc(".ln-guide p").first).to_contain_text("最大1案" if small else "at most 1 sketch")
    if small:
        hit(".ln-jump")
    hit(".ln-compare")
    expect(loc(".ln-pair")).to_be_visible()
    hit('[data-ln-angle="90"]')
    expect(loc(".ln-pair + label input")).to_have_value("90")
    hit(".ln-compare")
    if small:
        hit(".ln-top")
    hit("#lnSuggest")
    expect(loc("#lnField")).to_be_focused()
    expect(loc("#lnField")).to_have_value("glasses")
    expect(loc('[data-value][aria-pressed="true"]')).to_have_count(0)
    hit(f'[data-value="{values[2]}"]', "Space")
    hit("#lnApply")
    matches(6, 0)
    expect(loc(".ln-guide")).to_contain_text("合う案はありません" if small else "No sketch")
    expect(loc(".ln-tags small")).to_contain_text(["＋1", "＋2"] if small else ["+1", "+2"])
    hit("#lnUndo")
    assert matches(6, 2) == kept
    expect(loc(".ln-tags small")).to_contain_text("＋4" if small else "+4")
    hit("#lnGuess", "Space")
    expect(loc("#lnGuess")).to_be_checked()
    hit(f'[data-value="{values[0]}"]')
    hit("#lnApply")
    matches(6, 1)
    expect(loc(".ln-score strong").first).to_contain_text("2")
    hit('[data-remove="1"]')
    assert matches(6, 2) == kept
    hit("#lnReturn")
    assert sheet() == before
    expect(loc(".ln-board")).to_be_hidden()
    expect(loc("#lineupOpen")).to_be_focused()

    # The starred subset has its own order but must keep the sheet's original numbers.
    expect(loc("#lineupStars")).to_be_hidden()
    hit("#proofGrid button:nth-child(2)")
    hit("#keepProof")
    if small:
        hit("#toSheet")
    hit("#lineupStars")
    expect(loc(".ln-tile span")).to_have_count(2)
    expect(loc(".ln-tile span")).to_contain_text(["04", "02"])
    fit()
    if small:
        hit("#close")
    else:
        page.keyboard.press("Escape")
    expect(loc("#lineupStars")).to_be_focused()
    expect(loc("#keptGrid button")).to_have_count(2)
    hit("#lineupStars")
    hit(".ln-tile:first-child")
    hit("#lnInspect")
    expect(loc("#chosenNo")).to_contain_text("04")
    expect(loc("#keepProof")).to_have_attribute("aria-pressed", "true")
    fit()
    page.close()
    print("PASS lineup", browser.browser_type.name, width, lang, flush=True)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                for engine in sys.argv[1:] or ["chromium", "firefox", "webkit"]:
                    browser = getattr(pw, engine).launch()
                    try:
                        check(browser, (ROOT / "index.html").as_uri(), True)
                        check(browser, f"http://127.0.0.1:{server.server_port}/index.html", False)
                    finally:
                        browser.close()
        finally:
            server.shutdown()
