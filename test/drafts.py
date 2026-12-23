"""Undo, previous-face swap and private local drafts. Run python test/drafts.py [chromium|webkit|firefox]."""
import json
import sys
from threading import Thread
sys.dont_write_bytecode = True
from browser import Handler, ROOT, ThreadingHTTPServer, sync_playwright, expect


def check(browser, url, width, lang):
    touch = width == 320
    p = browser.new_page(viewport={"width": width, "height": 800}, locale=lang,
                         has_touch=touch, reduced_motion="reduce")
    p.set_default_timeout(20000)
    hit = p.tap if touch else p.click
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

    def face():
        hit('[data-angle="0"]')
        p.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
        assert not errors, errors
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        return p.locator("#portrait").evaluate("c=>c.toDataURL()")

    def draft():
        return p.evaluate("localStorage.getItem('montage-forge.draft.v1')")

    def toggle():
        hit("#help")
        hit("#draftToggle")
        hit("#close")

    def check_imports(on):
        message = ("自動保存されます" if on else "自動保存はオフ") if lang == "ja" else (
            "autosaves the face" if on else "Autosave is off")
        for key in ("Photo", "Scan"):
            hit("#from" + key)
            notice = p.locator("#" + key.lower() + "Privacy")
            expect(notice).to_be_visible()
            expect(notice).to_contain_text(message)
            choose = p.locator("#" + key.lower() + "Choose")
            expect(choose).to_have_attribute("aria-describedby", key.lower() + "Privacy")
            assert notice.bounding_box()["y"] < choose.bounding_box()["y"]
            assert p.locator("dialog").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
            if key == "Photo":
                hit("#photoSample")
                expect(p.locator("#applyPolicy")).to_contain_text(message)
                expect(p.locator("#photoApply")).to_be_enabled()
            hit("#close")

    p.goto(url + "?lang=" + lang)
    initial = face()
    check_imports(True)
    if p.locator('#autosaveMode').is_visible():
        hit('#autosaveMode')
        expect(p.locator('#draftToggle')).to_be_visible()
        hit('#close')
    assert draft() is None
    for switch in ['[data-preset="1"]', "#mix"]:
        hit(switch)
        expect(p.locator("#undoSwitch")).to_be_in_viewport()
        hit("#undoSwitch")
        assert face() == initial
        expect(p.locator("#redo")).to_be_enabled()
    hit("#fromPhoto")
    hit("#photoSample")
    hit("#photoFinish .importDraftOptions summary")
    hit("#photoFinish .importDraftOptions button")
    expect(p.locator('#applyPolicy')).to_contain_text('オフ' if lang=='ja' else 'Autosave is off')
    hit('#photoFinish .importEnable')
    expect(p.locator('#applyPolicy')).to_contain_text('自動保存されます' if lang=='ja' else 'autosaves the face')
    hit("#photoApply")
    expect(p.locator("#photoRef")).to_be_visible()
    expect(p.locator(".editor")).to_have_attribute("data-step", "2")
    hit("#quickSave")
    p.fill("#entryName", "fictional-name-732")
    p.fill("#entryNote", "fictional-note-732")
    hit("#commit")
    album = p.evaluate("localStorage.getItem('montage-forge.portraits.v1')")
    assert "fictional-name-732" in album and "fictional-note-732" in album
    jaw = p.locator("#val-jaw")
    jaw.press("Home" if jaw.input_value() == jaw.get_attribute("max") else "End")
    previous = face()
    hit('[data-preset="2"]')
    current = face()
    assert current != previous
    expect(p.locator("#restorePrevious canvas")).to_be_visible()
    expect(p.locator("#draftStatus")).to_be_visible()
    assert p.inner_text("#draftStatus").strip()
    p.reload()
    assert face() == current
    expect(p.locator("#undoSwitch")).to_be_hidden()
    expect(p.locator("#restorePrevious canvas")).to_be_visible()
    hit("#restorePrevious")
    assert face() == previous
    expect(p.locator("#photoRef")).to_have_count(0)
    hit("#restorePrevious")
    assert face() == current
    raw = draft()
    assert raw and all(v not in raw for v in ("fictional-name-732", "fictional-note-732",
                                              "data:image/", "blob:", "landmark", '"xyz"', '"tri"'))
    hit("#fromScan")
    hit(".importDraftOptions summary")
    assert draft() == raw
    hit(".importDraftOptions button")
    expect(p.locator(".importDraftOptions")).to_be_hidden()
    expect(p.locator("#scanPrivacy")).to_contain_text("オフ" if lang=="ja" else "Autosave is off")
    hit("#close")
    check_imports(False)
    assert json.loads(draft()) == {"version": 1, "enabled": False}
    hit('[data-preset="1"]')
    hit("#restorePrevious")
    assert face() == current and json.loads(draft()) == {"version": 1, "enabled": False}
    p.reload()
    assert face() == initial and json.loads(draft()) == {"version": 1, "enabled": False}
    hit("#fromPhoto")
    hit(".importEnable")
    expect(p.locator("#photoPrivacy")).to_contain_text("自動保存されます" if lang=="ja" else "autosaves the face")
    hit("#close")
    toggle()
    toggle()
    hit('[data-preset="2"]')
    p.reload()
    assert face() == current and draft()
    assert p.evaluate("localStorage.getItem('montage-forge.portraits.v1')") == album
    # A second tab can change the draft even while the picker is open.
    hit("#fromScan")
    p.evaluate("window.dispatchEvent(new StorageEvent('storage',{key:'montage-forge.draft.v1'}))")
    # Same value is safe. Change the stored value before the next notification.
    expect(p.locator("#scanPrivacy")).to_contain_text("自動保存されます" if lang == "ja" else "autosaves the face")
    p.evaluate("""() => {
        localStorage.removeItem('montage-forge.draft.v1');
        window.dispatchEvent(new StorageEvent('storage',{key:'montage-forge.draft.v1'}))
    }""")
    expect(p.locator("#scanPrivacy")).to_contain_text("別のタブ" if lang == "ja" else "another tab")
    hit("#close")
    p.add_init_script("""Object.defineProperty(window, "localStorage", {
        get(){throw new DOMException("Storage denied", "SecurityError")}
    })""")
    p.reload()
    hit("#fromPhoto")
    expect(p.locator("#photoPrivacy")).to_contain_text("自動保存できません" if lang == "ja" else "Storage unavailable")
    assert not errors, errors
    p.close()
    print("PASS drafts", browser.browser_type.name, width, lang, flush=True)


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
