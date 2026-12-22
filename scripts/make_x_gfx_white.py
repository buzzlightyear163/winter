"""WINTER pfp options + X banner, rendered with Playwright from SVG/HTML."""
import json, math, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "/home/claude/winter/grafik")
OUT.mkdir(parents=True, exist_ok=True)
NM = Path("/home/claude/winter/node_modules")
FONTS = f"""
@font-face{{font-family:Geist;src:url(file://{NM}/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2);font-weight:100 900}}
@font-face{{font-family:GeistMono;src:url(file://{NM}/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2);font-weight:100 900}}
@font-face{{font-family:Serif;font-style:italic;src:url(file://{NM}/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2)}}
"""

# ---- the logo mark (same geometry as src/brand/Mark.tsx), 64x64 space
ARMS = [math.radians(k * 60 - 90) for k in range(6)]
def P(r, a): return f"{32 + r*math.cos(a):.2f} {32 + r*math.sin(a):.2f}"
def crystal():
    d = ""
    for a in ARMS:
        at, ln = 17, 9
        bx, by = 32 + at*math.cos(a), 32 + at*math.sin(a)
        d += f"M{P(8,a)}L{P(29,a)}"
        for b in (a + math.pi/3, a - math.pi/3):
            d += f"M{P(at,a)}L{bx+ln*math.cos(b):.2f} {by+ln*math.sin(b):.2f}"
    return d
CRYSTAL = crystal()
HEX = "M" + "L".join(P(8.2, a + math.pi/6) for a in ARMS) + "Z"



# ---- faceted crystal (same silhouette as the logo: spine + one V per arm + hex plate)
def _shade(nx, ny, lo, hi, L=(-0.62, -0.78)):
    t = 0.5 + 0.5 * (nx * L[0] + ny * L[1])
    t = max(0, min(1, t)) ** 1.15
    lo = [int(lo[i:i+2], 16) for i in (1, 3, 5)]; hi = [int(hi[i:i+2], 16) for i in (1, 3, 5)]
    return "#%02x%02x%02x" % tuple(round(lo[i] + (hi[i] - lo[i]) * t) for i in range(3))

def _blade(ax, ay, bx, by, w, lo, hi):
    dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy); dx, dy = dx / L, dy / L
    nx, ny = -dy, dx
    sh = 1.7 * w
    sx, sy = bx - dx * sh, by - dy * sh
    p = lambda *pts: " ".join(f"{x:.3f},{y:.3f}" for x, y in pts)
    left = p((ax, ay), (ax + nx * w, ay + ny * w), (sx + nx * w, sy + ny * w), (bx, by))
    right = p((ax, ay), (bx, by), (sx - nx * w, sy - ny * w), (ax - nx * w, ay - ny * w))
    return (f'<polygon points="{left}" fill="{_shade(nx, ny, lo, hi)}"/>'
            f'<polygon points="{right}" fill="{_shade(-nx, -ny, lo, hi)}"/>')

def faceted(lo, hi, core_lo, core_hi, edge="#ffffff", edge_op=0.0):
    out = []
    for a in ARMS:
        ca, sa = math.cos(a), math.sin(a)
        out.append(_blade(32 + 5 * ca, 32 + 5 * sa, 32 + 29.5 * ca, 32 + 29.5 * sa, 2.55, lo, hi))
        bx, by = 32 + 17 * ca, 32 + 17 * sa
        for b in (a + math.pi / 3, a - math.pi / 3):
            out.append(_blade(bx, by, bx + 10 * math.cos(b), by + 10 * math.sin(b), 1.75, lo, hi))
    # hex plate: 6 facets from the centre, plus a raised inner hex
    R, r = 8.6, 4.2
    for k in range(6):
        a1, a2 = ARMS[k] + math.pi / 6, ARMS[(k + 1) % 6] + math.pi / 6
        m = (a1 + a2) / 2 if k < 5 else (a1 + a2 + 2 * math.pi) / 2
        pts = [(32 + R * math.cos(a1), 32 + R * math.sin(a1)), (32 + R * math.cos(a2), 32 + R * math.sin(a2)),
               (32 + r * math.cos(a2), 32 + r * math.sin(a2)), (32 + r * math.cos(a1), 32 + r * math.sin(a1))]
        out.append(f'<polygon points="{" ".join(f"{x:.3f},{y:.3f}" for x, y in pts)}" fill="{_shade(math.cos(m), math.sin(m), core_lo, core_hi)}"/>')
    inner = " ".join(f"{32 + r * math.cos(a + math.pi / 6):.3f},{32 + r * math.sin(a + math.pi / 6):.3f}" for a in ARMS)
    out.append(f'<polygon points="{inner}" fill="{_shade(-0.3, -0.4, core_lo, core_hi)}"/>')
    if edge_op:
        out.append(f'<path d="{CRYSTAL}" stroke="{edge}" stroke-opacity="{edge_op}" stroke-width=".25" fill="none"/>')
    return "".join(out)

SHADOW = """<filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="{b}"/><feOffset dx="{dx}" dy="{dy}"/><feFlood flood-color="{c}" flood-opacity="{o}"/><feComposite operator="in" in2="SourceAlpha"/><feComposite operator="in" in2="SourceAlpha"/></filter>"""

def drop(b, dx, dy, c, o):
    return f"""<filter id="sh" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceAlpha" stdDeviation="{b}" result="g"/><feOffset in="g" dx="{dx}" dy="{dy}" result="o"/>
<feFlood flood-color="{c}" flood-opacity="{o}"/><feComposite in2="o" operator="in" result="s"/>
<feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge></filter>"""


def pfp_svg(kind):
    if kind == "a":  # white ice crystal on bright frost blue
        defs = """<radialGradient id="bg" cx="32%" cy="24%" r="95%"><stop offset="0" stop-color="#5fabf5"/><stop offset=".5" stop-color="#2a7fd4"/><stop offset="1" stop-color="#1459ab"/></radialGradient>""" + drop(1.6, .8, 2.4, "#062c63", .38)
        bg = '<rect width="100" height="100" fill="url(#bg)"/>'
        mark = faceted("#a9c8ea", "#ffffff", "#9dbfe6", "#ffffff")
    elif kind == "b":  # frost-blue crystal on the site's paper
        defs = """<radialGradient id="bg" cx="40%" cy="30%" r="85%"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e4e9f0"/></radialGradient>
<pattern id="grid" width="6.25" height="6.25" patternUnits="userSpaceOnUse"><path d="M6.25 0H0V6.25" fill="none" stroke="#0c1117" stroke-opacity=".07" stroke-width=".16"/></pattern>""" + drop(1.8, .9, 2.6, "#0c1117", .22)
        bg = '<rect width="100" height="100" fill="url(#bg)"/><rect width="100" height="100" fill="url(#grid)"/>'
        mark = faceted("#14509c", "#6fb6fb", "#0c1117", "#3b4a5e")
    elif kind in ("w", "w2"):  # frost-blue crystal on plain white
        defs = drop(1.8, .8, 2.4, "#1d5fae", .22)
        bg = '<rect width="100" height="100" fill="#ffffff"/>'
        core = ("#1a5cb0", "#8cc6ff") if kind == "w" else ("#0c1117", "#3b4a5e")
        mark = faceted("#1a5cb0", "#7cbcfb", *core)
    else:  # glass ice on near-black, soft glow
        defs = """<radialGradient id="bg" cx="50%" cy="46%" r="75%"><stop offset="0" stop-color="#14304f"/><stop offset=".6" stop-color="#0a1522"/><stop offset="1" stop-color="#060a10"/></radialGradient>
<radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#7cc4ff" stop-opacity=".45"/><stop offset="1" stop-color="#7cc4ff" stop-opacity="0"/></radialGradient>
<filter id="bl" filterUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="140"><feGaussianBlur stdDeviation="3"/></filter>""" + drop(2.2, 0, 2.0, "#000", .55)
        bg = """<rect width="100" height="100" fill="url(#bg)"/><circle cx="50" cy="50" r="44" fill="url(#glow)"/>
<path d="M-20 80 C 20 62, 50 96, 120 66" stroke="#4fd1c5" stroke-opacity=".16" stroke-width="10" fill="none" filter="url(#bl)"/>"""
        mark = f'<path d="{CRYSTAL}" stroke="#8fd0ff" stroke-opacity=".5" stroke-width="6" stroke-linecap="round" fill="none" filter="url(#bl)"/>' + faceted("#3f86cf", "#f4fbff", "#5aa0e0", "#ffffff")
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="1000" height="1000">
<defs>{defs}</defs>{bg}
<g transform="translate(11.6 11.6) scale(1.2)" filter="url(#sh)">{mark}</g></svg>"""


# ---- banner: a specimen sheet of per-coin crystals (not the logo) + headline
def banner_html(crys):
    cards = ""
    for i, c in enumerate(crys[:4]):
        plates = ('<path d="' + c['plates'] + '" class="pl"/>') if c.get('plates') else ''
        cards += f"""<div class="card c{i}">
  <div class="cl"><span>FIG. 0{i+1}</span><span class="ok">Q-SAFE</span></div>
  <svg viewBox="-108 -108 216 216"><path d="{c['lines']}" class="ln"/>{plates}<path d="{c['core']}" class="co"/></svg>
  <div class="ch"><span>ML-DSA-44</span><span class="tick">✓</span></div>
</div>"""
    return f"""<!doctype html><html><head><style>{FONTS}
*{{margin:0;box-sizing:border-box}}
body{{width:1500px;height:500px;overflow:hidden;background:#f3f5f7;font-family:Geist;color:#0c1117;position:relative}}
.grid{{position:absolute;inset:0;background-image:linear-gradient(#0c11170f 1px,transparent 1px),linear-gradient(90deg,#0c11170f 1px,transparent 1px);background-size:50px 50px}}
.fade{{position:absolute;inset:0;background:radial-gradient(90% 110% at 0% 100%,#f3f5f7 35%,#f3f5f700 75%)}}
.top{{position:absolute;left:64px;top:46px;width:620px}}
.eyebrow{{font-family:GeistMono;font-size:15px;letter-spacing:.14em;text-transform:uppercase;color:#5b6675;display:flex;gap:14px;align-items:center}}
.live{{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:99px;background:#fff;border:1px solid #0c111718;color:#0c1117;letter-spacing:.08em}}
.live i{{width:8px;height:8px;border-radius:50%;background:#2a7fd4;box-shadow:0 0 0 4px #2a7fd422}}
h1{{font-weight:450;font-size:68px;line-height:.98;letter-spacing:-.035em;margin-top:18px}}
h1 em{{font-family:Serif;font-style:italic;font-weight:400;color:#2a7fd4;letter-spacing:-.01em;font-size:1.06em}}
.chips{{display:flex;gap:10px;margin-top:20px}}
.chip{{font-family:GeistMono;font-size:14px;padding:7px 12px;border-radius:8px;background:#fff;border:1px solid #0c111716;color:#2b3542}}
.chip b{{color:#2a7fd4;font-weight:500}}
.sheet{{position:absolute;right:60px;top:58px;width:748px;height:380px}}
.card{{position:absolute;width:172px;height:236px;background:#fff;border:1px solid #0c111714;border-radius:14px;box-shadow:0 24px 40px -26px #0c111748;padding:14px 14px 12px}}
.card svg{{width:144px;height:144px;display:block;margin:14px auto 12px}}
.cl,.ch{{display:flex;justify-content:space-between;font-family:GeistMono;font-size:11px;letter-spacing:.1em;color:#5b6675}}
.ch{{border-top:1px dashed #0c111720;padding-top:9px}}
.ok,.tick{{color:#2a7fd4}}
.ln{{fill:none;stroke:#2a7fd4;stroke-width:6;stroke-linecap:round}}
.pl{{fill:#2a7fd41a;stroke:#2a7fd4;stroke-width:2.5}}
.co{{fill:#0c1117}}
.c0{{left:0;top:118px}} .c1{{left:192px;top:46px}} .c2{{left:384px;top:132px}} .c3{{left:576px;top:28px}}
.url{{position:absolute;right:64px;bottom:22px;font-family:GeistMono;font-size:14px;color:#5b6675;letter-spacing:.06em}}
</style></head><body>
<div class="grid"></div><div class="fade"></div>
<div class="top">
  <div class="eyebrow"><span class="live"><i></i>LIVE</span><span>Raydium LaunchLab</span></div>
  <h1>Every launch,<br><em>quantum-safe.</em></h1>
  <div class="chips"><span class="chip"><b>ML-DSA-44</b> · FIPS 204</span><span class="chip"><b>Winternitz</b> · Keccak-256</span></div>
</div>
<div class="sheet">{cards}</div>
<div class="url">launchwinter.xyz</div>
</body></html>"""


def main():
    crys = json.load(open("/home/claude/scratch/gfx/crystals.json"))
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        pg = br.new_page(viewport={"width": 1000, "height": 1000})
        for k in ["w", "w2"]:
            pg.set_content(f"<html><body style='margin:0'>{pfp_svg(k)}</body></html>")
            pg.wait_for_timeout(150)
            pg.screenshot(path=str(OUT / f"pfp-{k}.png"), clip={"x": 0, "y": 0, "width": 1000, "height": 1000})
        br.close(); return
        pg = br.new_page(viewport={"width": 1500, "height": 500})
        Path("/home/claude/scratch/gfx/banner.html").write_text(banner_html(crys))
        pg.goto("file:///home/claude/scratch/gfx/banner.html")
        pg.wait_for_timeout(400)
        pg.screenshot(path=str(OUT / "banner.png"))
        br.close()


if __name__ == "__main__":
    main()
