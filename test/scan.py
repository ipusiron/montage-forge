"""Exercise scan fitting with synthetic local data. Run python test/scan.py [chromium|firefox|webkit]."""
import re
import sys
from threading import Thread

sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def check(browser, url, width, lang):
    mobile = width < 500
    page = browser.new_page(viewport={"width": width, "height": 800}, locale=lang,
                            has_touch=mobile, reduced_motion="reduce")
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("websocket", lambda ws: errors.append("unexpected WebSocket"))
    paper = page.locator("#scanCanvas")
    error = page.locator("#scanError")
    state = page.locator("#scanState")

    def settle():
        page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))")
        assert not errors, errors
        assert page.evaluate("""() => [document.documentElement, ...document.querySelectorAll('dialog[open]')]
            .every(el => el.scrollWidth <= el.clientWidth + 1)"""), (width, lang, "overflow")

    def hit(selector):
        button = page.locator(selector)
        button.tap() if mobile else button.click()
        settle()

    def image(selector="#scanCanvas"):
        return page.locator(selector).evaluate("c => c.toDataURL()")

    def view():
        return page.evaluate("""() => Object.fromEntries([...document.querySelectorAll('.scanSlide input')]
            .map(el => [el.id.slice(5), el.valueAsNumber]))""")

    def upload(name, data):
        page.set_input_files("#scanFile", dict(name=name, mimeType="application/octet-stream", buffer=data))
        expect(page.locator("#scanContinue")).to_be_enabled()
        settle()

    def private():
        saved = page.evaluate("JSON.stringify([localStorage,sessionStorage])")
        for token in ("scan-private-238", "unused-238.mtl", "data:image/", "blob:", '"xyz"', '"tri"'):
            assert token not in saved, "scan source leaked into storage"

    page.goto(url + "?lang=" + lang)
    hit('[data-angle="0"]')
    initial = image("#portrait")
    page.on("request", lambda r: errors.append("network request during scan fitting")
            if r.url.startswith(("http:", "https:")) else None)
    hit("#fromScan")
    hit("#scanSample")
    expect(paper).to_be_visible()
    expect(error).to_be_hidden()
    home = view()
    assert home == dict(yaw=0, pitch=0, roll=0, zoom=1, panX=0, panY=0, sideX=0)
    if width >= 720:
        expect(page.locator('#scanContinue')).to_be_in_viewport(ratio=0.99)
    front, side = image(), image("#scanSide")
    assert paper.evaluate("""c => {
        const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        let n=0;
        for(let i=0; i<d.length; i+=4) if(d[i]!==d[0]) n++;
        return n > c.width*c.height*.2 && n < c.width*c.height*.9;
    }"""), "empty or clipped sample"

    paper.press("ArrowRight")
    paper.press("ArrowDown")
    settle()
    assert view()["yaw"] > 0 and view()["pitch"] > 0
    assert image() != front and image("#scanSide") != side
    hit("#scanTurn")
    assert view()["yaw"] < -150
    hit("#scanRoll")
    assert view()["roll"] == 90
    hit("#scanStand")
    assert view()["pitch"] > 90
    hit("#scanMove")
    expect(page.locator("#scanMove")).to_have_attribute("aria-pressed", "true")
    turned = image()
    paper.press("ArrowRight")
    paper.press("ArrowDown")
    settle()
    assert view()["panX"] > 0 and view()["panY"] > 0 and image() != turned
    page.locator("#scan-zoom").press("ArrowRight")
    settle()
    assert view()["zoom"] > 1
    hit("#scanReset")
    assert view() == home and image() == front
    expect(page.locator("#scanMove")).to_have_attribute("aria-pressed", "false")
    if not mobile:
        paper.scroll_into_view_if_needed()
        r = paper.bounding_box()
        x, y = r["x"] + r["width"]*.5, r["y"] + r["height"]*.5
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x+40, y-20, steps=3)
        page.mouse.up()
        settle()
        assert view()["yaw"] > 0 and view()["pitch"] < 0 and image() != front
        hit("#scanReset")
    hit("#scanDots")
    assert image() != front
    hit("#scanDots")
    assert image() == front

    # Rejected input must leave the previous scan intact and permit another selection.
    upload("broken-scan-private-238.obj", b"v 0 0 0\nv 0 1 0\nv 1 0 0\nf 1 2 999\n")
    expect(error).to_be_visible()
    expect(error).to_have_text(re.compile("[ぁ-んァ-ン一-龯]" if lang == "ja" else "[a-zA-Z]"))
    assert image() == front

    # Round-trip the bundled fictional geometry through the actual File input.
    obj = page.evaluate(r"""() => {
        const {xyz,tri}=Forge3D.exampleHead(), rows=['mtllib unused-238.mtl'];
        for(let i=0;i<xyz.length;i+=3)rows.push('v '+xyz[i]+' '+xyz[i+1]+' '+xyz[i+2]);
        for(let i=0;i<tri.length;i+=3)rows.push('f '+(tri[i]+1)+' '+(tri[i+1]+1)+' '+(tri[i+2]+1));
        return rows.join('\n');
    }""")
    upload("scan-private-238.obj", obj.encode("ascii"))
    expect(error).to_be_hidden()
    expect(state).to_contain_text("OBJ")
    assert image() == front
    assert "scan-private-238" not in state.inner_text()
    paper.press("Shift+ArrowRight")
    settle()
    adjusted = view()
    assert adjusted["panX"] > 0 and adjusted["yaw"] == 0
    saved = image()
    assert saved != front
    private()
    # Moving the frontal picture sideways must not also move the profile.
    before_side = image("#scanSide")
    assert page.locator("#scanSide").bounding_box()["width"] >= 105
    slider = page.locator("#scan-sideX")
    slider.evaluate("el => {el.value = '0.32'; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change'))}")
    settle()
    expect(page.locator("#profileStatus")).to_contain_text("端" if lang == "ja" else "edge")
    page.locator("#scan-sideX").press("End")
    settle()
    expect(page.locator("#profileStatus")).to_contain_text("見えません" if lang == "ja" else "out of view")
    slider.evaluate("el => {el.value = '0'; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change'))}")
    settle()
    assert image("#scanSide") == before_side
    expect(page.locator("#profileStatus")).to_have_text("横顔も確認" if lang == "ja" else "Check profile")
    expect(page.locator("#profileShiftHelp")).to_contain_text("横顔だけ" if lang == "ja" else "only the side view")
    page.locator("#scan-sideX").press("ArrowRight")
    settle()
    assert image() == saved and image("#scanSide") != before_side
    page.locator("#scan-sideX").press("ArrowLeft")
    settle()
    assert image("#scanSide") == before_side

    points = page.locator("#photoBoard button[data-landmark]")
    hit("#scanContinue")
    expect(page.locator("#scanCanvas")).to_have_count(0)
    hit("#photoFrontTab")
    expect(page.locator("#photoFrontTab")).to_have_attribute("aria-pressed", "true")
    expect(points).to_have_count(11)
    chin = page.locator('[data-landmark="chin"]').evaluate("b=>parseFloat(b.style.top)")
    assert 83 < chin < 87, ("front chin should not be on the neck", chin)
    front_guides = image("#photoPaper")
    front_note = "画面左" if lang == "ja" else "screen left"
    expect(page.locator("#photoHelp")).to_contain_text(front_note)
    hit("#profileTab")
    expect(page.locator("#profileTab")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#photoHelp")).not_to_contain_text(front_note)
    expect(page.locator("#photoHelp")).to_contain_text("下端" if lang == "ja" else "bottom edge")
    readings = page.locator("#profileReadings")
    expect(readings).to_contain_text("9段階" if lang == "ja" else "nine steps")
    expect(readings).to_contain_text("上唇" if lang == "ja" else "upper lip")
    expect(points).to_have_count(5)
    assert points.evaluate_all("bs => bs.map(b => b.dataset.landmark).sort()") == [
        "bottom", "chin", "eye", "mouth", "nose"]
    assert image("#photoPaper") != front_guides
    assert image("#portrait") == initial, "preview changed the draft"

    # Returning to orientation retains only this session's file and corrected view.
    hit("#scanBack")
    expect(state).to_contain_text("OBJ")
    assert view() == adjusted and image() == saved
    hit("#scanContinue")
    expect(points).to_have_count(11)
    assert image("#photoPaper") == front_guides
    expect(page.locator("#photoApply")).to_be_enabled()
    expect(page.locator("#photoKeep")).to_be_checked()
    expect(page.locator("label:has(#photoKeep)")).to_contain_text("再読み込み" if lang == "ja" else "reload")
    hit("#photoApply")
    expect(page.locator("#dialog")).to_be_hidden()
    hit('[data-angle="0"]')
    fitted = image("#portrait")
    tile = image("#photoCompare canvas")
    expect(page.locator("#photoCompare span")).to_have_text("正面" if lang == "ja" else "Front")
    assert fitted != initial
    hit("#photoCompare")
    expect(page.locator("#overlayFront")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#photoResume")).to_be_in_viewport(ratio=0.99)
    model, source = image("#photoFront"), image("#photoFront + canvas")
    expect(page.locator("#profileAdjust")).to_be_hidden()
    back = page.locator("#overlayUndo")
    forward = page.locator("#overlayRedo")
    expect(back).to_be_hidden()
    expect(forward).to_be_hidden()
    hit("#overlaySide")
    expect(page.locator("#overlaySide")).to_have_attribute("aria-pressed", "true")
    assert image("#photoFront") != model and image("#photoFront + canvas") != source
    page.locator("#photoFade").press("ArrowRight")
    settle()
    assert page.locator("#photoFront + canvas").evaluate("c => c.style.opacity") == "0.51"
    hit("#photoResume")
    hit('[data-angle="90"]')
    assert image("#photoCompare canvas") != tile
    expect(page.locator("#photoCompare span")).to_contain_text("右向き" if lang == "ja" else "Facing right")
    hit("#photoCompare")
    expect(page.locator("#overlaySide")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#photoFade")).to_have_value("51")
    expect(page.locator("#photoPercent")).to_have_text("51%")
    expect(back).to_be_disabled()
    expect(forward).to_be_disabled()
    expect(page.locator("#photoResume")).to_be_in_viewport(ratio=0.99)
    hit("#overlayFront")
    assert image("#photoFront") == model and image("#photoFront + canvas") == source
    hit("#overlaySide")
    profile_image = image("#photoFront")
    old_portrait = image("#portrait")
    def depth(key):
        return int(page.locator("#depth-" + key).text_content().split()[-1])
    previous_nose, previous_chin = depth("nose"), depth("chin")
    assert previous_nose > -4 and previous_chin < 4
    hit('[data-depth="nose"][data-step="-1"]')
    assert (depth("nose"), depth("chin")) == (previous_nose - 1, previous_chin)
    assert image("#photoFront") != profile_image
    after_nose = image("#portrait")
    assert after_nose != old_portrait
    hit('[data-depth="chin"][data-step="1"]')
    assert (depth("nose"), depth("chin")) == (previous_nose - 1, previous_chin + 1)
    after_both = image("#portrait")
    assert after_both != after_nose
    hit("#overlayUndo")
    assert image("#portrait") == after_nose
    hit("#overlayUndo")
    assert image("#portrait") == old_portrait and image("#photoFront") == profile_image
    expect(back).to_be_disabled()
    hit("#overlayRedo")
    assert image("#portrait") == after_nose
    hit("#overlayFront")
    expect(back).to_be_hidden()
    hit("#overlaySide")
    hit("#overlayRedo")
    assert image("#portrait") == after_both
    expect(forward).to_be_disabled()
    hit("#overlayUndo")
    hit('[data-depth="nose"][data-step="1"]')
    assert image("#portrait") == old_portrait
    expect(forward).to_be_disabled()
    assert page.locator("#photoFront + canvas").evaluate("c => c.style.opacity") == "0.51"
    expect(page.locator("#photoResume")).to_be_in_viewport(ratio=0.99)
    hit("#photoResume")
    hit("#photoCompare")
    expect(back).to_be_disabled()
    expect(forward).to_be_disabled()
    expect(page.locator("#photoFade")).to_have_value("51")
    hit("#photoResume")
    hit("#undo")
    assert image("#portrait") == after_nose
    hit("#undo")
    assert image("#portrait") == old_portrait
    expect(page.locator('[data-angle="90"]')).to_have_attribute("aria-pressed", "true")
    hit('[data-angle="0"]')
    assert image("#photoCompare canvas") == tile
    hit("#photoRemove")
    expect(page.locator("#photoRef")).to_have_count(0)
    assert image("#portrait") == fitted
    private()
    hit("#undo")
    assert image("#portrait") == initial

    page.close()
    print("PASS scan", browser.browser_type.name, width, lang, flush=True)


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
