// Not a page anyone visits: scripts/brand_assets.py films the favicon, mark-512, the apple touch icon and the og card here.
//   /?__brand=mark   the mark at 512 px on a transparent background
//   /?__brand=touch  the mark at 180 px on the theme background
//   /?__brand=og     the 1200×630 share card
// window.__markSvg holds the standalone favicon SVG once it is ready.

import { useEffect } from "react";
import { Mark } from "../brand/Mark";
import { COPY } from "../brand/copy";
import { BRAND } from "../../shared/brand";
import { GradSol, OpenSol, TotalFee } from "../components/Live";
import { markSvg } from "../lib/mark";
import { ACTIVE_LAYOUT } from "../lib/preview";
import CurveVisual from "../visuals/CurveVisual";
import { HeroVisual } from "../visuals/HeroVisual";
import { OgVisual } from "../brand/Og";

export default function BrandStage({ kind }: { kind: string }) {
  useEffect(() => {
    document.documentElement.dataset.stage = kind;
    const t = setTimeout(() => markSvg(64).then((s) => ((window as any).__markSvg = s)), 300);
    return () => clearTimeout(t);
  }, [kind]);

  if (kind === "mark")
    return (
      <div className="stage-mark">
        <Mark size={512} />
      </div>
    );
  if (kind === "touch")
    return (
      <div className="stage-touch">
        <Mark size={180} />
      </div>
    );

  const [a, b] = COPY.hero.title;
  const chips = COPY.og?.chips ?? [
    <>
      <i>
        <OpenSol /> → <GradSol />
      </i>{" "}
      every coin
    </>,
    <>
      <i>
        <TotalFee />
      </i>{" "}
      per trade
    </>,
  ];
  return (
    <div className="og">
      <div className="og-l">
        <div className="og-wm">
          <Mark size={46} />
          <span>{BRAND.name}</span>
        </div>
        <h1 className="og-h">
          {a}
          <br />
          {b}
        </h1>
        {COPY.og?.lead && <p className="og-p">{COPY.og.lead}</p>}
      </div>
      <div className="og-r">
        {OgVisual ? <OgVisual /> : ACTIVE_LAYOUT.visual === "curve" ? <CurveVisual still coins={[]} /> : <HeroVisual kind={ACTIVE_LAYOUT.visual} />}
      </div>
      <div className="og-f">
        {chips.slice(0, 2).map((c, i) => (
          <span key={i}>{c}</span>
        ))}
        <span>Raydium LaunchLab</span>
      </div>
    </div>
  );
}
