# launchpad-mall

A working launchpad on Raydium LaunchLab, built out of MOAT, ready to rebrand. `/setup` creates the project's own LaunchLab platform with one approval in Phantom, `/launch` creates the coin, its pool and the dev buy in one signature, and explore, the coin pages, the treasury and the docs read the chain.

Out of the box it is MOAT (it launched its first coin through its own platform on 24 Nov 2026). The `/launchpad` skill turns it into a new project.

## What changes per project

| File | What |
| --- | --- |
| `shared/brand.ts` | name, ticker, tagline, domain, X, fees, LP split, curve, features, hold-streak tiers |
| `src/brand/theme.ts` | theme, fonts, background, hero layout, hero visual, home sections |
| `src/brand/copy.tsx` | every text on the site (shape and limits in `src/lib/copy-types.ts`) |
| `src/brand/Mark.tsx` | the logo, drawn in code with theme colors (keep `data-mark`) |
| `src/brand/CustomVisual.tsx` | optional hero scene of the project's own |
| `public/*` | made by `scripts/brand_assets.py` |

Everything else is the engine: `api/`, `shared/curve.ts`, the pages and components. A twist the template lacks is built as a config-driven module (a route in `api/`, a home section, a `COPY.docs.extra` section) and then added back here.

`examples/moat/` keeps MOAT's brand files and images as the reference. `examples/themes.png` shows every theme.

## Looks

Calm and premium, after Halcyon, Leyora, NullSwap, Shade and Corpus: one accent on a near-black (or white) base, light or medium headlines, pill buttons, no neon and no glow.

- Themes (`themes.<name>`): ice (black and blue), arctic (Leyora), petrol (Halcyon), indigo (Shade), graphite (black and white), paper (white, black and blue). Spread one to change a color: `{ ...themes.ice, accent: "#7aa8ff" }`.
- Fonts: geist (DEED), grotesk (Leyora), wide (Halcyon), inter (NullSwap), manrope (Shade), serif (Corpus). bricolage is kept for MOAT only.
- Background: none, grid, dots, rings, contours (MOAT).
- Hero: split, center, board. Visual: curve (the live bonding curve), moat (MOAT's island), custom.
- Sections: strip, ledger, features, bundle (custom curve), streaks (airdrops), end.

Any URL takes `?theme=…&fonts=…&hero=…&visual=…&decor=…` to preview another look.

## Scripts

```bash
npm install
python3 scripts/preview_themes.py ice arctic graphite --fonts grotesk --visual curve   # qa/themes.png
python3 scripts/brand_assets.py   # favicon.svg, mark-512.png, apple-touch-icon.png, og.png
python3 scripts/qa.py             # type check, build, every page at 1440 and 390 with sample data, QA OK
```

`qa.py` stops on page errors, horizontal overflow, broken images, a hero headline over three lines, and anything left from MOAT in a project that isn't MOAT. The sandbox can't reach Solana, so screenshots use sample data from `scripts/_lp.py`; a grey DexScreener chart is normal.

## Deploy

1. Push to GitHub and import in Vercel (framework Vite). Connect a Blob store.
2. Environment: `RPC_URL` (a Helius key), later `PLATFORM_ADMIN`, `TOKEN_CA`, and optionally `TREASURY`, `X_URL`, `SITE_URL`.
3. Open `/api/selftest`: `results[].err` should be `null` and `curveProblems` empty.
4. Platform: a new Phantom wallet as treasury with about 0.05 SOL, open `/setup`, approve once, set `PLATFORM_ADMIN` to that wallet and redeploy. The first coin launched from `/launch` is the proof launch (`PROOF_LAUNCH`).

Vercel's Hobby plan allows 12 functions per deployment; this uses 11.
