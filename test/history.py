"""Exercise all bundled portraits, filters and the photo fallback. Run python test/history.py [chromium|webkit|firefox]."""
import json
import re
import sys
from threading import Thread
from urllib.parse import urljoin

sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


PEOPLE = [
    ("渋沢栄一", "Shibusawa"), ("津田梅子", "Tsuda"), ("北里柴三郎", "Kitasato"),
    ("福沢諭吉", "Fukuzawa"), ("樋口一葉", "Higuchi"), ("野口英世", "Noguchi"),
    ("夏目漱石", "Natsume"),
    ("与謝野晶子", "Yosano"),
    ("土方歳三", "Hijikata"),
    ("平塚らいてう", "Hiratsuka"),
    ("伊藤博文", "Itō"),
    ("人見絹枝", "Hitomi"),
    ("エイブラハム・リンカーン", "Lincoln"),
    ("ハリエット・タブマン", "Tubman"),
    ("トーマス・エジソン", "Edison"),
    ("スーザン・B・アンソニー", "Anthony"),
    ("マーク・トウェイン", "Twain"),
    ("クララ・バートン", "Barton"),
    ("マリー・キュリー", "Curie"),
    ("グスタフ・マーラー", "Mahler"),
    ("フローレンス・ナイチンゲール", "Nightingale"),
    ("サラ・ベルナール", "Bernhardt"),
    ("ピョートル・チャイコフスキー", "Tchaikovsky"),
    ("ラビンドラナート・タゴール", "Tagore"),
]
LANDMARKS = sorted("le re lc rc ln rn lm rm lj rj chin".split())


def check(browser, url, width, lang):
    touch = width < 500
    page = browser.new_page(viewport={"width": width, "height": 800}, locale=lang,
                            has_touch=touch, reduced_motion="reduce")
    page.set_default_timeout(18000)
    errors, loads = [], []
    assets = [urljoin(url, "assets/heritage"+suffix+".js")
              for suffix in ["", "-japan", "-us", "-world"]]
    directory = urljoin(url, "./")
    opened = False

    def watch(request):
        if request.url.startswith(("data:", "blob:")):
            return
        if request.method != "GET" or not request.url.startswith(directory):
            errors.append("unexpected outbound request: " + request.resource_type)
        elif request.url in assets:
            loads.append(request.url)
            if not opened:
                errors.append("portrait data loaded before opening the gallery")
        elif opened:
            errors.append("unexpected request while editing: " + request.resource_type)

    page.on("request", watch)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("websocket", lambda ws: errors.append("unexpected WebSocket"))

    def settle():
        page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))")
        assert not errors, errors
        assert page.evaluate("""() => [document.documentElement, ...document.querySelectorAll('dialog[open]')]
            .every(el => el.scrollWidth <= el.clientWidth + 1)"""), (width, lang, "overflow")

    def hit(target):
        button = page.locator(target) if isinstance(target, str) else target
        button.tap() if touch else button.click()
        settle()

    def compact(text):
        return "".join(text.split()).replace("澤", "沢").casefold()

    page.goto(url + "?lang=" + lang)
    expect(page.locator("#fromHistory")).to_be_visible()
    settle()
    assert not loads and not page.locator('script[src$="assets/heritage.js"]').count()
    opened = True
    hit("#fromHistory")
    choices = page.locator("button[data-portrait]")
    points = page.locator("#photoBoard button[data-landmark]")
    signatures = set()
    expect(page.locator("#portraitStatus")).to_contain_text("1–6 / 24")
    expect(page.locator("#portraitPrev")).to_be_disabled()
    for i, names in enumerate(PEOPLE):
        if i and i % 6 == 0:
            hit("#portraitMore" if touch else "#portraitNext")
        expect(choices).to_have_count(6)
        choice = choices.nth(i % 6)
        expect(choice).to_be_enabled(timeout=15000)
        if url.startswith("http:") or loads:
            assert loads == assets[:i // 6 + 1], loads
        label = choice.inner_text() + (choice.get_attribute("aria-label") or "")
        assert compact(names[lang == "en"]) in compact(label), (lang, i, label)
        hit(choice)
        expect(page.locator("#photoEdit")).to_be_visible()
        source = page.locator("#historyCredit a")
        expect(source).to_be_visible()
        assert source.get_attribute("href").startswith("https://")
        assert ("ndl.go.jp" in source.get_attribute("href")) == (i < 12)
        assert "NaN" not in source.get_attribute("href")
        assert compact(names[lang == "en"]) in compact(page.inner_text("#dialogTitle"))
        expect(page.locator("#photoError")).to_be_hidden()
        expect(page.locator("#photoApply")).to_be_enabled()
        expect(page.locator("#photoModel")).to_be_visible()
        expect(points).to_have_count(11)
        assert points.evaluate_all("bs => bs.map(b => b.dataset.landmark).sort()") == LANDMARKS
        assert points.evaluate_all("bs => bs.every(b => !b.disabled && b.getClientRects().length)")
        settle()
        # Compare downscaled drawings in memory to catch a stale selection or an empty canvas.
        sample = page.locator("#photoPaper").evaluate("""c => {
            const tile = document.createElement('canvas');
            tile.width = tile.height = 16;
            const g = tile.getContext('2d');
            g.drawImage(c, 0, 0, 16, 16);
            return Array.from(g.getImageData(0, 0, 16, 16).data).filter((v, i) => i%4 === 0);
        }""")
        assert len(set(sample)) > 8 and bytes(sample) not in signatures, (lang, i, "empty or repeated portrait")
        signatures.add(bytes(sample))
        eye = page.locator('#photoBoard [data-landmark="le"]')
        before = eye.evaluate("b => b.style.left")
        eye.press("ArrowLeft")
        assert eye.evaluate("b => b.style.left") != before
        hit("#photoUndo")
        assert eye.evaluate("b => b.style.left") == before
        if i < len(PEOPLE)-1:
            hit("#historyBack")
            expect(choices.nth(i % 6)).to_be_focused(timeout=15000)

    expect(page.locator("#photoKeep")).to_be_checked()
    hit("#photoApply")
    expect(page.locator('label[for="ageYears"]')).to_contain_text("仮" if lang=="ja" else "placeholder")
    expect(page.locator("#dialog")).to_be_hidden()
    hit("#photoCompare")
    layers = page.locator(".photoOverlay canvas")
    expect(layers).to_have_count(2)
    page.locator("#photoFade").press("ArrowRight")
    assert layers.last.evaluate("c => c.style.opacity") == "0.51"
    hit("#photoResume")
    hit("#quickSave")
    with page.expect_download() as export:
        hit("#json")
    record = json.loads(export.value.path().read_bytes())
    assert record["inputKind"] == "history" and record["source"] == "studio"
    text = compact(json.dumps(record, ensure_ascii=False) + export.value.suggested_filename)
    for names in PEOPLE:
        assert all(compact(name) not in text for name in names), "person's name in JSON"
    assert not re.search(r"data:image/|blob:|base64|https?://|heritage|landmark|\.jpe?g|\.webp|\.png", text)
    assert page.evaluate("""r => {
        const m = ForgeModel;
        const clean = m.serialize(m.parse(r));
        return Object.keys(r).every(k => Object.hasOwn(clean, k));
    }""", record), "unexpected source fields in JSON"
    settle()
    # Some engines do not expose local file loads as request events.
    if url.startswith("http:") or loads:
        assert loads == assets, loads
    hit("#close")
    hit("#fromHistory")
    search=page.locator("#portraitSearch")
    hit('[data-region="2"]')
    expect(page.locator("#portraitStatus")).to_contain_text("1–6 / 12")
    hit("#portraitNext")
    expect(page.locator("#portraitNext")).to_be_disabled()
    expect(page.locator("#portraitStatus")).to_contain_text("7–12 / 12")
    hit("#portraitPrev")
    search.fill("Lincoln")
    expect(choices).to_have_count(1)
    hit(choices.first)
    hit("#historyBack")
    expect(choices.first).to_be_focused()
    expect(search).to_have_value("Lincoln")
    expect(page.locator('[data-region="2"]')).to_have_attribute("aria-pressed","true")
    hit('[data-region="1"]')
    expect(choices).to_have_count(0)
    hit("#portraitClear")
    expect(choices).to_have_count(6)
    for query in ["シブサワ", "しぶさわ", "渋澤 栄一", "shibusawa eiichi", "Ｅｉｉｃｈｉ"]:
        search.fill(query)
        expect(choices).to_have_count(1)
        assert choices.first.get_attribute("data-portrait") == "0104_1"
    search.fill("zzzzzz-not-a-name")
    expect(page.locator("#portraitPhoto")).to_be_visible()
    expect(page.locator("#portraitHint")).to_contain_text("3D")
    hit("#portraitPhoto")
    expect(page.locator("#photoChoose")).to_be_focused()
    hit("#photoSample")
    expect(page.locator("#photoApply")).to_be_enabled()
    expect(page.locator("#historyCredit")).to_be_hidden()
    hit("#close")
    hit("#fromPhoto")
    hit("#historyFromPhoto")
    expect(choices).to_have_count(6)
    expect(page.locator("#portraitGrid canvas")).to_have_count(6)
    page.evaluate("document.documentElement.style.fontSize='200%'")
    settle()
    page.close()
    print("PASS history", browser.browser_type.name, width, lang, len(signatures), flush=True)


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
