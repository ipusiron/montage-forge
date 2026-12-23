"""Follow 01 to 04 from a fresh, offline portrait. Navigation is not an edit."""
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright, expect

URL = (Path(__file__).resolve().parents[1] / "index.html").as_uri()


def walk(browser, width, height, lang):
    touch = width < 800
    page = browser.new_page(viewport=dict(width=width, height=height),
                            locale=lang, has_touch=touch, offline=browser.browser_type.name!="webkit",
                            is_mobile=touch and browser.browser_type.name != "firefox",
                            reduced_motion="reduce")
    page.set_default_timeout(20000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    # Playwright WebKit's offline mode blocks even the local file navigation.
    # Fail on external requests and block them at the network boundary.
    page.route("http*://**/*", lambda route: (errors.append("unexpected network"), route.abort()))
    page.goto(URL + "?lang=" + lang)
    loc = page.locator

    def settle():
        page.evaluate("new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), width

    def activate(selector):
        if touch:
            loc(selector).tap()
        else:
            loc(selector).focus()
            page.keyboard.press("Enter")
        settle()

    def stage(n, target=None):
        expect(loc(".benchJump [aria-current]")).to_have_count(1)
        expect(loc(".editor")).to_have_attribute("data-step", str(n))
        if target:
            expect(loc(target)).to_be_focused()
            assert loc(target).evaluate("""el=>{
              const r=el.getBoundingClientRect();
              return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
            }"""), (width, n, target, loc(target).bounding_box())

    page.wait_for_selector("#toStart")
    settle()
    stage(1)
    expect(loc("#toRecall")).to_contain_text("任意" if lang=="ja" else "Optional")
    activate("#beginFace" if loc("#beginFace").is_visible() else "#toStart")
    stage(1, "#otherFaces")
    activate('[data-preset="2"]')
    stage(1)
    expect(loc("#editThisFace")).to_be_in_viewport(ratio=0.99)
    activate("#editThisFace")
    stage(2, ".featureTabs [aria-pressed=true]")
    if width == 375:
        height=loc(".console").bounding_box()["height"]
        activate("#moreSpace")
        expect(loc("#viewButtons")).to_be_hidden()
        assert loc(".console").bounding_box()["height"] <= height - 80
        stage(2)
        expect(loc(".featureTabs")).to_be_in_viewport()
        assert loc("#moreSpace").evaluate("e=>getComputedStyle(e).color!==getComputedStyle(e).backgroundColor")
        activate("#moreSpace")
        expect(loc("#viewButtons")).to_be_visible()
    activate('[data-group="1"]')
    slider = loc("#val-eyes")
    before = int(slider.input_value())
    delta = 1 if before < 4 else -1
    activate(f'[data-field="eyes"][data-shift="{delta}"]')
    assert int(slider.input_value()) == before + delta
    activate("#undo")
    assert int(slider.input_value()) == before
    expect(loc("#notice")).to_contain_text(str(before))
    activate("#redo")
    assert int(slider.input_value()) == before + delta
    activate("#skipRecall")
    stage(4, "#finishNearSave")
    activate("#toFeatures")
    stage(2, '[data-group="1"]')
    assert int(slider.input_value()) == before + delta
    activate("#compareOptions")
    stage(3, "#editRecall")
    expect(loc("#browse")).to_be_hidden()
    activate("#finishThisFace")
    stage(4, "#finishNearSave")
    assert int(slider.input_value()) == before + delta
    activate("#toRecall")
    activate("#editRecall")
    page.select_option('[data-rate="eyes"]', "2")
    if width == 375:
        activate("#toBoard")
        expect(loc("#proofGrid")).to_have_attribute("data-crop", "eyes")
        activate("#proofGrid button:nth-child(2)")
        activate("#useProof")
    else:
        activate("#vary")
        activate("#alternates button:nth-child(2)")
    expect(loc("#compareModes")).to_be_visible()
    settle()
    stage(3)
    expect(loc("#finishThisFace")).to_contain_text("B")
    expect(loc("#toOutput")).to_contain_text("B")
    if loc(".console").evaluate("el=>getComputedStyle(el).position==='sticky'"):
        stage(3, "#finishThisFace")
        activate("#finishThisFace")
    else:
        expect(loc("#portrait")).to_be_in_viewport()
        activate("#toOutput")
    stage(4, "#finishNearSave")
    activate("#store")
    activate("#close")
    activate("#store")
    if width == 375:
        expect(loc("#draftOrigin")).to_contain_text("02")
        expect(loc("#entryName")).to_have_value("案 01" if lang=="ja" else "Portrait 01")
    activate("#commit")
    expect(loc("#savedAlbum")).to_be_visible()
    activate("#savedAlbum")
    expect(loc(".entry")).to_have_count(1)
    page.reload()
    page.wait_for_selector("#toStart")
    page.evaluate("document.documentElement.style.fontSize='200%'")
    settle()
    assert not errors, errors
    print("PASS route", browser.browser_type.name, width, lang, flush=True)
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        for name in sys.argv[1:] or ["chromium", "webkit", "firefox"]:
            b = getattr(pw, name).launch()
            try:
                for config in [(375, 740, "ja"), (320, 568, "en"), (1366, 850, "en")]:
                    walk(b, *config)
            finally:
                b.close()
