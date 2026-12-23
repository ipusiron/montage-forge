"""Check the exposed fringe and the hairline on the actual transparent 3D canvas."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]


def check(page):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((ROOT / "index.html").as_uri())
    metrics = page.evaluate("""() => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 680;
        const ctx = canvas.getContext('2d', {willReadFrequently:true});
        function paint(hair, yaw, hairGrey=1) {
            const p = ForgeModel.clean({...ForgeModel.presets[0], hair, hairGrey, glasses:0});
            Forge3D.draw(canvas, p, {yaw});
            return ctx.getImageData(0,0,680,680).data;
        }
        const bob = paint(7,-12);
        // The lining used to end as a solid dark rectangle beside the jaw.
        // At the same height, some skin or background should show through.
        let soft=0;
        for(let y=476;y<512;y++)for(let x=190;x<207;x++) {
            const i=4*(680*y+x);
            if (bob[i+3]<200 || bob[i]>87) soft++;
        }
        const streak = paint(7,-12,8);
        let silver=0;
        for(let y=110;y<231;y++)for(let x=180;x<368;x++) {
            const i=4*(680*y+x);
            if(streak[i]>bob[i]+26) silver++;
        }
        const pony = paint(10,90);
        // Look for a transparent gap inside the hairline, excluding the
        // partly covered fine strands along the outside of the profile.
        let gaps=0;
        for(let y=137;y<171;y++)for(let x=465;x<487;x++) {
            if (pony[4*(680*y+x)+3]<100) gaps++;
        }
        const again = paint(7,-12);
        return {soft,silver,gaps,stable:bob.every((value,i)=>value===again[i])};
    }""")
    print(metrics)
    assert not errors, errors
    assert metrics["stable"], metrics
    assert metrics["soft"] > 75, metrics
    assert metrics["silver"] > 250, metrics
    assert metrics["gaps"] < 5, metrics


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            check(browser.new_page(offline=True))
        finally:
            browser.close()
