"""Exercise fine portrait settings, inspection-only views and JSON transfer."""
import json
import sys
from threading import Thread

sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def check(browser, origin, width, lang):
    touch = width < 500
    page = browser.new_page(viewport={"width": width, "height": 800},
                            has_touch=touch, locale=lang, reduced_motion="reduce")
    page.set_default_timeout(30000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text[:180]) if msg.type == "error" else None)

    def hit(selector):
        e = page.locator(selector)
        e.tap() if touch else e.click()
        assert not errors, errors

    def snapshot(selector="#portrait"):
        return page.locator(selector).evaluate("""async el=>{
            await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
            const data=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
            return new Uint32Array(data.buffer).reduce((a,b)=>Math.imul(a^b,31),1);
        }""")

    page.goto(origin + "?lang=" + lang)
    # A lower canine used to break through the cheek at a wide opening.
    # Count enamel in a patch that must remain skin, as well as inside the mouth.
    if not touch:
        counts=page.evaluate("""()=>{
            const p={height:-1,mouth:2,smile:3,jaw:-2,chin:-1,lips:2,skull:2,age:2,
                asym:1,ageYears:40,hair:1,mouthOpen:94,dental:[0,0,4,0,0,0,0,0,0,1,0,0]};
            const c=document.createElement('canvas'); c.width=c.height=1200;
            let teeth=0, leaks=0;
            Forge3D.draw(c,p,{fit:.89,yaw:0,pitch:0,finish:({material})=>{
                for(let y=750;y<915;y++)for(let x=456;x<744;x++){
                    if(material[y*1200+x]!==9)continue;
                    if(y>=882)leaks++;
                    else teeth++;
                }
            }});
            return {teeth,leaks};
        }""")
        assert counts['teeth']>3500 and counts['leaks']==0,counts
    hit("#recenter")
    if touch:
        hit("#toFeatures")
        expect(page.locator('[data-group="0"]')).to_be_in_viewport()
    hit('[data-age-years="5"]')
    child = snapshot()
    hit('[data-group="3"]')
    hit('[data-field="beard"][data-opt="2"]')
    hit('[data-group="0"]')
    hit('[data-age-years="12"]')
    hit('[data-age-years="5"]')
    expect(page.locator("#removeAgeBeard")).to_be_visible()
    hit("#removeAgeBeard")
    expect(page.locator("#removeAgeBeard")).to_be_hidden()
    assert snapshot() == child
    hit("#undo")
    expect(page.locator("#removeAgeBeard")).to_be_visible()
    hit("#removeAgeBeard")
    page.locator("#ageYears").press("End")
    assert snapshot() != child
    hit("#undo")
    assert snapshot() == child
    hit('[data-age-years="40"]')
    page.locator("#ageYears").press("ArrowRight")
    expect(page.locator("#ageYears")).to_have_value("41")
    hit('[data-group="4"]')
    hit('[data-field="glasses"][data-opt="1"]')
    hit("#templeView")
    normal = snapshot()
    hit('[data-temple-color="3"]')
    assert normal != snapshot()
    hit("#templeFront")
    hit('[data-group="7"]')
    initial = snapshot()
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    # The saved portrait stays closed. Each crown has its own visible pixels.
    original = snapshot("#mouthDetail")
    for i in range(12):
        hit(f'[data-tooth="{i}"]')
        hit('[data-condition="2"]')
        assert snapshot("#mouthDetail") != original, (i, "tooth not visible")
        hit("[data-reset-tooth]")
        assert snapshot("#mouthDetail") == original, i
    hit('[data-tooth="0"]')
    hit('[data-align="4"]')
    hit('[data-condition="4"]')
    hit('[data-tooth="8"]')
    hit('[data-condition="1"]')
    hit('[data-tooth="11"]')
    hit('[data-condition="5"]')
    assert snapshot() == initial
    checkup = snapshot("#mouthDetail")
    hit("#normalMouth")
    assert snapshot("#mouthDetail") != checkup
    hit("#inspectTeeth")
    assert snapshot("#mouthDetail") == checkup
    page.locator("#mouthOpen").press("End")
    expect(page.locator("#mouthOpen")).to_have_value("100")
    open_pose = snapshot()
    assert open_pose != initial
    hit("#store")
    with page.expect_download() as dl:
        hit("#json")
    raw = dl.value.path().read_bytes()
    obj = json.loads(raw)
    assert obj["mouthOpen"] == 100 and obj["ageYears"] == 41 and obj["templeColor"] == 3
    assert obj["dental"] == [44,0,0,0,0,0,0,0,1,0,0,5], obj["dental"]
    hit("#commit")
    hit('[data-page="3"]')
    expect(page.locator(".entry")).to_have_count(1)
    page.set_input_files("#file", dict(name="draft.json", mimeType="application/json", buffer=raw))
    page.wait_for_selector("#portrait")
    # A lower canine used to break through the cheek at a wide opening.
    # Count enamel in a patch that must remain skin, as well as inside the mouth.
    if not touch:
        counts=page.evaluate("""()=>{
            const p={height:-1,mouth:2,smile:3,jaw:-2,chin:-1,lips:2,skull:2,age:2,
                asym:1,ageYears:40,hair:1,mouthOpen:94,dental:[0,0,4,0,0,0,0,0,0,1,0,0]};
            const c=document.createElement('canvas'); c.width=c.height=1200;
            let teeth=0, leaks=0;
            Forge3D.draw(c,p,{fit:.89,yaw:0,pitch:0,finish:({material})=>{
                for(let y=750;y<915;y++)for(let x=456;x<744;x++){
                    if(material[y*1200+x]!==9)continue;
                    if(y>=882)leaks++;
                    else teeth++;
                }
            }});
            return {teeth,leaks};
        }""")
        assert counts['teeth']>3500 and counts['leaks']==0,counts
    hit("#recenter")
    if touch:
        hit("#toFeatures")
        expect(page.locator('[data-group="0"]')).to_be_in_viewport()
    assert snapshot() == open_pose
    hit("#fiveViews")
    expect(page.locator(".contactStrip button")).to_have_count(5)
    hit('[data-yaw="-45"]')
    expect(page.locator("#angle")).to_contain_text("-45°")
    hit("#fiveViews")
    hit("#sheetFive")
    with page.expect_download() as dl:
        hit("#saveImage")
    assert dl.value.suggested_filename == "montage-forge-five.png"
    assert dl.value.path().read_bytes()[:4] == b"\x89PNG"
    assert not errors, errors
    print("PASS study",browser.browser_type.name,width,lang,flush=True)
    page.close()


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
