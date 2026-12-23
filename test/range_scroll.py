"""Exercise real touch gestures in offline Chromium, without modifying the app."""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright


DEFAULT = Path(__file__).resolve().parents[1] / "index.html"

def swipe(page, cdp, slider, vertical):
    rect = slider.bounding_box()
    x = round(rect["x"] + rect["width"] * (0.375 if vertical else 0.5))
    y = round(rect["y"] + rect["height"] / 2)
    assert slider.evaluate("(el,[x,y])=>document.elementFromPoint(x,y)===el", [x,y]), (rect,x,y)
    dx, dy = (0, -148) if vertical else (round(rect["width"] * 0.34), 0)
    scroll = page.evaluate("scrollY")
    for step in range(11):
        point = dict(x=x + round(dx * step/10), y=y + round(dy * step/10))
        cdp.send("Input.dispatchTouchEvent", {
            "type": "touchStart" if not step else "touchMove", "touchPoints": [point]})
        page.wait_for_timeout(35)
    page.wait_for_timeout(150)  # Release without a fling.
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    page.wait_for_timeout(250)
    return page.evaluate("scrollY") - scroll


def check(browser, url, width, height):
    page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=True,
                            has_touch=True, locale="ja-JP", offline=True)
    page.set_default_timeout(20000)
    cdp = page.context.new_cdp_session(page)
    failures = []
    page.on("pageerror", lambda e: failures.append(str(e)))
    page.goto(url)
    slider = page.locator("#val-eyes")

    def state():
        return (int(slider.input_value()), page.locator("#out-eyes").inner_text(),
                page.locator("#undo").is_enabled(), page.locator("#redo").is_enabled())

    def position():
        # Align the control below the sticky preview, even at 320px.
        slider.evaluate("""el=>{
          const r=el.getBoundingClientRect();
          window.scrollBy(0,r.top+r.height/2-(innerHeight-34));
        }""")
        page.wait_for_timeout(180)

    def verify(label, ok, *values):
        print(width, "PASS" if ok else "FAIL", label, *values, flush=True)
        if not ok:
            failures.append(label)

    def vertical(label):
        position()
        before = state()
        delta = swipe(page, cdp, slider, True)
        after = state()
        verify(label, delta > 40 and before == after, "scroll", delta, before, "->", after)

    def history(button):
        # The sticky preview can cover this toolbar unless we scroll to it first.
        action = page.locator(button)
        if action.is_enabled():
            action.evaluate("el=>window.scrollBy(0, el.getBoundingClientRect().bottom-innerHeight+10)")
            action.tap()
            page.wait_for_timeout(220)

    page.locator("#toFeatures").tap()
    page.locator('[data-group="1"]').tap()
    start = state()
    assert start[0] == 0 and start[2:] == (False, False), start
    vertical("vertical without history")
    if state() != start:
        history("#undo")  # Isolate the horizontal test if the original bug is present.
    position()
    delta = swipe(page, cdp, slider, False)
    changed = state()
    verify("horizontal", abs(delta) <= 1 and changed[0] > 0 and changed[1] != start[1]
           and changed[2:] == (True, False), "scroll", delta, changed)
    history("#undo")
    verify("one Undo", state() == (*start[:2], False, True), state())
    vertical("vertical with pending Redo")
    history("#redo")
    verify("Redo preserved", state() == changed, state())
    position()
    slider.tap(position={"x":24,"y":20})
    page.wait_for_timeout(200)
    verify("tap", state()[0] < 0 and state()[2], state())
    history("#undo")
    verify("undo tap", state()[:2] == changed[:2], state())
    page.context.close()
    return failures


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--index", type=Path, default=DEFAULT)
    parser.add_argument("--width", type=int, nargs="+", default=[375,320])
    parser.add_argument("--height", type=int, default=740)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        errors = [error for width in args.width
                  for error in check(browser, args.index.resolve().as_uri(), width, args.height)]
        browser.close()
    if errors:
        raise SystemExit("FAIL: " + ", ".join(errors))
