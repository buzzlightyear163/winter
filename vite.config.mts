import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { BRAND } from "./shared/brand";
import { THEME } from "./src/brand/theme";

// Fills the brand into index.html (title, description, og tags, theme color).
function brandHtml(): Plugin {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const site = (process.env.SITE_URL || `https://${BRAND.domain}`).replace(/\/$/, "");
  const vars: Record<string, string> = {
    BRAND_NAME: BRAND.name,
    BRAND_TAGLINE: BRAND.tagline.replace(/\.$/, ""),
    BRAND_DESCRIPTION: BRAND.description,
    BRAND_X: BRAND.x,
    SITE_URL: site,
    THEME_BG: THEME.bg,
  };
  return {
    name: "brand-html",
    transformIndexHtml: (html) => html.replace(/%([A-Z_]+)%/g, (m, k) => (k in vars ? esc(vars[k]) : m)),
  };
}

export default defineConfig({
  plugins: [react(), brandHtml()],
  define: { global: "globalThis" },
  resolve: { alias: { buffer: "buffer/" } },
  build: { target: "es2020", chunkSizeWarningLimit: 1500 },
});
