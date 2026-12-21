# public/favicon.svg, public/mark-512.png, public/apple-touch-icon.png and public/og.png, made from
# src/brand/Mark.tsx, the theme in src/brand/theme.ts and the hero copy. Run again after changing any of them.
import os, sys, time

sys.path.insert(0, os.path.dirname(__file__))
import _lp
from playwright.sync_api import sync_playwright

PUB = os.path.join(_lp.ROOT, "public")
PORT = 5208


def main():
    b = _lp.brand()
    os.makedirs(PUB, exist_ok=True)
    server = _lp.serve(PORT)
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
            # SOL shown as SOL on the og card, not a dollar figure that goes stale
            router = _lp.api_router(b, sol_usd=0)

            pg = br.new_page(viewport={"width": 512, "height": 512})
            pg.route("**/api/**", router)
            pg.goto(f"http://localhost:{PORT}/?__brand=mark&shot=1", wait_until="networkidle")
            pg.wait_for_function("window.__markSvg !== undefined", timeout=15000)
            svg = pg.evaluate("window.__markSvg")
            if not svg or "<svg" not in svg:
                sys.exit("Could not read the mark. Is data-mark still on the <svg> in src/brand/Mark.tsx?")
            with open(os.path.join(PUB, "favicon.svg"), "w") as f:
                f.write(svg)
            pg.locator(".stage-mark").screenshot(path=os.path.join(PUB, "mark-512.png"), omit_background=True)
            pg.close()

            pg = br.new_page(viewport={"width": 180, "height": 180})
            pg.route("**/api/**", router)
            pg.goto(f"http://localhost:{PORT}/?__brand=touch&shot=1", wait_until="networkidle")
            pg.wait_for_timeout(400)
            pg.locator(".stage-touch").screenshot(path=os.path.join(PUB, "apple-touch-icon.png"))
            pg.close()

            pg = br.new_page(viewport={"width": 1200, "height": 630})
            pg.route("**/api/**", router)
            pg.goto(f"http://localhost:{PORT}/?__brand=og&shot=1", wait_until="networkidle")
            pg.wait_for_timeout(2500)
            pg.locator(".og").screenshot(path=os.path.join(PUB, "og.png"))
            pg.close()
            br.close()
    finally:
        _lp.stop(server)
    print("favicon.svg, mark-512.png, apple-touch-icon.png and og.png written to public/")


if __name__ == "__main__":
    main()
