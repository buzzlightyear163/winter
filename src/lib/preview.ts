// The look in use: src/brand/theme.ts, unless the URL asks for something else (?theme=…&fonts=…&hero=…&visual=…&decor=…).
// Only the look can be overridden this way, never the economics.

import { DECOR, FONTS, LAYOUT, THEME, type Layout } from "../brand/theme";
import { themes, type Decor, type Theme } from "./themes";
import { FONT_SETS, type FontSet } from "./fonts";

const q = typeof window === "undefined" ? new URLSearchParams() : new URLSearchParams(window.location.search);
const pick = <T extends string>(key: string, ok: readonly string[], fallback: T): T => {
  const v = q.get(key);
  return v && ok.includes(v) ? (v as T) : fallback;
};

export const ACTIVE_THEME: Theme = (themes as Record<string, Theme>)[q.get("theme") || ""] ?? THEME;
export const ACTIVE_FONTS: FontSet = pick<FontSet>("fonts", Object.keys(FONT_SETS), FONTS);
export const ACTIVE_DECOR: Decor = pick<Decor>("decor", ["contours", "rings", "grid", "dots", "none"], DECOR);
export const ACTIVE_LAYOUT: Layout = {
  ...LAYOUT,
  hero: pick<Layout["hero"]>("hero", ["split", "center", "board"], LAYOUT.hero),
  visual: pick<Layout["visual"]>("visual", ["curve", "moat", "custom"], LAYOUT.visual),
};
// ?shot=1 freezes animations at a pleasing frame (screenshots, og card).
export const SHOT = q.has("shot");
