// The color themes. Engine file: pick one in src/brand/theme.ts, or spread one and change a few colors:
//   export const THEME = { ...themes.ice, accent: "#7aa8ff" };
//
// Keys:
//   bg, bg2              page background (bg2 a touch lighter)
//   panel, panel2, panel3 cards and inputs, from flat to raised
//   text, soft, muted, dim body text, from strongest to faintest
//   accent, accent2, accent3 the highlight color in three steps; accent3 has the most contrast against bg
//   brand, brand2        the strong brand color and its deep shade (bars, glows, the curve)
//   onAccent             text on the accent color
//   btn, btnInk          the primary button and its text
//   ok, down             good and bad (graduated, clean / bundled, left out)

export type Theme = {
  mode: "dark" | "light";
  bg: string;
  bg2: string;
  panel: string;
  panel2: string;
  panel3: string;
  text: string;
  soft: string;
  muted: string;
  dim: string;
  accent: string;
  accent2: string;
  accent3: string;
  brand: string;
  brand2: string;
  onAccent: string;
  btn: string;
  btnInk: string;
  ok: string;
  down: string;
};

// Calm themes only, from Liam's premium references. No neon, never orange or yellow.
// btn / btnInk: the primary button (near-white with dark text on most dark themes).
const dark = (t: Omit<Theme, "mode">): Theme => ({ mode: "dark", ...t });

export const themes = {
  // Near-black with a clear blue (MOAT, DEED's accent).
  ice: dark({
    bg: "#08090c",
    bg2: "#0c0d11",
    panel: "#111318",
    panel2: "#16181e",
    panel3: "#1c1f26",
    text: "#f2f4f7",
    soft: "#c3c8d0",
    muted: "#8a909b",
    dim: "#59606b",
    accent: "#8cbcff",
    accent2: "#b5d3ff",
    accent3: "#e3eeff",
    brand: "#4f8dff",
    brand2: "#2a5bd7",
    onAccent: "#06142b",
    btn: "#f2f4f7",
    btnInk: "#08090c",
    ok: "#7fd8ae",
    down: "#f08a8a",
  }),
  // Leyora: almost black and navy, pale arctic blue.
  arctic: dark({
    bg: "#05080b",
    bg2: "#0a1118",
    panel: "#0e161c",
    panel2: "#131f27",
    panel3: "#1a2832",
    text: "#f0f3f4",
    soft: "#bcc5ca",
    muted: "#86939a",
    dim: "#56646c",
    accent: "#b7d0dc",
    accent2: "#cfdee5",
    accent3: "#eef4f7",
    brand: "#7fa9bf",
    brand2: "#4d7488",
    onAccent: "#10191f",
    btn: "#b7d0dc",
    btnInk: "#10191f",
    ok: "#9fd6b9",
    down: "#f0868b",
  }),
  // Halcyon: dark petrol, mint.
  petrol: dark({
    bg: "#0c171c",
    bg2: "#0f1d22",
    panel: "#132328",
    panel2: "#182b31",
    panel3: "#1f353c",
    text: "#f0f8f5",
    soft: "#a7bbb8",
    muted: "#7f9693",
    dim: "#53736e",
    accent: "#92f0d8",
    accent2: "#bdf6e7",
    accent3: "#e8fcf6",
    brand: "#4fcfae",
    brand2: "#2a8c76",
    onAccent: "#0c171c",
    btn: "#f0f8f5",
    btnInk: "#0c171c",
    ok: "#8cc9ad",
    down: "#e8838a",
  }),
  // Shade: void black, indigo and lavender.
  indigo: dark({
    bg: "#07080f",
    bg2: "#0b0d18",
    panel: "#10121f",
    panel2: "#151829",
    panel3: "#1c2035",
    text: "#eeeff5",
    soft: "#c2c5d8",
    muted: "#8a8fad",
    dim: "#5a5f7e",
    accent: "#8c94ff",
    accent2: "#b4b9ff",
    accent3: "#e3e5ff",
    brand: "#4a56e8",
    brand2: "#2f39b0",
    onAccent: "#ffffff",
    btn: "#4a56e8",
    btnInk: "#ffffff",
    ok: "#7fd8b0",
    down: "#f0797a",
  }),
  // Black and white (DEED). Monochrome, serious.
  graphite: dark({
    bg: "#0a0a0b",
    bg2: "#0e0e10",
    panel: "#141416",
    panel2: "#19191c",
    panel3: "#202024",
    text: "#f4f4f5",
    soft: "#c4c4ca",
    muted: "#8b8b93",
    dim: "#5a5a62",
    accent: "#ffffff",
    accent2: "#f4f4f5",
    accent3: "#ffffff",
    brand: "#a1a1aa",
    brand2: "#52525b",
    onAccent: "#0a0a0b",
    btn: "#f4f4f5",
    btnInk: "#0a0a0b",
    ok: "#8ee0b2",
    down: "#f08a8a",
  }),
  // White, black text, blue. Editorial, trust.
  paper: {
    mode: "light",
    bg: "#f7f6f2",
    bg2: "#efede7",
    panel: "#ffffff",
    panel2: "#f8f7f3",
    panel3: "#eeece6",
    text: "#121214",
    soft: "#3a3a40",
    muted: "#6b6b72",
    dim: "#9a9aa1",
    accent: "#2152e6",
    accent2: "#1a42bd",
    accent3: "#0f2770",
    brand: "#2457f5",
    brand2: "#1a3fb8",
    onAccent: "#ffffff",
    btn: "#121214",
    btnInk: "#ffffff",
    ok: "#0f8f5f",
    down: "#d92d4a",
  } as Theme,
  // Frost: cool paper white, ink text, a glacier blue. Editorial, like a research report (WINTER).
  frost: {
    mode: "light",
    bg: "#f3f5f7",
    bg2: "#eaeef2",
    panel: "#ffffff",
    panel2: "#f7f9fb",
    panel3: "#e8edf2",
    text: "#0c1117",
    soft: "#2e3945",
    muted: "#5d6976",
    dim: "#929eab",
    accent: "#2a7fd4",
    accent2: "#1d66b3",
    accent3: "#0e3d70",
    brand: "#3b8fe0",
    brand2: "#1f5fa8",
    onAccent: "#ffffff",
    btn: "#0c1117",
    btnInk: "#ffffff",
    ok: "#0f8a5c",
    down: "#cf344e",
  } as Theme,
} satisfies Record<string, Theme>;

export type ThemeName = keyof typeof themes;
export type Decor = "contours" | "rings" | "grid" | "dots" | "none";

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const v =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h.slice(0, 6);
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}
const triple = (hex: string) => rgb(hex).join(" ");
export function mix(a: string, b: string, t: number) {
  const x = rgb(a),
    y = rgb(b);
  return (
    "#" +
    x
      .map((v, i) =>
        Math.round(v + (y[i] - v) * t)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

function decorSvg(kind: Decor, color: string, light: boolean) {
  const op = light ? 0.07 : 0.035;
  const c = encodeURIComponent(color);
  let body = "";
  if (kind === "contours")
    body = [480, 660, 860, 1080, 1320, 1580]
      .map((w, i) => `<rect x='${(1600 - w) / 2}' y='${(1600 - w) / 2}' width='${w}' height='${w}' rx='${[120, 160, 200, 240, 290, 340][i]}'/>`)
      .join("");
  else if (kind === "rings") body = [200, 300, 410, 530, 660, 790].map((r) => `<circle cx='800' cy='800' r='${r}'/>`).join("");
  else if (kind === "grid") body = Array.from({ length: 17 }, (_, i) => `<path d='M${i * 100} 0V1600M0 ${i * 100}H1600'/>`).join("");
  else if (kind === "dots") {
    const d: string[] = [];
    for (let y = 40; y < 1600; y += 80) for (let x = 40; x < 1600; x += 80) d.push(`<circle cx='${x}' cy='${y}' r='2.2'/>`);
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='1600' height='1600'><g fill='${color}' fill-opacity='${op * 2.2}'>${d.join("")}</g></svg>`)}")`;
  } else return "none";
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='1600' height='1600' viewBox='0 0 1600 1600'><g fill='none' stroke='${decodeURIComponent(c)}' stroke-opacity='${op}'>${body}</g></svg>`)}")`;
}

// Writes a theme into CSS variables on <html>. Every color in styles.css comes from here.
export function applyTheme(t: Theme, decor: Decor) {
  const light = t.mode === "light";
  const v: Record<string, string> = {};
  for (const k of ["bg", "bg2", "panel", "panel2", "panel3", "text", "soft", "muted", "dim", "accent", "accent2", "accent3", "brand", "brand2", "ok", "down"] as const) {
    v[`--${k}`] = t[k];
    v[`--${k}-rgb`] = triple(t[k]);
  }
  // Hairlines are neutral, never tinted.
  v["--line"] = `rgb(${triple(t.text)} / ${light ? 0.1 : 0.07})`;
  v["--line2"] = `rgb(${triple(t.text)} / ${light ? 0.16 : 0.11})`;
  v["--line3"] = `rgb(${triple(t.text)} / ${light ? 0.26 : 0.18})`;
  // Flat buttons in the accent, and the headline word in one solid color.
  v["--btn-a"] = t.btn;
  v["--btn-b"] = t.btn;
  v["--btn-text"] = t.btnInk;
  v["--em-a"] = t.accent;
  v["--em-b"] = t.accent;
  v["--em-c"] = t.accent;
  v["--down2"] = light ? mix(t.down, "#000000", 0.15) : mix(t.down, "#ffffff", 0.5);
  v["--ok2"] = mix(t.ok, light ? "#000000" : t.bg, 0.25);
  v["--on-ok"] = light ? "#ffffff" : mix(t.ok, "#000000", 0.82);
  v["--glow-rgb"] = triple(light ? t.brand : t.accent);
  v["--shade-rgb"] = light ? "22 22 26" : triple(mix(t.bg, "#000000", 0.5));
  v["--shadow-rgb"] = light ? "70 60 40" : "0 0 0";
  v["--decor"] = decorSvg(decor, t.accent, light);
  v["color-scheme"] = t.mode;
  const root = document.documentElement;
  for (const [k, val] of Object.entries(v)) root.style.setProperty(k, val);
  root.dataset.mode = t.mode;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t.bg);
}

// A theme color as a hex string, read from the live CSS variables (for canvas and WebGL scenes).
export function themeColor(name: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || "#888888";
}
