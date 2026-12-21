# The first screen in a few looks, side by side, for picking a theme before the rest is built.
#   python3 scripts/preview_themes.py ice arctic graphite --hero split --visual curve [--fonts grotesk] [--decor none]
#   python3 scripts/preview_themes.py --all          every theme into examples/themes.png
# Writes qa/themes.png (the first theme is your pick and gets the label "pick").
import argparse, os, sys

sys.path.insert(0, os.path.dirname(__file__))
import _lp
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

ALL = ["ice", "arctic", "petrol", "indigo", "graphite", "paper", "frost"]
PORT = 5207


def font(size):
    for f in ["/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf"]:
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("themes", nargs="*")
    ap.add_argument("--hero")
    ap.add_argument("--visual")
    ap.add_argument("--fonts")
    ap.add_argument("--decor")
    ap.add_argument("--all", action="store_true")
    a = ap.parse_args()
    lay = _lp.layout()
    themes = ALL if a.all else (a.themes or [lay["theme"]])
    bad = [t for t in themes if t not in ALL]
    if bad:
        sys.exit(f"Unknown theme: {', '.join(bad)}. Pick from {', '.join(ALL)}.")
    q = {"hero": a.hero or lay["hero"], "visual": a.visual or lay["visual"], "fonts": a.fonts or lay["fonts"], "decor": a.decor or lay["decor"]}
    b = _lp.brand()
    tiles = []
    server = _lp.serve(PORT)
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch()
            page = br.new_page(viewport={"width": 1440, "height": 900})
            page.route("**/api/**", _lp.api_router(b))
            for t in themes:
                qs = "&".join(f"{k}={v}" for k, v in {**q, "theme": t}.items())
                page.goto(f"http://localhost:{PORT}/?shot=1&{qs}", wait_until="networkidle")
                page.wait_for_timeout(1800)
                path = os.path.join(_lp.QA, f"theme-{t}.png")
                page.screenshot(path=path)
                tiles.append((t, path))
            br.close()
    finally:
        _lp.stop(server)

    tw, th = 720, 450
    cols = 3 if a.all else min(3, len(tiles))
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tw + (cols + 1) * 16, rows * (th + 44) + 16), (14, 14, 16))
    d = ImageDraw.Draw(sheet)
    f = font(20)
    for i, (t, path) in enumerate(tiles):
        im = Image.open(path).convert("RGB").resize((tw, th), Image.LANCZOS)
        x = 16 + (i % cols) * (tw + 16)
        y = 16 + (i // cols) * (th + 44)
        sheet.paste(im, (x, y))
        label = t if a.all or i else f"{t}  ·  pick"
        d.text((x + 2, y + th + 10), f"{label}   {q['fonts']} · {q['hero']} · {q['visual']}", fill=(220, 220, 225), font=f)
    out = os.path.join(_lp.ROOT, "examples", "themes.png") if a.all else os.path.join(_lp.QA, "themes.png")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    sheet.save(out, optimize=True)
    print(out)


if __name__ == "__main__":
    main()
