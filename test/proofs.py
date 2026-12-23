"""Exercise uncertain features, comparison sheets and local PNG renderings."""
import sys
from threading import Thread
sys.dont_write_bytecode=True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def check(browser, url, width, ja):
    p=browser.new_page(viewport={'width':width,'height':800},has_touch=ja,locale='ja' if ja else 'en',reduced_motion='reduce')
    p.set_default_timeout(18000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.on('request',lambda r: errors.append(r.url) if r.url.startswith(('http:','https:')) and not r.url.startswith(url.rsplit('/',1)[0]+'/') else None)

    def hit(target):
        loc=p.locator(target).first
        loc.tap() if ja else loc.click()

    def fit():
        assert not errors, errors
        assert p.evaluate("""()=>[document.documentElement,...document.querySelectorAll('dialog[open]')]
            .every(n=>n.scrollWidth<=n.clientWidth+1)"""),(width,p.inner_text('#dialogTitle'))

    def grid(n):
        p.wait_for_selector('#proofGrid[aria-busy=false]')
        expect(p.locator('#proofGrid button')).to_have_count(n)
        assert p.evaluate("""()=>{const keys=[...document.querySelectorAll('#proofGrid button')].map(b=>b.dataset.key);
          return keys.length===new Set(keys).size}""")
        fit()

    def back():
        if ja:hit('#toSheet')

    def rate(key,value):
        p.select_option('[data-rate="'+key+'"]',str(value))

    p.goto(url+'?lang='+('ja' if ja else 'en'))
    hit('#rate')
    expect(p.locator('#toBoard')).to_be_disabled()
    rate('eyes',0)
    rate('hair',1)
    rate('glasses',4)
    hit('#ratedCount summary')
    total=p.inner_text('#ratedCount b')
    assert total.endswith(' − 1 = 6'), total
    fit()
    hit('#toBoard')
    grid(6)
    hit('.countHelp summary')
    assert p.inner_text('.countHelp b') == total
    fit()
    hit('.countHelp summary')
    hit('#reviseRating')
    expect(p.locator('[data-rate="glasses"]')).to_have_value('4')
    rate('mouth',2)
    hit('#rateDone')
    expect(p.locator('#ratingTags button')).to_have_count(4)
    hit('#browse')
    grid(24)
    hit('#drawAgain')
    grid(24)
    p.select_option('#proofSize','72')
    grid(72)
    hit('#proofGrid button:nth-child(7)')
    hit('#keepProof')
    p.select_option('#detailYaw','90')
    expect(p.locator('#proofYaw')).to_have_value('90')
    back()
    hit('#allSet')
    grid(72)
    expect(p.locator('#keptGrid button')).to_have_count(1)
    hit('#proofGrid button:nth-child(2)')
    p.select_option('#proofReference',index=1)
    assert '07' in p.locator('.proofPair figcaption').first.inner_text()
    fit()
    back()
    hit('#pageNext')
    grid(72)
    assert p.input_value('#jumpNo')=='73'
    assert '07' in p.locator('.proofPair figcaption').first.text_content()
    hit('#pageBack')
    p.fill('#jumpNo','0')
    hit('#jump button')
    assert p.inner_text('#jumpError')
    p.fill('#jumpNo','20411')
    hit('#jump button')
    grid(35)
    expect(p.locator('#pageNext')).to_be_disabled()
    assert '20,411' in p.inner_text('#chosenNo')
    hit('#proofGrid button:last-child')
    if p.locator('#keepProof').get_attribute('aria-pressed')=='true':
        back()
        hit('#proofGrid button:nth-last-child(2)')
    second=p.inner_text('#chosenNo')
    hit('#keepProof')
    expect(p.locator('#keptGrid button')).to_have_count(2)
    p.select_option('#proofReference',index=2)
    hit('#keptGrid button')
    assert second in p.locator('.proofPair figcaption').first.inner_text()
    assert '07' in p.inner_text('#chosenNo')
    hit('#useProof')
    expect(p.locator('#unsavedHeading')).to_be_visible()
    hit('#discardStars')
    expect(p.locator('#angle')).to_contain_text('90°')
    expect(p.locator('#compareModes')).to_be_visible()
    hit('#listDiff')
    changes=set(p.locator('.differences tbody th').all_inner_texts())
    allowed={'口の幅','唇の厚さ','口角','表情','眼鏡'} if ja else {'Mouth width','Lip fullness','Mouth corners','Expression','Glasses'}
    assert changes and changes<=allowed,changes
    hit('#close')
    hit('#undo')
    expect(p.locator('#ratingTags button')).to_have_count(4)
    hit('#redo')
    hit('#finish')
    photo=p.locator('[data-save-finish="photo"]')
    expect(photo).to_be_enabled(timeout=25000)
    hit('#finishOriginal')
    expect(p.locator('#finishBase')).to_be_visible()
    fit()
    images=[]
    for style in ['pencil','photo']:
        with p.expect_download() as dl:
            hit('[data-save-finish="'+style+'"]')
        assert dl.value.suggested_filename=='montage-forge-'+style+'.png'
        raw=dl.value.path().read_bytes()
        assert raw[:4]==b'\x89PNG' and len(raw)>100000
        assert [int.from_bytes(raw[i:i+4],'big') for i in (16,20)]==[1200]*2
        images.append(raw)
    assert images[0]!=images[1]
    p.select_option('#finishAngle','-90')
    expect(photo).to_be_enabled(timeout=25000)
    fit()
    hit('#close')
    hit('#editRecall')
    for field in p.locator('[data-rate]').all():
        field.select_option('3')
    hit('#toBoard')
    hit('#allSet')
    total=188700454828112782144536575999999999
    p.fill('#jumpNo',str(total))
    hit('#jump button')
    grid(total%24 or 24)
    assert format(total,',') in p.inner_text('#chosenNo')
    hit('#close')
    # Opening the board applies ratings. Closing discards only the shortlist.
    expect(p.locator('#ratingTags button')).to_have_count(15)
    hit('#undo')
    expect(p.locator('#ratingTags button')).to_have_count(4)
    hit('#redo')
    expect(p.locator('#ratingTags button')).to_have_count(15)
    fit()
    p.close()
    print('PASS proofs',browser.browser_type.name,width,'ja' if ja else 'en',flush=True)


if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            for engine in sys.argv[1:] or ['chromium','webkit','firefox']:
                b=getattr(pw,engine).launch()
                try:
                    check(b,(ROOT/'index.html').as_uri(),320,True)
                    check(b,f'http://127.0.0.1:{server.server_port}/index.html',1280,False)
                finally:
                    b.close()
    finally:
        server.shutdown()
