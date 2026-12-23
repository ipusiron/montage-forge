"""Random moles and scars on the current portrait, including touch and album storage."""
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
    recipe = p.locator("#markRecipe")
    roll = p.locator("#randomMarks")
    add = p.locator("#addRandomMarks")
    marks = p.locator("#spotList")

    def settle():
        p.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))")
        assert not errors, errors
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")

    def hit(button):
        target = p.locator(button) if isinstance(button, str) else button
        target.tap() if mobile else target.click()
        settle()

    def check(total, selected):
        expect(marks.locator("option")).to_have_count(total + 1)
        expect(marks).to_have_value(str(selected))
        expect(p.locator("#markPad span")).to_be_visible()

    def image():
        return p.locator("#portrait").evaluate("c => c.toDataURL()")

    def export(save=False):
        hit("#quickSave")
        with p.expect_download() as download:
            p.click("#json")
        record = json.loads(download.value.path().read_bytes())
        hit("#commit" if save else "#close")
        return record

    hit('[data-angle="0"]')
    hit('[data-sculpt-mode="marks"]')
    expect(add).to_be_hidden()
    if mobile:
        recipe.select_option("trio")
        hit(roll)
        check(3, 0)
        expect(p.locator('#markPad i:visible')).to_have_count(2)
        for target in (recipe, roll, add):
            box = target.bounding_box()
            assert min(box["width"], box["height"]) >= 44, box
        hit(roll)
        check(3, 0)
        for n in (6, 9):
            hit(add)
            check(n, n - 3)
        recipe.select_option("pair")
        hit(add)
        check(11, 9)
        expect(add).to_be_disabled()
        recipe.select_option("mole")
        hit(add)
        check(12, 11)
        expect(add).to_be_disabled()
        hit(roll)  # Replacing the last mole still fits.
        check(12, 11)
        recipe.select_option("pair")
        expect(roll).to_be_disabled()
        expect(add).to_be_disabled()
        check(12, 11)
    else:
        box = p.locator("#portrait").bounding_box()
        p.mouse.click(box["x"] + .375 * box["width"], box["y"] + .60 * box["height"])
        settle()
        check(1, 0)
        original = export()["params"]
        manual = original.pop("spots")
        assert manual[0]["type"] == 0
        recipe.select_option("auto")
        hit(roll)
        expect(marks).to_have_value("1")
        recipe.select_option("both")
        hit(roll)
        check(3, 1)
        first = image()
        hit(roll)
        check(3, 1)
        second = image()
        assert first != second
        guide = p.locator('#markPad i:visible')
        expect(guide).to_have_count(1)
        box = guide.bounding_box()
        p.mouse.click(box['x'] + box['width']/2, box['y'] + box['height']/2)
        settle()
        check(3, 2)
        assert image() == second
        pair = export()
        prefix = pair["params"]["spots"]
        assert prefix[:1] == manual and sorted(s["type"] for s in prefix[1:]) == [0, 1]
        recipe.select_option("scar")
        hit(add)
        check(4, 3)
        expect(p.locator("#scarTools")).to_be_visible()
        width = p.locator('[data-spot-value="size"]')
        width.press("Home" if width.input_value() == "8" else "End")
        settle()
        expect(add).to_be_hidden()
        expect(p.locator('#markPad i:visible')).to_have_count(0)
        edited = image()
        recipe.select_option("pair")
        hit(roll)
        check(6, 4)
        final = image()
        assert final != edited
        hit("#undo")
        assert image() == edited
        hit("#redo")
        assert image() == final
        hit('[data-angle="180"]')
        if roll.is_enabled():
            hit(roll)
        hit('[data-angle="0"]')
        assert image() == final
        record = export(save=True)
        saved = p.evaluate("JSON.parse(localStorage.getItem('montage-forge.portraits.v1'))[0]")
        assert saved["params"] == record["params"] and saved["spotPaths"] == record["spotPaths"]
        spots = record["params"].pop("spots")
        assert record["params"] == original and spots[:3] == prefix
        assert [s["type"] for s in spots[3:]] == [1, 0, 0]
        assert record["spotPaths"][:3] == pair["spotPaths"]
        for spot, path in zip(spots, record["spotPaths"], strict=True):
            if spot["type"] == 1:
                assert 2 <= len(path) <= 80
                assert path[len(path) // 2] == [spot[k] for k in ("x", "y", "z")]
            else:
                assert path is None
        p.reload()
        hit('[data-page="3"]')
        hit(".entryActions button:first-child")
        hit('[data-angle="0"]')
        hit('[data-sculpt-mode="marks"]')
        expect(add).to_be_hidden()
        assert image() == final
    p.close()
    print("PASS random marks", browser.browser_type.name, size["width"], flush=True)


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as w:
            for which in sys.argv[1:] or ["chromium", "webkit", "firefox"]:
                b = getattr(w, which).launch()
                try:
                    exercise(b, (ROOT / "index.html").as_uri(), False)
                    exercise(b, f"http://127.0.0.1:{server.server_port}/index.html", True)
                finally:
                    b.close()
    finally:
        server.shutdown()
        server.server_close()
