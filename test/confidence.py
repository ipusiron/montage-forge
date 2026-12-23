"""Exercise pre-answer confidence and verify that the studio keeps its own ratings."""
import json
import sys
from threading import Thread

sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def check(browser, origin, width, lang, captures=None):
    touch = width < 500
    ja = lang == "ja"
    engine = browser.browser_type.name
    page = browser.new_page(viewport={"width": width, "height": 800}, locale=lang,
                            has_touch=touch, is_mobile=touch and engine != "firefox",
                            reduced_motion="reduce", color_scheme="light" if ja else "dark")
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)

    def hit(selector):
        node = page.locator(selector) if isinstance(selector, str) else selector
        node.tap() if touch else node.click()

    def choose(key, value):
        hit(f'label:has(input[name="rec-{key}"][value="{value}"])')

    def selected(value):
        expect(page.locator(".rec-confidence input:checked")).to_have_value(value)

    def layout(selector, label):
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), label
        assert page.locator(selector).evaluate("""node => [node, ...node.querySelectorAll('*')]
            .every(n => n.scrollWidth <= n.clientWidth + 1 &&
                (!n.matches('label') || (n.clientWidth >= 44 && n.clientHeight >= 44)))"""), label
        if captures:
            page.locator(selector).screenshot(path=captures / f"{lang}-{label}.png")

    def export():
        hit("#store")
        with page.expect_download() as download:
            hit("#json")
        return json.loads(download.value.path().read_bytes())

    def hide():
        hit(".rec-watch-info button")
        expect(page.locator(".rec-next")).to_be_disabled()
        expect(page.locator(".rec-confidence")).to_be_hidden()

    page.goto(origin + "?lang=" + lang)
    values = export()["params"]
    hit("#commit")
    hit('[data-page="3"]')
    hit(".entryActions button:nth-child(5)")
    hide()
    expect(page.locator(".rec-desk")).to_contain_text("髪なし" if ja else "Bald")
    hit(".rec-skip")
    expect(page.locator(".rec-unsure input").first).to_be_focused()
    expect(page.locator(".rec-next")).to_be_disabled()
    choose("hair", values["hair"])
    selected("unrated")
    # Both keyboard and tapping the label can change the confidence independently.
    if touch:
        hit(".rec-skip")
        expect(page.locator(".rec-confidence input:checked")).to_be_focused()
        choose("confidence", "high")
    else:
        page.locator(".rec-samples input:checked").press("Tab")
        expect(page.locator(".rec-confidence input:checked")).to_be_focused()
        page.keyboard.press("ArrowRight")
    selected("high")
    layout(".rec-confidence", "picker")
    hit(".rec-next")
    hit(".rec-track button:first-child")
    selected("high")
    choose("hair", (values["hair"] + 1) % 12)
    selected("unrated")
    choose("hair", values["hair"])
    choose("confidence", "high")
    hit("#lang")
    selected("high")
    hit("#lang")
    hit(".rec-next")
    for key, value, level in (("glasses", (values["glasses"] + 1) % 7, "high"),
                              ("beard", values["beard"], "low"),
                              ("mark", (values["mark"] + 1) % 4, "low")):
        choose(key, value)
        selected("unrated")
        choose("confidence", level)
        hit(".rec-next")

    hit(".rec-to-report")
    expect(page.locator(".rec-record")).to_be_focused()
    expect(page.locator(".rec-ledger")).to_be_in_viewport()
    report = page.locator(".rec-report")
    for level, good, bad in (("high", "髪型" if ja else "Hair", "眼鏡" if ja else "Glasses"),
                             ("low", "ひげ" if ja else "Facial hair", "ほお" if ja else "Cheeks")):
        group = report.locator(".rec-" + level)
        expect(group).to_contain_text("50% (1/2)")
        expect(group).to_contain_text(("一致　" if ja else "Matched · ") + good)
        expect(group.locator(".rec-misses")).to_contain_text(bad)
    expect(page.locator(".rec-ledger .rec-match")).to_have_count(2)
    expect(page.locator(".rec-ledger .rec-diff")).to_have_count(2)
    layout(".rec-report", "report")
    hit("#lang")
    expect(report).to_contain_text("Confident" if ja else "自信あり")
    hit("#lang")
    hit(".rec-quick-retry")
    hide()
    expect(page.locator(".rec-desk")).to_contain_text("髪なし" if ja else "Bald")
    hit(".rec-skip")
    expect(page.locator(".rec-unsure input").first).to_be_focused()
    expect(page.locator(".rec-next")).to_be_disabled()
    choose("hair", values["hair"])
    selected("unrated")
    choose("confidence", "low")
    choose("confidence", "unrated")
    hit(".rec-next")
    choose("glasses", values["glasses"])
    choose("confidence", "high")
    hit(".rec-next")
    for key, value in (("beard", "forgot"), ("mark", "unseen")):
        choose(key, values[key])
        choose("confidence", "high")
        choose(key, value)
        expect(page.locator(".rec-confidence")).to_be_hidden()
        hit(".rec-next")
    expect(report.locator(".rec-high")).to_contain_text("100% (1/1)")
    expect(report.locator(".rec-high")).to_contain_text("1問分" if ja else "one answer")
    expect(report.locator(".rec-low")).to_contain_text("対象なし" if ja else "No answers")
    expect(report).to_contain_text("未指定　髪型" if ja else "Unrated · Hair")
    expect(report).to_contain_text("保留　ひげ・ほお" if ja else "Open · Facial hair, Cheeks")
    assert "0/0" not in report.inner_text()
    before = report.inner_text()
    hit(".rec-experiment button")
    expect(page.locator(".rec-pair")).to_be_in_viewport()
    assert before == report.inner_text()
    layout(".rec-report", "excluded")
    hit(".rec-record .rec-actions button:last-child")
    record = export()
    assert record["confidence"] == {"beard": 3, "mark": 4}
    assert record["observed"] == {key: values[key] for key in ("hair", "glasses")}
    assert record["answers"] == dict(record["observed"], beard="forgot", mark="unseen")
    assert not errors, errors
    page.close()
    print("PASS confidence", engine, width, lang, flush=True)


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
