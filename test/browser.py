"""Offline UI regression checks. Run python test/browser.py [chromium|webkit|firefox]."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import sys
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, *args):
        pass


def run(browser, origin, language, width):
    errors = []
    touch = width < 500
    page = browser.new_page(locale=language, viewport={"width": width, "height": 720},
                            has_touch=touch, reduced_motion="reduce")
    page.set_default_timeout(7500)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith(("http:", "https:"))
            and not r.url.startswith(origin.split("/index")[0] + "/") else None)

    def hit(x):
        btn = page.locator(x) if isinstance(x, str) else x
        btn.tap() if touch else btn.click()

    def seq(*steps):
        for key in steps:
            hit(f'[data-case="{key}"]')

    def check():
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), (width, language)
        assert not errors, errors

    def put(name):
        hit("#store")
        page.fill("#entryName", name)
        hit("#commit")
        check()

    page.goto(origin + "?lang=" + language)
    page.wait_for_selector("#portrait")
    check()
    # Filters preview new candidates only. Applying one replaces the draft in one undo step.
    def selected_tone():
        return page.locator('button[data-field="tone"][aria-pressed="true"]').get_attribute('data-opt')
    def choose(field, value):
        page.select_option("#filter-" + field, str(value))
    choose('gender', 1)
    choose('collection', 1)
    choose('tone', 6)
    assert selected_tone() == '0'
    assert page.is_disabled('#undo')
    hit('#otherFaces')
    expect(page.locator("#startPage")).to_have_text("5–8 / 8")
    hit('[data-preset="0"]')
    assert selected_tone() == '6'
    expect(page.locator('[data-preset="0"]')).to_have_attribute('aria-pressed','true')
    hit('#undo')
    assert selected_tone() == '0'
    hit('#lang')
    assert [page.input_value('#filter-'+k) for k in ('gender','collection','tone')]==['1','1','6']
    hit('#lang')
    hit('#mix')
    assert selected_tone() == '6'
    hit('[data-page="2"]')
    assert ('東アジア系' if language=='ja' else 'East Asian') in page.inner_text('.rec-intro')
    hit('[data-page="0"]')
    hit('#undo')
    assert selected_tone()=='0'
    for k,v in [('gender',0),('collection',0),('tone',-1)]: choose(k,v)
    check()
    page.focus("#glass")
    page.keyboard.press("ArrowRight")
    expect(page.locator("#angle")).to_contain_text("28°")
    page.keyboard.press("Home")
    hit("#compare")
    hit('[data-preset="1"]')
    hit("#listDiff")
    assert page.locator(".differences tbody tr").count() > 3
    hit("#pairImage")
    page.wait_for_selector(".proof")
    with page.expect_download() as sheet:
        hit("#saveImage")
    assert sheet.value.suggested_filename=="montage-forge-comparison.png"
    assert int.from_bytes(sheet.value.path().read_bytes()[16:20],"big")==1660
    hit("#close")
    hit("#undo")
    hit("#redo")
    hit("#compare")
    hit('[data-group="3"]')
    hit('[data-field="hairColor"][data-opt="3"]')
    hit('[data-angle="90"]')
    expect(page.locator("#angle")).to_contain_text("90°")
    bounds=page.locator("#portrait").bounding_box()
    x,y=bounds["x"]+bounds["width"]*.30,bounds["y"]+bounds["height"]*.25
    page.touchscreen.tap(x,y) if touch else page.mouse.click(x,y)
    assert page.locator("#field-hair.picked").count()==1
    hit("#light")
    hit("#zoom")
    hit("#recenter")
    hit("#guide")
    expect(page.locator('[data-case="more"]')).to_be_in_viewport()
    seq("side", "more")
    seq("check")
    assert page.inner_text(".cf-hint")
    hit('[data-print="A"]')
    expect(page.locator('[data-case="A"]')).to_have_attribute('aria-pressed','true')
    seq("check","A")
    hit(".cf-assist")
    page.locator(".cf-rotate").evaluate("el=>{el.value=-90;el.dispatchEvent(new Event('input'))}")
    assert ("前端" if language=="ja" else "front of the rim") in page.inner_text(".cf-caption")
    assert page.evaluate("""() => {
        const c=document.createElement('canvas');c.width=c.height=320;
        const gaps=[90,-90].map(yaw=>[0,4].map(nose=>{
          const {edge,rimX,points}=Forge3D.draw(c,{glasses:1,nose},{yaw});
          return Math.sign(yaw)*(edge[Math.round(points.nose[1])]-rimX);
        }));
        return gaps.every(([a,b])=>a>0&&a<7&&b>15)&&gaps[0].every((v,i)=>Math.abs(v-gaps[1][i])<=1.1);
    }""")
    hit('[data-print="B"]')
    seq("check")
    assert page.inner_text(".cf-hint")
    # Firefox can finish the focus scroll from the hint after the click has returned.
    def settle():
        page.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))")
    settle()
    # Tools have moved below the quiz on narrow screens. Keep C and Check in view
    # so Playwright doesn't scroll to reach an offscreen button during the stability check.
    c_button=page.locator('[data-case="C"]')
    check_button=page.locator('[data-case="check"]')
    c_button.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
    settle()
    expect(c_button).to_be_in_viewport(ratio=1)
    expect(check_button).to_be_in_viewport(ratio=1)
    y=check_button.bounding_box()["y"]
    cy=c_button.bounding_box()["y"]
    seq("C")
    settle()
    assert abs(c_button.bounding_box()["y"]-cy)<4, (cy,c_button.bounding_box())
    assert abs(check_button.bounding_box()["y"]-y)<4, (y,check_button.bounding_box())
    seq("check", "overlay", "create")
    assert page.locator('[data-case="studio"]').is_disabled()
    page.locator(".cf-chin input").press("ArrowRight")
    expect(page.locator(".cf-handoff")).to_be_visible()
    seq("other")
    # Three independent accounts, with different admissible statements and ticket counts.
    for i, right in enumerate(["unknown", "no", "yes"]):
        if i == 2:
            seq("skipSeat","back")
            expect(page.locator('[data-case="skipSeat"]')).to_be_visible()
            seq("skipSeat")
        else:
            seq("seat1", "model", "front")
            assert ("画面左" if language=="ja" else "on your left") in page.inner_text(".cf-badge")
            seq("seat1", "seat2")
        expect(page.locator(".cf-disclaimer")).to_be_visible()
        for wrong in ("yes", "no", "unknown"):
            if wrong!=right:
                seq(wrong)
                assert page.inner_text(".cf-hint")
                expect(page.locator('[data-case="unknown"]')).to_be_visible()
        seq(right, "hair")
        assert page.inner_text(".cf-hint")
        seq("inside")
        assert page.locator(".cf-plan g[transform] > text:last-child").count()>=2
        good, bad=("differs","matches") if i==2 else ("matches","differs")
        seq(bad)
        assert page.inner_text(".cf-hint")
        expect(page.locator(".cf-summary")).to_have_count(0)
        seq(good)
        expect(page.locator(".cf-summary")).to_be_visible()
        check()
        if i<2:
            seq("again")
    assert ("食い違います" if language=="ja" else "visitor said one") in page.inner_text("#page")
    seq("sendD")
    expect(page.locator("#source")).to_contain_text("小さな金色の輪" if language=="ja" else "Small gold hoop")
    hit('[data-page="1"]')
    seq("reset","seat1","model","seat1","seat2")
    assert ("金色" if language=="ja" else "gold") in page.inner_text(".cf-note")
    seq("tab0", "studio")
    expect(page.locator("#angle")).to_contain_text("-90°")
    hit('[data-group="4"]')
    hit('[data-field="glasses"][data-opt="0"]')
    assert ("比べられません" if language == "ja" else "cannot check") in page.inner_text("#source")
    expect(page.locator("#accountEdits")).to_be_visible()
    expect(page.locator("#accountEdits")).to_contain_text("眼鏡" if language == "ja" else "Glasses")
    hit('#source summary')
    expect(page.locator('#source details')).to_contain_text("丸 → なし" if language == "ja" else "Round → None")
    put("D")
    hit('[data-page="3"]')
    hit(page.get_by_text("この顔で記憶に挑戦" if language == "ja" else "Practice from memory", exact=True))
    hit(page.get_by_text("顔を隠して答える" if language == "ja" else "Hide face and answer", exact=True))
    for n in range(4):
        hit(page.locator(".rec-unsure label").nth(n % 2))
        hit(".rec-next")
    assert page.locator(".rec-ledger tbody tr").count() == 4
    hit(page.get_by_text("仮のパーツを替える" if language == "ja" else "Swap stand-ins", exact=True))
    hit(page.get_by_text("再現した顔を作業台へ" if language == "ja" else "Open yours in studio", exact=True))
    hit("#rate")
    assert page.locator('[data-rate="glasses"] option:checked').inner_text()==("見なかった" if language=="ja" else "Didn’t look")
    hit("#close")
    page.evaluate('window.scrollTo(0,document.body.scrollHeight)')
    hit('[data-sculpt-mode="marks"]')
    if width==320:
        y=page.locator('[data-spot-type="1"]').bounding_box()["y"]
        console=page.locator(".console").bounding_box()
        assert console["y"]+console["height"]<=y<676,y
    hit('[data-sculpt-mode="rotate"]')
    put("<test>")
    page.reload()
    hit('[data-page="3"]')
    assert page.locator(".entry").count() == 2
    side=page.locator(".flipProfile").first
    original=side.get_attribute("aria-label")
    hit(side)
    assert side.get_attribute("aria-label")!=original
    assert page.locator(".entry h3").first.inner_text() == "<test>"
    assert ("見なかった" if language == "ja" else "look") in page.locator(".origin").first.inner_text()
    with page.expect_download() as dl:
        hit(page.locator(".entryActions button").nth(3))
    data = json.loads(dl.value.path().read_bytes())
    assert data["answers"] == dict(hair="forgot", glasses="unseen", beard="forgot", mark="unseen")
    hit(page.locator(".entryActions button").nth(2))
    with page.expect_download() as png:
        hit("#saveImage")
    raw = png.value.path().read_bytes()
    assert raw[:4] == b"\x89PNG" and len(raw) > 100000
    hit("#close")
    page.set_input_files("#file", dict(name="read.json", mimeType="application/json", buffer=json.dumps(data).encode()))
    page.wait_for_selector("#source")
    hit("#lang")
    hit('[data-page="3"]')
    hit(page.locator(".entryActions .remove").first)
    hit("#delete")
    assert page.locator(".entry").count() == 1
    hit('[data-page="0"]')
    check()
    if width == 320:
        page.evaluate("document.documentElement.style.fontSize='200%'")
        check()
    page.close()
    print("PASS", browser.browser_type.name, origin[:4], width, language, flush=True)


def restricted(browser, origin):
    p=browser.new_page(locale="ja")
    p.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error()}})")
    p.goto(origin+"?lang=ja")
    p.click("#store")
    assert "保存できません" in p.inner_text("#storeNote")
    assert "一時保存" in p.inner_text("#saveLocation")
    p.click("#commit")
    p.click('[data-page="3"]')
    assert p.locator(".entry").count()==1
    p.reload()
    p.click('[data-page="3"]')
    assert p.locator(".entry").count()==0
    print("PASS", browser.browser_type.name, "temporary album", flush=True)
    p.close()


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1",0), Handler)
    Thread(target=server.serve_forever,daemon=True).start()
    web=f"http://127.0.0.1:{server.server_port}/index.html"
    try:
        with sync_playwright() as playwright:
            for name in sys.argv[1:] or ["chromium","webkit","firefox"]:
                b = getattr(playwright,name).launch()
                try:
                    run(b,(ROOT/"index.html").as_uri(),"ja",320)
                    run(b,web,"en",1280)
                    restricted(b,web)
                finally:
                    b.close()
    finally:
        server.shutdown()
        server.server_close()
