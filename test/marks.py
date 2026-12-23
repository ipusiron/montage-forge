"""Real pointer strokes on a fictional portrait, with history and interchange."""
import json
import sys
from threading import Thread
sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def exercise(browser, url, mobile):
    size = {"width": 320, "height": 710} if mobile else {"width": 1280, "height": 870}
    p = browser.new_page(viewport=size, has_touch=mobile, reduced_motion="reduce")
    p.set_default_timeout(18000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    p.goto(url + ("?lang=en" if mobile else "?lang=ja"))
    hit = p.tap if mobile else p.click

    def settle():
        p.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))")
        assert not errors, errors
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')

    def point(x, y):
        box = p.locator('#portrait').bounding_box()
        return box['x'] + x * box['width'], box['y'] + y * box['height']

    def drag(points):
        p.mouse.move(*points[0])
        p.mouse.down()
        for end in points[1:]:
            p.mouse.move(*end, steps=2)
        p.mouse.up()
        settle()

    def center():
        ring = p.locator('#markPad span')
        expect(ring).to_be_visible()
        r = ring.bounding_box()
        return (r['x'] + .5*r['width'], r['y'] + .5*r['height'])

    def image():
        return p.locator('#portrait').evaluate("c => c.toDataURL()")

    def count(n):
        expect(p.locator("#spotList option")).to_have_count(n+1)

    width = p.locator('[data-spot-value="size"]')
    angle = p.locator('[data-spot-value="angle"]')
    hit('[data-angle="0"]')
    if not mobile:
        p.locator("#controls").evaluate("el=>el.scrollIntoView()")
    hit('[data-sculpt-mode="marks"]')
    settle()
    count(0)
    if not mobile:
        expect(p.locator(".editor")).to_have_attribute("data-step","2")
        assert p.locator("#sculptPanel").bounding_box()["y"] >= p.locator(".benchRail").evaluate("e=>e.getBoundingClientRect().bottom-1")
    expect(width).to_have_value('2')
    expect(angle).to_be_hidden()
    if mobile:
        assert p.locator('[data-spot-value="strength"]').evaluate(
            "e => e.previousElementSibling.offsetHeight <= e.offsetHeight * .75")
        p.touchscreen.tap(*point(.375,.60))
        settle()
        count(1)
        width.press('Home')
        expect(width).to_have_value('1')
        hit('#moreMarks')
        expect(p.locator('[data-spot-type="7"]')).to_be_visible()
        hit('#moreMarks')
        hit('[data-spot-type="1"]')
        p.touchscreen.tap(*point(.626,.59))
        settle()
        count(2)
        expect(angle).to_be_visible()
        hit('#deleteSpot')
        count(1)
        hit('#finishMarks')
        settle()
        expect(p.locator('#markPad')).to_be_hidden()
    else:
        initial = image()
        p.mouse.click(*point(.04, .04))
        count(0)
        p.mouse.click(*point(.375,.60))
        settle()
        count(1)
        normal = image()
        assert normal != initial
        width.press('Home')
        settle()
        assert image() not in (normal,initial)
        x,y = center()
        p.mouse.move(x,y)
        expect(p.locator('#markPad')).to_have_css('cursor', 'grab')
        drag([(x,y),(x+9,y+13)])
        assert abs(center()[1]-y-13) < 3
        before = image()
        hit('[data-spot-type="1"]')
        drag([point(*pt) for pt in [(.606,.58),(.626,.591),(.628,.627),(.657,.645),(.66,.667)]])
        count(2)
        expect(angle).to_be_hidden()
        expect(p.locator('#spotList option:checked')).to_contain_text('傷（線）')
        drawn = image()
        assert drawn != before
        hit('#undo')
        settle()
        count(1)
        assert image() == before
        hit('#redo')
        settle()
        count(2)
        assert image() == drawn
        p.select_option('#spotList','1')
        x,y = center()
        drag([(x,y),(x-9,y+6)])
        count(2)
        assert abs(center()[0]-x+9) < 3
        assert image() != drawn
        width.press('End')
        expect(width).to_have_value('8')
        hit('[data-spot-color="1"]')
        settle()
        painted = image()
        for trim in ('#trimStart', '#trimEnd'):
            hit(trim)
            settle()
            count(2)
            assert image() != painted
            hit('#undo')
            settle()
            assert image() == painted
        hit('#redrawScar')
        drag([point(.65,.59), point(.60,.637), point(.607,.66)])
        count(2)
        assert image() != painted
        expect(p.locator('#redrawScar')).to_have_attribute('aria-pressed', 'false')
        hit('#undo')
        settle()
        assert image() == painted
        p.mouse.move(*point(.36,.64))
        p.mouse.down()
        p.mouse.move(*point(.40,.668), steps=3)
        p.keyboard.press('Escape')
        p.mouse.up()
        settle()
        count(2)
        assert image() == painted
        hit('[data-angle="90"]')
        settle()
        hit('[data-angle="0"]')
        settle()
        assert image() == painted
        hit('#quickSave')
        with p.expect_download() as download:
            hit('#json')
        record = json.loads(download.value.path().read_bytes())
        mole,scar = record['params']['spots']
        assert (mole['size'],scar['size'],scar['color']) == (1,8,1)
        path = record['spotPaths'][1]
        assert record['spotPaths'][0] is None and 5 <= len(path) <= 80
        assert path[0][0] < path[-1][0] and path[0][1] > path[-1][1]
        hit('#commit')
        saved = p.evaluate("JSON.parse(localStorage.getItem('montage-forge.portraits.v1'))[0]")
        assert saved['spotPaths'] == record['spotPaths']
        p.reload()
        hit('[data-page="3"]')
        hit('.entryActions button')
        hit('[data-angle="0"]')
        hit('[data-sculpt-mode="marks"]')
        settle()
        count(2)
        assert image() == painted
        p.select_option('#spotList','1')
        hit('#deleteSpot')
        count(1)
        hit('#undo')
        settle()
        assert image() == painted
        hit('#finishMarks')
        hit('[data-group="4"]')
        hit('[data-field="mark"][data-opt="1"]')
        settle()
        hit('#freeMarks')
        settle()
        count(3)
        expect(width).to_have_value('2')
        expect(p.locator('[data-field="mark"][data-opt="0"]')).to_have_attribute("aria-pressed","true")
        width.press('Home')
        settle()
        x,y = center()
        drag([(x,y),(x+12,y+18)])
        expect(width).to_have_value('1')
        assert abs(center()[1]-y-18) < 3
        hit('#undo')
        hit('#undo')
        hit('#undo')
        settle()
        count(2)
        expect(p.locator('[data-field="mark"][data-opt="1"]')).to_have_attribute("aria-pressed","true")
    print('PASS marks', browser.browser_type.name, size['width'], flush=True)
    p.close()


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as w:
            for which in sys.argv[1:] or ["chromium","webkit","firefox"]:
                b = getattr(w, which).launch()
                try:
                    exercise(b, (ROOT/"index.html").as_uri(), False)
                    exercise(b, f"http://127.0.0.1:{server.server_port}/index.html", True)
                finally:
                    b.close()
    finally:
        server.shutdown()
        server.server_close()
