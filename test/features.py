"""Download portrait feature CSVs. Run python test/features.py [chromium|firefox|webkit]."""
import codecs
import csv
import io
import json
import sys
from threading import Thread

sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def verify(raw, layout, expected, lang):
    assert raw.startswith(codecs.BOM_UTF8), "Missing UTF-8 BOM"
    text = raw.decode("utf-8-sig")
    stripped = text.replace("\r\n", "")
    assert text.endswith("\r\n") and "\r" not in stripped and "\n" not in stripped, "Expected CRLF"
    for marker in ("FixtureName", "FixtureNote", "FixtureTag"):
        assert marker.casefold() not in text.casefold(), ("Leaked portrait metadata", marker)

    reader = csv.DictReader(io.StringIO(text, newline=""), strict=True)
    header = reader.fieldnames
    assert header and len(header) == len(set(header)), header
    required = {"portrait", "key", "feature", "value", "meaning"} if layout == "long" else {
        "portrait", "hair", "glasses"}
    assert required <= set(header), (layout, header)
    assert not {"name", "note", "tags"}.intersection(header)
    portraits = {}
    row_count = 0
    for row in reader:
        row_count += 1
        assert None not in row and None not in row.values(), ("Ragged CSV", reader.line_num)
        code = row["portrait"]
        assert code in expected, (layout, code)
        if layout == "wide":
            assert code not in portraits, ("Duplicate portrait", code)
            portraits[code] = row
        else:
            key = row["key"]
            values = portraits.setdefault(code, {})
            assert key and key not in values, (code, key)
            assert key not in {"name", "note", "tags"}
            values[key] = row["value"]
            if key == "hair":
                assert row["feature"] == ("髪型" if lang == "ja" else "Hairstyle"), row
                names = {11: ("お団子", "Bun"), 10: ("ポニーテール", "Ponytail")}
                assert names[expected[code][key]][lang == "en"] in row["meaning"], row

    assert list(portraits) == list(expected), (layout, list(portraits), list(expected))
    for code, params in expected.items():
        for key, value in params.items():
            actual = portraits[code].get(key)
            assert actual == str(value), (layout, code, key, actual, value)
    return row_count, len(header)


def check(browser, url, touch):
    lang, width, height = ("ja", 320, 568) if touch else ("en", 1280, 820)
    page = browser.new_page(viewport={"width": width, "height": height}, locale=lang,
                            has_touch=touch, reduced_motion="reduce",
                            is_mobile=touch and browser.browser_type.name != "firefox")
    page.set_default_timeout(30000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text[:200]) if msg.type == "error" else None)
    page.on("request", lambda req: errors.append(req.url)
            if req.url.startswith(("http:", "https:")) and not req.url.startswith(url.rsplit("/", 1)[0] + "/")
            else None)
    page.goto(url + "?lang=" + lang)
    loc = page.locator
    expect(loc("html")).to_have_attribute("lang", lang)
    expect(loc("#portrait")).to_be_visible()

    def hit(selector):
        button = loc(selector)
        expect(button).to_be_visible()
        expect(button).to_be_enabled()
        button.tap() if touch else button.press("Enter")
        assert not errors, errors

    def save(hair, glasses):
        hit('[data-group="3"]')
        hit(f'#field-hair [data-opt="{hair}"]')
        hit('[data-group="4"]')
        hit(f'#field-glasses [data-opt="{glasses}"]')
        hit("#quickSave")
        metadata = {"name": f"FixtureName{hair}", "note": f'=FixtureNote{hair},"例"',
                    "tags": f"FixtureTag{hair}"}
        for key, value in metadata.items():
            loc("#entry" + key.title()).fill(value)
        with page.expect_download() as info:
            hit("#json")
        record = json.loads(info.value.path().read_bytes())
        assert all(record[key] == value for key, value in metadata.items())
        # Version 5 uses a legacy hairstyle in params and keeps the actual ID separately.
        params = dict(record["params"], hair=record["hairStyles"]["params"], ageYears=record["ageYears"])
        assert (params["hair"], params["glasses"], params["ageYears"]) == (hair, glasses, 40)
        params["mouthOpen"] = record.get("mouthOpen", -1)
        params["templeColor"] = record.get("templeColor", 0)
        params["spots.count"] = 0
        for i, code in enumerate(record.get("dental", [0] * 12)):
            params[f"dental.{i}"] = code
        hit("#commit")
        expect(loc("#dialog")).to_be_hidden()
        return params

    def fit():
        overflow = page.evaluate("""() => [document.documentElement, ...document.querySelectorAll(
            'dialog[open], dialog[open] .dialogBody, .fx-sample, #featureScope, #featureLayout, #featureDownload'
        )].filter(el => {
            const box = el.getBoundingClientRect();
            return box.left < -1 || box.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1;
        }).map(el => [el.id || el.className || el.tagName, el.scrollWidth, el.clientWidth])""")
        assert not overflow, (width, overflow)
        assert not errors, errors

    def export(default, expected, layout="long", scope=None):
        hit("#albumExport" if default == "all" else "#featureExport")
        target, form = loc("#featureScope"), loc("#featureLayout")
        expect(target).to_be_visible()
        expect(target).to_have_value(default)
        expect(form).to_have_value("long")
        expect(form if default == "current" else target).to_be_focused()
        if default == "all":
            count = loc(".albumGrid article:visible").count()
            options = target.locator("option").evaluate_all("items => items.map(o => o.value)")
            assert options == ["all"] + [f"P{i+1:02d}" for i in range(count)], options
        fit()
        if scope:
            target.select_option(scope)
            expect(target).to_have_value(scope)
        if layout != "long":
            form.select_option(layout)
            expect(form).to_have_value(layout)
        fit()
        if layout == "wide":
            preview = loc(".fx-sample tbody td").all_text_contents()
            assert preview == [str(v) for code, p in expected.items()
                               for v in (code, p["ageYears"], p["hair"], p["glasses"])], preview
        if not touch:
            form.press("Tab")
            expect(loc("#featureDownload")).to_be_focused()
        with page.expect_download() as info:
            hit("#featureDownload")
        download = info.value
        assert download.suggested_filename == "montage-forge-features.csv"
        rows, cols = verify(download.path().read_bytes(), layout, expected, lang)
        expect(loc("#fxCount")).to_contain_text(
            f"{rows}行 × {cols}列" if touch else f"{rows} {'row' if rows == 1 else 'rows'} × {cols} columns")
        expect(loc("#fxStatus")).to_contain_text("ダウンロード先" if touch else "downloads")
        hit("#close") if touch else page.keyboard.press("Escape")
        expect(loc("#dialog")).to_be_hidden()
        fit()

    hit('[data-page="3"]')
    expect(loc("#backStudio")).to_be_visible()
    expect(loc("#albumExport")).to_be_hidden()
    hit("#backStudio")
    if touch:
        hit("#toFeatures")
    hit('[data-age-years="40"]')
    hit('[data-group="7"]')
    hit('[data-tooth="8"]')
    hit('[data-condition="1"]')
    a = save(11, 1)
    assert a["dental.8"] == 1
    export("current", {"P01": a})
    hit("#compare")
    expect(loc("#compare")).to_have_attribute("aria-pressed", "true")
    b = save(10, 6)
    export("pair", {"A": a, "B": b})
    export("pair", {"A": a, "B": b}, "wide")
    export("pair", {"A": a}, scope="a")
    export("pair", {"B": b}, "wide", "b")

    # The album shows the newest portrait first. The second becomes P01 when filtered.
    hit('[data-page="3"]')
    names = loc(".albumGrid article:visible h3")
    expect(names).to_contain_text(["FixtureName10", "FixtureName11"])
    export("all", {"P01": b, "P02": a})
    export("all", {"P02": a}, "wide", "P02")
    loc("#albumSearch").fill("FixtureTag11")
    expect(names).to_contain_text(["FixtureName11"])
    expect(names).to_have_count(1)
    export("all", {"P01": a}, "wide")
    loc("#albumSearch").fill("FixtureTag99")
    expect(names).to_have_count(0)
    expect(loc("#albumExport")).to_be_visible()
    expect(loc("#albumExport")).to_be_disabled()
    hit("#clearFilters")
    expect(names).to_have_count(2)
    expect(loc("#albumExport")).to_be_enabled()
    fit()
    page.close()
    print("PASS features", browser.browser_type.name, width, lang, flush=True)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                for engine in sys.argv[1:] or ["chromium", "firefox", "webkit"]:
                    browser = getattr(pw, engine).launch()
                    try:
                        check(browser, (ROOT / "index.html").as_uri(), True)
                        check(browser, f"http://127.0.0.1:{server.server_port}/index.html", False)
                    finally:
                        browser.close()
        finally:
            server.shutdown()
