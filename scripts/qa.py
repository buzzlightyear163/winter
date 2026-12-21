# Builds the site, screenshots every page (desktop 1440 and mobile 390) with sample data into qa/, and stops on problems.
#   python3 scripts/qa.py            all pages
#   python3 scripts/qa.py / /launch  only these
# Prints QA OK when everything passes. Copy limits and config warnings are listed but don't stop it.
import hashlib, json, os, re, subprocess, sys

sys.path.insert(0, os.path.dirname(__file__))
import _lp
from playwright.sync_api import sync_playwright

ROOT = _lp.ROOT
PORT = 4199
MOAT_PROOF = "Gp6PfchtM6RbeA5kWfz6iR5znxDYCKsFJxZUDjcJXQDD"
MOAT_CA = "FNFFZDrPcQ9kYn5cZ3mxjPQNY2F5RNu9oyLTJZgbbyuo"


def run(cmd):
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    return r.returncode, (r.stdout + r.stderr).strip()


def md5(path):
    with open(path, "rb") as f:
        return hashlib.md5(f.read()).hexdigest()


def leftovers(b):
    """What is still MOAT's in a project that isn't MOAT."""
    out = []
    if b["name"].upper() == "MOAT":
        return out
    if b["proof"] == MOAT_PROOF:
        out.append("shared/brand.ts: PROOF_LAUNCH is still MOAT's proof coin. Set it to \"\" until this project's first launch.")
    if b["ca"] == MOAT_CA:
        out.append("shared/brand.ts: BRAND.ca is still the $MOAT token.")
    if "moat" in b["domain"].lower() or "moat" in b["x"].lower():
        out.append("shared/brand.ts: domain or X handle is still MOAT's.")
    ex = os.path.join(ROOT, "examples", "moat")
    if os.path.isdir(ex):
        for mine, theirs in [("src/brand/copy.tsx", "brand/copy.tsx"), ("src/brand/Mark.tsx", "brand/Mark.tsx")]:
            if os.path.exists(os.path.join(ex, theirs)) and md5(os.path.join(ROOT, mine)) == md5(os.path.join(ex, theirs)):
                out.append(f"{mine} is still MOAT's. Write this project's own.")
        for f in ["og.png", "favicon.svg", "mark-512.png", "apple-touch-icon.png"]:
            a, m = os.path.join(ROOT, "public", f), os.path.join(ex, "public", f)
            if os.path.exists(a) and os.path.exists(m) and md5(a) == md5(m):
                out.append(f"public/{f} is still MOAT's. Run python3 scripts/brand_assets.py.")
    return out


def main():
    b = _lp.brand()
    lay = _lp.layout()
    problems, warnings = [], []

    print("Type check…")
    for cfg in ["tsconfig.json", "api/tsconfig.json"]:
        code, out = run(["npx", "tsc", "-p", cfg, "--noEmit"])
        if code:
            print(out[:4000])
            sys.exit(f"QA stopped: TypeScript errors in {cfg}.")
    print("Build…")
    code, out = run(["npx", "vite", "build"])
    if code:
        print(out[-4000:])
        sys.exit("QA stopped: the build failed.")

    # config warnings from the engine itself
    code, out = run(["node", "-e", "require('esbuild').build({entryPoints:['shared/curve.ts'],bundle:true,platform:'node',format:'cjs',write:false}).then(r=>{const m={exports:{}};new Function('module','exports','require',r.outputFiles[0].text)(m,m.exports,require);console.log(JSON.stringify(m.exports.curveProblems()))})"])
    try:
        warnings += [f"curve: {p}" for p in json.loads(out.splitlines()[-1])]
    except Exception:
        warnings.append("Could not read curveProblems().")
    if b["name"].upper() != "MOAT" and lay["visual"] == "moat":
        warnings.append("LAYOUT.visual is MOAT's island scene. Use curve or a custom scene for this project.")
    problems += leftovers(b)

    mint = _lp.sample_mint(b)
    pages = sys.argv[1:] or ["/", "/launch", "/live", f"/c/{mint}", "/rewards", "/docs", "/setup"]
    server = _lp.serve(PORT, "preview")
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch()
            for vw, vh, tag in [(1440, 900, "desktop"), (390, 844, "mobile")]:
                ctx = br.new_context(viewport={"width": vw, "height": vh}, device_scale_factor=2 if tag == "mobile" else 1)
                page = ctx.new_page()
                errs = []
                page.on("pageerror", lambda e: errs.append(str(e)[:300]))
                page.route("**/api/**", _lp.api_router(b))
                for path in pages:
                    errs.clear()
                    page.goto(f"http://localhost:{PORT}{path}?shot=1", wait_until="networkidle")
                    page.wait_for_timeout(1800)
                    name = "coin" if path.startswith("/c/") else (path.strip("/").replace("/", "-") or "home")
                    page.screenshot(path=os.path.join(_lp.QA, f"{name}-{tag}.png"))
                    page.screenshot(path=os.path.join(_lp.QA, f"{name}-{tag}-full.png"), full_page=True)
                    where = f"{path} ({tag})"
                    for e in errs:
                        problems.append(f"{where}: page error: {e}")
                    ow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
                    if ow > 1:
                        problems.append(f"{where}: horizontal overflow of {ow}px")
                    broken = page.evaluate("[...document.images].filter(i => i.complete && i.naturalWidth === 0 && !/dexscreener/.test(i.src)).map(i => i.src.slice(0, 80))")
                    for s in broken:
                        problems.append(f"{where}: broken image {s}")
                    if path == "/":
                        lines = page.evaluate(
                            "(() => { const h = document.querySelector('.h-display'); if (!h) return 0; const lh = parseFloat(getComputedStyle(h).lineHeight); return Math.round(h.getBoundingClientRect().height / lh); })()"
                        )
                        if lines > 3:
                            problems.append(f"{where}: the hero headline runs {lines} lines. Keep it to two (≤13 characters a line, 11 with the wide fonts).")
                        elif lines == 3:
                            warnings.append(f"{where}: the hero headline runs 3 lines. Two is the target.")
                    if b["name"].upper() != "MOAT":
                        text = page.evaluate("document.body.innerText")
                        hit = re.findall(r".{0,30}\b(?:moat|launchmoat)\b.{0,30}", text, re.I)
                        for h in hit[:3]:
                            problems.append(f"{where}: MOAT text left: “{h.strip()}”")
                        html = page.content()
                        if MOAT_PROOF in html or MOAT_CA in html:
                            problems.append(f"{where}: MOAT's proof coin or CA is on the page.")
                    if tag == "desktop":
                        # copy limits, read from the page
                        lim = page.evaluate(
                            """(() => {
                              const t = (s) => [...document.querySelectorAll(s)].map(e => e.innerText.trim());
                              return { lead: t('.hero .lead'), btn: t('.hero-cta a, .endcta a'), hpage: t('.h-page'),
                                       bad: t('.ledger-bad'), good: t('.ledger-good'), tag: t('.ledger-tag'), ft: t('.feat h3'), fp: t('.feat p') };
                            })()"""
                        )
                        for k, mx, label in [("lead", 220, "hero lead"), ("btn", 20, "button"), ("hpage", 34, "page headline"), ("bad", 45, "ledger bad"), ("tag", 22, "ledger tag"), ("ft", 28, "feature title"), ("fp", 110, "feature text")]:
                            for v in lim.get(k, []):
                                if len(v) > mx:
                                    warnings.append(f"{where}: {label} is {len(v)} characters (limit {mx}): “{v[:60]}…”")
                        for g, tg in zip(lim.get("good", []), lim.get("tag", [])):
                            if len(g) - len(tg) > 122:
                                warnings.append(f"{where}: ledger good is {len(g) - len(tg)} characters (limit 120).")
                ctx.close()
            br.close()
    finally:
        _lp.stop(server)

    for w in dict.fromkeys(warnings):
        print("warning:", w)
    if problems:
        for p in dict.fromkeys(problems):
            print("PROBLEM:", p)
        sys.exit(f"QA found {len(set(problems))} problem(s). Fix and run again.")
    print("QA OK · screenshots in qa/")


if __name__ == "__main__":
    main()
