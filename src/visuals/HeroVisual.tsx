import { lazy, Suspense } from "react";
import CurveVisual from "./CurveVisual";
import type { Layout } from "../brand/theme";

const MoatScene = lazy(() => import("./MoatScene"));
const CustomVisual = lazy(() => import("../brand/CustomVisual"));

// The hero visual picked in src/brand/theme.ts (LAYOUT.visual).
export function HeroVisual({ kind, className = "" }: { kind: Layout["visual"]; className?: string }) {
  if (kind === "curve") return <CurveVisual className={className} />;
  return (
    <Suspense fallback={<div className={className} />}>
      {kind === "moat" ? <MoatScene className={`scene ${className}`} /> : <CustomVisual className={className} />}
    </Suspense>
  );
}
