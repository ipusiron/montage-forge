"""Check first-screen access and keyboard/touch jumps without mutating the portrait."""
import re
import sys
from threading import Thread

sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def check(browser, url, w, h, lang, contrast):
    mobile = w < 880
    page = browser.new_page(viewport={"width": w, "height": h}, locale=lang, has_touch=mobile,
                            forced_colors=contrast, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.set_default_timeout(18000)
    page.goto(url + "?lang=" + lang)
    page.wait_for_selector("#toStart")
    loc = page.locator

    def clear(target):
        assert loc(target).evaluate("""el => {
            const r=el.getBoundingClientRect(),y=(r.top+r.bottom)/2;
            return r.width>=43.9 && r.height>=43.9 && r.left>=0 && r.right<=innerWidth+.5 &&
              y>0 && y<innerHeight && el.contains(document.elementFromPoint(r.x+r.width/2,y));
        }"""), (target, w, lang, loc(target).bounding_box())

    def settle():
        page.evaluate("new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), (w, lang)

    settle()
    guide = loc("#styleGuide")
    expect(guide).to_be_visible()
    assert guide.evaluate("g => g.getBoundingClientRect().bottom <= innerHeight")
    copy = guide.inner_text()
    for phrase in (["デフォルメ", "04", "写実調"] if lang == "ja" else ["stylized", "04", "realistic"]):
        assert phrase in copy.lower(), (lang, w, copy)
    start = loc("#portrait").get_attribute("aria-label")
    for target in ["#toStart", "#toFeatures", "#toRecall", "#toOutput"]:
        clear(target)
    if w >= 1366:
        for button in loc(".featureTabs button").all():
            clear('[data-group="' + button.get_attribute("data-group") + '"]')
    for button, target in [("#toFeatures", ".featureTabs [aria-pressed=true]"),
                           ("#toRecall", "#editRecall"), ("#toOutput", "#finishNearSave"),
                           ("#toStart", "#otherFaces")]:
        if mobile:
            loc(button).tap()
        else:
            loc(button).focus()
            page.keyboard.press("Enter")
        settle()
        expect(loc(target)).to_be_focused()
        clear(target)
        if w == 375:
            clear('#toRecall')
            clear('#toOutput')
        expect(loc(button)).to_have_attribute("aria-current", "location")
        assert loc("#portrait").get_attribute("aria-label") == start
        assert loc("#undo").is_disabled()
    if mobile:
        page.set_viewport_size({"width": h, "height": w})
        settle()
        page.set_viewport_size({"width": w, "height": h})
        settle()
        loc("#toFeatures").tap()
        settle()
        clear(".featureTabs [aria-pressed=true]")
    loc("#lang").click()
    settle()
    assert page.locator(".benchJump button").count() == 4
    loc("#quickSave").click()
    expect(loc("#saveLocation")).to_contain_text("this browser" if lang=="ja" else "このブラウザー")
    loc("#commit").click()
    expect(loc("#savedAlbum")).to_be_visible()
    loc("#savedAlbum").click()
    loc(".albumStar").click()
    expect(loc(".albumStar")).to_have_attribute("aria-pressed", "true")
    loc('[data-page="0"]').click()
    settle()
    loc("#quickSave").click()
    expect(loc("#entryFavorite")).to_be_checked()
    loc("#close").click()
    loc("#fiveViews").click()
    if w >= 1024:
        assert loc(".contactStrip canvas").first.bounding_box()["width"] >= 150
    loc("#close").click()
    if w in (375,1366):
        loc("#rate").click()
        page.select_option('[data-rate="eyes"]','2')
        loc(".countHelp summary").click()
        settle()
        expect(loc(".countHelp b")).to_have_text("9 × 9 × 3 × 5 × 9 × 9 − 1 = 98,414")
        assert loc(".countHelp").evaluate("""el => {
            const r=el.getBoundingClientRect();
            return r.bottom <= document.querySelector('.ratingBtns').getBoundingClientRect().top+1
              && r.top >= document.querySelector('.dialogHead').getBoundingClientRect().bottom-1;
        }""")
        loc("#toBoard").click()
        expect(loc("#proofGrid")).to_have_attribute("data-crop","eyes")
        loc("button[data-crop=face]").click()
        expect(loc("#proofGrid")).to_have_attribute("data-crop","face")
        loc("#close").click()
    loc("#help").click()
    expect(loc(".workshopHelp details")).to_have_count(7)
    loc(".workshopHelp summary").first.click()
    settle()
    loc("#close").click()
    assert loc(".benchJump button").count() == 4
    assert not errors, errors
    if w in (1366,375):
        page.goto(url+"?lang="+lang+"&start=1#witnesses")
        page.wait_for_selector(".cf-actions")
        assert loc('[data-page="1"]').is_visible()
        assert not errors, errors
    print("PASS bench", browser.browser_type.name, w, lang, contrast, flush=True)
    page.close()


def tap_face(browser):
    """Selecting a feature must never tap the control revealed by the scroll."""
    page = browser.new_page(viewport={"width": 390, "height": 844}, locale="en",
                            has_touch=True, is_mobile=True, reduced_motion="reduce", offline=True)
    page.set_default_timeout(20000)
    page.goto((ROOT / "index.html").as_uri() + "?lang=en")
    for part, x, y in [("eyes", 192, 331), ("nose", 217, 359), ("mouth", 223, 376)]:
        page.evaluate("scrollTo(0,0)")
        page.reload()
        page.wait_for_selector("#portrait")
        page.evaluate("new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))")
        start = page.locator("#angle").inner_text()
        # Preserve the original tap sites: Profile or Sculpt will move under the
        # finger on scroll. Align the portrait before tapping, past the intro.
        page.evaluate("scrollBy(0,document.querySelector('#portrait').getBoundingClientRect().top-220)")
        expect(page.locator("#portrait")).to_be_visible()
        page.touchscreen.tap(x, y)
        expect(page.locator("#field-" + part)).to_have_class(re.compile(r"\bpicked\b"))
        page.evaluate("new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))")
        assert page.locator("#angle").inner_text() == start, part
        assert page.locator("#sculptHost [aria-pressed=true]").inner_text() == "Rotate", part
    # Also tap the face from the top of the page, with the introduction visible.
    for part, x, y in [("eyes", .488, .47), ("nose", .593, .588), ("mouth", .618, .66)]:
        page.reload()
        page.wait_for_selector("#portrait")
        page.evaluate("scrollTo(0,0)")
        expect(page.locator("#styleGuide")).to_be_in_viewport()
        face = page.locator("#portrait").bounding_box()
        page.touchscreen.tap(face["x"] + x * face["width"], face["y"] + y * face["height"])
        expect(page.locator("#field-" + part)).to_have_class(re.compile(r"\bpicked\b"))
        assert page.locator("#angle").inner_text() == start, part
        assert page.locator("#sculptHost [aria-pressed=true]").inner_text() == "Rotate", part
    page.close()
    print("PASS tap a feature once", flush=True)


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    web = f"http://127.0.0.1:{server.server_port}/index.html"
    try:
        with sync_playwright() as pw:
            for name in sys.argv[1:] or ["chromium", "webkit", "firefox"]:
                browser = getattr(pw, name).launch()
                try:
                    if name == "chromium":
                        tap_face(browser)
                    for w, h, lang in [(320, 568, "ja"), (375, 740, "en"),
                                       (1366, 850, "ja"), (1024, 768, "en")]:
                        mode = "active" if name == "chromium" and w == 1024 else "none"
                        check(browser, (ROOT / "index.html").as_uri() if w in (320, 1366) else web,
                              w, h, lang, mode)
                finally:
                    browser.close()
    finally:
        server.shutdown()
        server.server_close()
