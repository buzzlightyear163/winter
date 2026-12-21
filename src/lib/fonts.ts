// The font sets. Engine file: pick one in src/brand/theme.ts with FONTS.
// display = headlines and the wordmark, sans = body, mono = numbers and labels only.
// Premium rule from Liam's references (Halcyon, Leyora, NullSwap, Shade, Corpus): light or medium headlines,
// tight tracking, a lot of air. Never heavy 800 headlines.

import "@fontsource-variable/geist/index.css";
import "@fontsource-variable/geist-mono/index.css";

export type FontSet = "geist" | "grotesk" | "wide" | "inter" | "manrope" | "serif" | "editorial" | "bricolage";

type Spec = {
  display: string;
  sans?: string;
  mono?: string;
  weight: number; // headline weight
  tracking: string; // headline letter spacing
  stretch?: string; // headline width (Mona Sans Expanded)
  em: "normal" | "italic"; // how <em> in headlines is set
  emFamily?: string; // a second family for <em> in headlines (editorial: Geist with an Instrument Serif italic word)
  emScale?: number; // size of the <em> word against the headline
  scale?: number; // headline size against the default
  load: () => Promise<unknown>;
};

const GEIST = '"Geist Variable", system-ui, -apple-system, "Segoe UI", sans-serif';
const GEIST_MONO = '"Geist Mono Variable", ui-monospace, "SFMono-Regular", Menlo, monospace';
const PLEX_MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
const plexMono = () => Promise.all([import("@fontsource/ibm-plex-mono/400.css"), import("@fontsource/ibm-plex-mono/500.css")]);

export const FONT_SETS: Record<FontSet, Spec> = {
  // Clean and exact (DEED). The safe default.
  geist: { display: '"Geist Variable"', weight: 500, tracking: "-0.05em", em: "normal", load: async () => {} },
  // Leyora: thin, calm grotesque, Plex Mono for numbers.
  grotesk: {
    display: '"Hanken Grotesk Variable"',
    sans: '"Hanken Grotesk Variable", system-ui, sans-serif',
    mono: PLEX_MONO,
    weight: 400,
    tracking: "-0.045em",
    em: "normal",
    load: () => Promise.all([import("@fontsource-variable/hanken-grotesk/index.css"), plexMono()]),
  },
  // Halcyon: wide, light headlines (Mona Sans Expanded).
  wide: {
    display: '"Mona Sans Variable"',
    weight: 400,
    tracking: "-0.045em",
    stretch: "125%",
    em: "normal",
    scale: 0.86,
    load: () => import("@fontsource-variable/mona-sans/wdth.css"),
  },
  // NullSwap: Inter semibold, JetBrains Mono.
  inter: {
    display: '"Inter Variable"',
    sans: '"Inter Variable", system-ui, sans-serif',
    mono: '"JetBrains Mono Variable", ui-monospace, Menlo, monospace',
    weight: 600,
    tracking: "-0.045em",
    em: "normal",
    load: () => Promise.all([import("@fontsource-variable/inter/index.css"), import("@fontsource-variable/jetbrains-mono/index.css")]),
  },
  // Shade: Manrope semibold, Plex Mono.
  manrope: {
    display: '"Manrope Variable"',
    sans: '"Manrope Variable", system-ui, sans-serif',
    mono: PLEX_MONO,
    weight: 600,
    tracking: "-0.04em",
    em: "normal",
    load: () => Promise.all([import("@fontsource-variable/manrope/index.css"), plexMono()]),
  },
  // Corpus: editorial serif with an italic <em>, Plex Sans body.
  serif: {
    display: '"Instrument Serif"',
    sans: '"IBM Plex Sans Variable", system-ui, sans-serif',
    mono: PLEX_MONO,
    weight: 400,
    tracking: "-0.015em",
    em: "italic",
    scale: 1.12,
    load: () =>
      Promise.all([
        import("@fontsource/instrument-serif/400.css"),
        import("@fontsource/instrument-serif/400-italic.css"),
        import("@fontsource-variable/ibm-plex-sans/index.css"),
        plexMono(),
      ]),
  },
  // Research-report: Geist headlines with one Instrument Serif italic word, Geist Mono labels (WINTER).
  editorial: {
    display: '"Geist Variable"',
    weight: 500,
    tracking: "-0.05em",
    em: "italic",
    emFamily: '"Instrument Serif", Georgia, serif',
    emScale: 1.1,
    load: () => Promise.all([import("@fontsource/instrument-serif/400.css"), import("@fontsource/instrument-serif/400-italic.css")]),
  },
  // MOAT only. Kept so MOAT's own site looks like itself.
  bricolage: {
    display: '"Bricolage Grotesque Variable"',
    weight: 700,
    tracking: "-0.04em",
    em: "normal",
    load: () => import("@fontsource-variable/bricolage-grotesque/index.css"),
  },
};

// Loads a font set and points the CSS variables at it. Resolves when the fonts are ready (or after 1.5 s).
export async function applyFonts(name: FontSet) {
  const f = FONT_SETS[name] ?? FONT_SETS.geist;
  const root = document.documentElement.style;
  root.setProperty("--display", `${f.display}, ${GEIST}`);
  root.setProperty("--sans", f.sans ?? GEIST);
  root.setProperty("--mono", f.mono ?? GEIST_MONO);
  root.setProperty("--display-weight", String(f.weight));
  root.setProperty("--display-tracking", f.tracking);
  root.setProperty("--display-stretch", f.stretch ?? "100%");
  root.setProperty("--em-style", f.em);
  root.setProperty("--em-family", f.emFamily ?? "inherit");
  root.setProperty("--em-scale", String(f.emScale ?? 1));
  root.setProperty("--em-tracking", f.emFamily ? "-0.02em" : "inherit");
  root.setProperty("--em-weight", f.emFamily ? "400" : "inherit");
  root.setProperty("--em-pad", f.emFamily ? "0.05em" : "0");
  root.setProperty("--display-scale", String(f.scale ?? 1));
  document.documentElement.dataset.fonts = name;
  const timeout = new Promise((r) => setTimeout(r, 1500));
  await Promise.race([f.load().then(() => document.fonts?.ready), timeout]).catch(() => {});
}
