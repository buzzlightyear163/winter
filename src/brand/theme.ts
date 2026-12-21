// How this launchpad looks. Change the theme, the fonts, the background and the home page layout here.
// Previews: add ?theme=arctic&fonts=wide&hero=center&visual=curve&decor=none to any URL (scripts/preview_themes.py does this).

import { themes, type Decor, type Theme } from "../lib/themes";
import type { FontSet } from "../lib/fonts";

// ice · arctic · petrol · indigo · graphite · paper · frost (cool paper white, ink, glacier blue)
// Or a preset with a few colors changed: { ...themes.ice, accent: "#7aa8ff" }
export const THEME: Theme = themes.frost;

// geist · grotesk · wide · inter · manrope · serif · editorial (Geist with one Instrument Serif italic word) · bricolage (MOAT only)
export const FONTS: FontSet = "editorial";

// The page background pattern: none · grid · dots · rings · contours (MOAT). Keep it faint or none
export const DECOR: Decor = "grid";

export const LAYOUT: Layout = {
  // split: text left, visual right · center: big centered headline, visual wide below · board: headline and a live coin board
  hero: "split",
  // curve: the real bonding curve with live coins on it · moat: MOAT's 3D island · custom: src/brand/CustomVisual.tsx
  visual: "custom",
  // Home sections in order: strip · ledger · features · bundle (needs a custom curve) · streaks (needs airdrops) · brand (src/brand/Sections.tsx) · end
  sections: ["strip", "ledger", "brand", "features", "end"],
};

export type Layout = {
  hero: "split" | "center" | "board";
  visual: "curve" | "moat" | "custom";
  sections: ("strip" | "ledger" | "features" | "bundle" | "streaks" | "brand" | "end")[];
};
