"""Check the opt-in 3x3 portrait sheet, cancel, save and return to singles."""
import sys
from threading import Thread

sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def check(browser, url, width, lang):
    mobile = width < 500
    engine = browser.browser_type.name
    page = browser.new_page(viewport=dict(width=width, height=800), locale=lang,
                            has_touch=mobile, is_mobile=mobile and engine != "firefox",
                            color_scheme="dark", reduced_motion="reduce")
    page.set_default_timeout(45000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith(("http:", "https:"))
            and not r.url.startswith(url.rsplit("/", 1)[0] + "/") else None)
    page.goto(url + "?lang=" + lang)
    loc = page.locator

    def use(selector):
        if mobile:
            loc(selector).tap()
        else:
            loc(selector).focus()
            page.keyboard.press("Enter")

    def check_fit():
        assert page.evaluate("""()=>{
          const d=document.querySelector('dialog[open]');
          return document.documentElement.scrollWidth<=innerWidth+1 && d.scrollWidth<=d.clientWidth+1
            && [...d.querySelectorAll('button')].every(b=>!b.offsetWidth||
              (b.offsetWidth>=44 && b.offsetHeight>=44));
        }"""), (engine, width)
        assert not errors, errors

    use("#rate")
    page.select_option('[data-rate="teeth"]', "2")
    use("#rateDone")
    use("#toOutput")
    use("#finishNearSave")
    # Inspect the actual text and tiles sent to the sheet canvas, independent
    # of the on-screen explanation or alternative text.
    page.evaluate("""()=>{
      window.printed=[];window.tiles=0;
      const ctx=document.querySelector('.sheetPrint canvas').getContext('2d');
      const text=ctx.fillText.bind(ctx),draw=ctx.drawImage.bind(ctx);
      ctx.fillText=(s,...args)=>{printed.push(s);text(s,...args)};
      // Cancel exactly after the first tile. A remote tap can arrive after
      // all nine when the runner is waiting for the browser to settle.
      let cancel=true;
      ctx.drawImage=(...args)=>{
        tiles++;draw(...args);
        if(cancel){
          cancel=false;
          queueMicrotask(()=>document.querySelector('#backFromSheet').click());
        }
      };
    }""")
    single = loc('[data-save-finish="photo"]')
    expect(single).to_be_enabled(timeout=60000)
    assert page.evaluate("tiles===0 && !printed.length")
    check_fit()
    use("#makeFinishSheet")
    expect(loc("#makeFinishSheet")).to_be_focused()
    expect(single).to_be_enabled()
    assert page.evaluate("tiles===1 && document.querySelector('.sheetPrint canvas').width===0")
    page.evaluate("tiles=0; printed=[]")
    use("#makeFinishSheet")
    expect(loc("#backFromSheet")).to_be_focused()
    save = loc("#saveFinishSheet")
    expect(save).to_be_enabled(timeout=60000)
    check_fit()
    labels = page.evaluate("printed.join(' ')")
    for phrase in (["架空の似顔絵", "歯 · 自信がない"] if lang == "ja"
                   else ["Fictional composite", "Teeth · Unsure"]):
        assert phrase in labels and phrase in loc(".sheetPrint img").get_attribute("alt")
    assert page.evaluate("tiles===9")
    assert all(angle in labels for angle in ("0°", "35°", "90°"))
    assert loc(".sheetPrint img").evaluate("""img=>{
      const canvas=document.createElement('canvas');
      canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(img,0,0);
      const cells=new Set();
      for(let i=0;i<9;i++){
        const data=ctx.getImageData(192+i%3*530,176+Math.floor(i/3)*530,512,512).data;
        let sum=0;
        for(let j=0;j<data.length;j+=412)sum+=data[j];
        cells.add(sum);
      }
      return cells.size===9;
    }""")
    use("#sheetZoom")
    assert loc(".sheetPrint").evaluate("e=>e.scrollWidth>e.clientWidth && e.scrollHeight>e.clientHeight")
    expect(loc(".sheetPrint")).to_have_attribute("tabindex","0")
    use("#sheetZoom")
    expect(loc("#sheetZoom")).to_have_attribute("aria-pressed","false")
    assert page.evaluate("document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth+1")
    with page.expect_download() as dl:
        use("#saveFinishSheet")
    assert dl.value.suggested_filename == "montage-forge-styles.png"
    raw = dl.value.path().read_bytes()
    assert raw[:4] == b"\x89PNG" and len(raw) > 300000
    assert int.from_bytes(raw[16:20], "big") == 1800
    assert int.from_bytes(raw[20:24], "big") == loc(".sheetPrint img").evaluate("img=>img.naturalHeight")
    use("#backFromSheet")
    expect(single).to_be_enabled()
    assert loc(".sheetPrint img").get_attribute("src") is None
    page.select_option("#finishAngle", "-90")
    expect(loc("#anglesHint")).to_contain_text("左側面" if lang == "ja" else "left profile")
    page.evaluate("tiles=0; printed=[]")
    use("#makeFinishSheet")
    expect(save).to_be_enabled(timeout=60000)
    assert all(a in page.evaluate("printed.join(' ')") for a in ["-35°","-90°"])
    expect(loc("#sheetLayout")).to_contain_text("左側面" if lang == "ja" else "left profile")
    use("#backFromSheet")
    use("#makeFinishSheet")
    page.keyboard.press("Escape")
    expect(loc("dialog")).to_be_hidden()
    if not mobile:
        expect(loc("#finishNearSave")).to_be_focused()
    assert not errors, errors
    page.close()
    print("PASS finish_sheet", engine, width, lang, flush=True)


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            for name in sys.argv[1:] or ["chromium", "webkit", "firefox"]:
                b = getattr(pw, name).launch()
                try:
                    check(b, (ROOT / "index.html").as_uri(), 320, "ja")
                    check(b, f"http://127.0.0.1:{server.server_port}/index.html", 1280, "en")
                finally:
                    b.close()
    finally:
        server.shutdown()
