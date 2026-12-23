"""Shortlist persistence & precision editing on a small touchscreen and a desktop."""
import sys
from threading import Thread

sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def check(browser, origin, small):
    lang, width, height = ("ja", 320, 568) if small else ("en", 1280, 820)
    page = browser.new_page(viewport={"width": width, "height": height}, locale=lang,
                            has_touch=small, reduced_motion="reduce",
                            is_mobile=small and browser.browser_type.name != "firefox")
    page.set_default_timeout(45000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text[:150]) if msg.type == "error" else None)
    hit = page.tap if small else page.click
    page.goto(origin + "?lang=" + lang)
    page.wait_for_selector("#portrait")

    def fit():
        assert not errors, errors
        assert page.evaluate("""[document.documentElement,...document.querySelectorAll('dialog[open]')]
            .every(el => el.scrollWidth<=el.clientWidth+1)""")

    def storage():
        return page.evaluate("JSON.parse(localStorage.getItem('montage-forge.portraits.v1'))")

    def settle():
        page.evaluate("new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))")

    hit("#toFeatures")
    hit('[data-age-years="5"]')
    if not small:
        ratios = page.evaluate("""()=> {
          const c=document.createElement('canvas'); c.width=c.height=600;
          const ratios=[];
          for(const skull of [0,1,4]){
            Forge3D.draw(c,{skull,ageYears:5,hair:1,glasses:1},{fit:1.6,finish:({lens})=>{
              let l=300,r=0,t=415,b=0;
              for(let y=155;y<415;y++)for(let x=24;x<300;x++)if(lens[y*600+x]){
                l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
              }
              ratios.push((b-t+1)/(r-l+1));
            }});
          }
          return ratios
        }""")
        assert all(.95 < n < 1.01 for n in ratios), ratios
    hit('[data-group="3"]')
    hit('[data-field="hair"][data-opt="3"]')
    hit('[data-group="4"]')
    hit('[data-field="glasses"][data-opt="1"]')
    hit('[data-temple-color="3"]')
    expect(page.locator("#templeDetail")).to_be_visible()
    settle()
    assert page.eval_on_selector("#templeDetail canvas", """c=>{
        const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        let red=0;
        for(let i=0;i<data.length;i+=4)if(data[i]>95&&data[i]>2*data[i+1]&&data[i]>2*data[i+2])red++;
        return red>480;
    }""")
    hit('[data-field="glasses"][data-opt="0"]')
    expect(page.locator("#templeDetail")).to_be_hidden()
    hit("#undo")
    hit("#compare")
    hit('[data-group="7"]')
    if small:
        hit('#dentalFocus')
        settle()
        expect(page.locator('#ground')).to_be_hidden()
        assert page.locator('.console').bounding_box()['height'] < 200
        assert page.locator('#mouthInset').bounding_box()['height'] >= 82
        hit('#wholeFace')
        expect(page.locator('#ground')).to_be_visible()
    hit('[data-tooth="10"]')
    hit('[data-condition="4"]')
    settle()
    expect(page.locator("#mouthInset")).to_be_visible()
    hit('[data-tooth="1"]')
    hit('[data-condition="5"]')
    hit("#listDiff")
    expect(page.locator('.benchDetails canvas')).to_have_count(2)
    assert page.evaluate("new Set([...document.querySelectorAll('.benchDetails canvas')].map(c=>c.toDataURL())).size") == 2
    expect(page.locator('.differences tbody tr')).to_have_count(2)
    expect(page.locator('.differences tbody tr').first).to_contain_text('銀歯' if small else 'silver')
    expect(page.locator(".differences")).to_contain_text("下左2" if small else "Lower left lateral incisor")
    hit("#close")
    if small:
        page.emulate_media(forced_colors="active")
        page.focus('[data-tooth="10"]')
        page.keyboard.press("ArrowUp")
        settle()
        assert page.evaluate("""()=> {
          const bar=document.querySelector('.console'), b=bar.getBoundingClientRect();
          const focus=document.activeElement;
          return focus.dataset.tooth==='4' && focus.getBoundingClientRect().top>=b.bottom-1 &&
            getComputedStyle(bar).backgroundColor!=='rgba(0, 0, 0, 0)';
        }""")
        page.emulate_media(forced_colors="none")
    fit()
    hit('#compare')
    hit('#store')
    hit('#commit')
    original=storage()[0]
    hit('#rate')
    page.select_option('[data-rate="ear"]','4')
    hit('#toBoard')
    hit('#allSet')
    page.wait_for_selector('#proofGrid[aria-busy=false]')
    expect(page.locator('#proofGrid')).to_have_attribute('data-crop','ear')
    assert page.evaluate("new Set([...document.querySelectorAll('#proofGrid canvas')].map(c=>c.toDataURL())).size") == 8
    hit('#proofGrid button:last-child')
    expect(page.locator('#pairEar figcaption').last).to_contain_text('08')
    fit()
    hit('#close')
    hit('#rate')
    page.select_option('[data-rate="ear"]','')
    page.select_option('[data-rate="eyes"]','2')
    page.select_option('[data-rate="teeth"]','4')
    hit('#toBoard')
    for part in ('eyes','teeth'):
        hit('[data-crop="'+part+'"]')
        page.wait_for_selector('#proofGrid[aria-busy=false]')
        assert page.evaluate("""[...document.querySelectorAll('#proofGrid canvas')].every(
            c=>c.height<c.width && c.getBoundingClientRect().width>100)""")
        fit()
    hit('#proofGrid button:first-child')
    hit('#keepProof')
    hit('#nextProof')
    hit('#keepProof')
    expect(page.locator('#pairTeeth figcaption').last).to_contain_text('02')
    hit('#prevProof')
    expect(page.locator('#keepProof')).to_have_attribute("aria-pressed","true")
    assert page.evaluate("Array.from(document.querySelectorAll('#keptGrid canvas'),c=>[c.width,c.height])")==[[300,150],[300,150]]
    expect(page.locator('#showKept')).to_be_enabled()
    if not small:
        expect(page.locator('#showKept')).to_be_in_viewport(ratio=1)
    hit('#close')
    expect(page.locator('#unsavedHeading')).to_be_focused()
    fit()
    page.keyboard.press("Escape")
    expect(page.locator('#proofBoard')).to_be_visible()
    expect(page.locator('#keepProof')).to_have_attribute("aria-pressed","true")
    hit('#close')
    hit('#reviewStars')
    expect(page.locator('#storeKept')).to_be_focused()
    hit('#storeKept')
    expect(page.locator('#storeKept')).to_be_disabled()
    expect(page.locator('#storeResult')).to_contain_text('案 03' if small else 'Portrait 03')
    fit()
    saved=storage()
    assert len(saved)==3 and saved[-1]==original
    assert [e['candidateRef'] for e in saved[:2]]==[{'batch':1,'index':'1'},{'batch':1,'index':'2'}]
    assert len({r['family'] for r in saved})==len({r['name'] for r in saved})==3
    for entry in saved[:2]:
        assert entry['confidence']=={'eyes':2,'teeth':4}
        assert entry['favorite'] and entry['params']['hair']==3 and entry['params']['glasses']==1
        assert entry['templeColor']==3 and entry['dental'][10]==4
        assert entry.get('mouthOpen')==original.get('mouthOpen')
    hit('#keptGrid button:first-child')
    hit('#keepProof')
    hit('#keepProof')
    expect(page.locator('#storeKept')).to_be_disabled()
    hit('#close')
    if small:
        page.evaluate("window.scrollTo(0,document.documentElement.scrollHeight)")
        settle()
        assert page.evaluate("scrollY") > 0
    page.reload()
    page.wait_for_selector('#portrait')
    settle()
    if small:
        assert page.evaluate("scrollY") == 0
    hit('[data-page="3"]')
    hit('#onlyFavorites')
    expect(page.locator('.entry')).to_have_count(2)
    expect(page.locator('.albumDelta')).to_have_count(2)
    expect(page.locator('.albumRef')).to_have_count(2)
    expect(page.locator('.albumRef').first).to_contain_text('抽選1 · 案01' if small else 'Batch 1 · No. 01')
    assert storage()==saved
    hit('#albumSpot')
    page.select_option('#leftChoice','0')
    expect(page.locator('#spotStart')).to_be_disabled()
    page.select_option('#leftChoice','1')
    hit('#spotStart')
    expect(page.locator('#spotStep')).to_be_focused()
    hit('#spotBack')
    expect(page.locator('#leftChoice')).to_have_value('1')
    expect(page.locator('#rightChoice')).to_have_value('0')
    fit()
    hit('#close')
    assert storage()==saved
    fit()
    print("PASS shortlist",browser.browser_type.name,width,lang,flush=True)
    page.close()


if __name__=="__main__":
    server=ThreadingHTTPServer(("127.0.0.1",0), Handler)
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            for name in sys.argv[1:] or ["chromium","webkit","firefox"]:
                browser=getattr(pw,name).launch()
                try:
                    check(browser,(ROOT/"index.html").as_uri(),True)
                    check(browser,f"http://127.0.0.1:{server.server_port}/index.html",False)
                finally:
                    browser.close()
    finally:
        server.shutdown()
