"""Regression check for horizontal hatching and scalp seams in finished portraits."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]


def check(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    result = page.evaluate("""() => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 660;
        const ctx = canvas.getContext('2d', {willReadFrequently:true});
        const params = ForgeModel.clean({...ForgeModel.presets[0], hair:0, glasses:1});
        function paint(yaw, style, hair=0) {
            ForgeFinish.draw(canvas, {...params, hair}, {yaw}, style);
            return ctx.getImageData(0,0,660,660).data;
        }
        // In the short cut, hairs above and on either side of the ear
        // fall downwards. A horizontal seam reverses the gradient ratio.
        const patches = [[177,255,232,292],[332,257,390,294],[288,214,389,242]];
        const out = [];
        for(const yaw of [90,-90])for(const style of ['pencil','photo']){
            const img = paint(yaw, style);
            let across=0, along=0, pixels=0, bright=0;
            for(const [x0,y0,x1,y1] of patches){
                for(let y=y0; y<y1; y++)for(let x=x0; x<x1; x++){
                    const i=4*(y*660+(yaw>0?x:659-x))+1;
                    across+=Math.abs(img[i+4]-img[i]);
                    along+=Math.abs(img[i+4*660]-img[i]);
                    pixels++;
                }
            }
            // Look separately for a streak of white pencil along the part.
            for(let y=165;y<230;y++)for(let x=230;x<355;x++){
                const i=4*(y*660+(yaw>0?x:659-x))+1;
                if(img[i]>175)bright++;
            }
            out.push({yaw,style,detail:across/pixels,ratio:across/(along||1),bright});
        }
        // A prior render with another silhouette must leave no old scalp
        // highlights or direction vectors in the shared rendering buffers.
        const before=paint(90,'pencil');
        paint(0,'photo',4);
        const after=paint(90,'pencil');
        return {out, stable:before.every((v,i)=>v===after[i])};
    }""")
    assert not errors, errors
    print(result)
    for patch in result["out"]:
        assert patch["detail"] > 2, patch  # A flat blur should not pass.
        assert patch["ratio"] > 1.05, patch
        assert patch["bright"] < 12, patch
    assert result["stable"]
    print("PASS hair flow, both profiles and finishes")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            check(browser.new_page(offline=True), (ROOT / "index.html").as_uri())
        finally:
            browser.close()
