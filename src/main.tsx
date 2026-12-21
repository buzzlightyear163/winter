import { Buffer } from "buffer";
(window as any).Buffer = (window as any).Buffer || Buffer;

import { StrictMode, Suspense, lazy, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import "./styles.css";
import "./brand/brand.css";
import { SiteProvider } from "./lib/site";
import { applyTheme } from "./lib/themes";
import { applyFonts } from "./lib/fonts";
import { ACTIVE_DECOR, ACTIVE_FONTS, ACTIVE_THEME } from "./lib/preview";
import { BRAND, FEATURES } from "../shared/brand";
import { Footer, Header } from "./components/Chrome";
import Home from "./pages/Home";

const Launch = lazy(() => import("./pages/Launch"));
const Explore = lazy(() => import("./pages/Explore"));
const CoinPage = lazy(() => import("./pages/Coin"));
const Rewards = lazy(() => import("./pages/Rewards"));
const Docs = lazy(() => import("./pages/Docs"));
const Setup = lazy(() => import("./pages/Setup"));
const Verify = lazy(() => import("./pages/Verify"));
const BrandStage = lazy(() => import("./pages/BrandStage"));

const TITLES: Record<string, string> = {
  "/": `${BRAND.name} · ${BRAND.tagline.replace(/\.$/, "")}`,
  "/launch": `Launch a coin · ${BRAND.name}`,
  "/live": `Explore · ${BRAND.name}`,
  "/rewards": `${FEATURES.airdrops ? "Rewards" : "Treasury"} · ${BRAND.name}`,
  "/docs": `Docs · ${BRAND.name}`,
  "/setup": `Setup · ${BRAND.name}`,
  "/verify": `Verify a coin · ${BRAND.name}`,
};

function ScrollTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
    else {
      const el = document.getElementById(hash.slice(1));
      if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    }
    if (!pathname.startsWith("/c/")) document.title = TITLES[pathname] ?? BRAND.name;
  }, [pathname, hash]);
  return null;
}

// scripts/brand_assets.py opens /?__brand=mark or /?__brand=og to film the favicon, mark-512 and the og card.
const stage = new URLSearchParams(window.location.search).get("__brand");

applyTheme(ACTIVE_THEME, ACTIVE_DECOR);
applyFonts(ACTIVE_FONTS).then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <BrowserRouter>
        <SiteProvider>
          {stage ? (
            <Suspense fallback={null}>
              <BrandStage kind={stage} />
            </Suspense>
          ) : (
            <>
              <ScrollTop />
              <Header />
              <Suspense fallback={<main className="page-loading" />}>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/launch" element={<Launch />} />
                  <Route path="/live" element={<Explore />} />
                  <Route path="/c/:mint" element={<CoinPage />} />
                  <Route path="/rewards" element={<Rewards />} />
                  <Route path="/docs" element={<Docs />} />
                  <Route path="/how-it-works" element={<Docs />} />
                  <Route path="/setup" element={<Setup />} />
                  <Route path="/verify" element={<Verify />} />
                  <Route path="*" element={<Home />} />
                </Routes>
              </Suspense>
              <Footer />
            </>
          )}
        </SiteProvider>
      </BrowserRouter>
    </StrictMode>,
  );
});
