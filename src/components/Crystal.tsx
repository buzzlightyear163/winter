import { useMemo } from "react";
import { crystalPaths, seedBytes } from "../../shared/crystal";
import { SHOT } from "../lib/preview";

// A coin's frost crystal, grown from the SHA-256 of its signed launch receipt (hex) or, before the receipt exists, its mint.
// The same bytes always grow the same crystal. Colors come from the theme.
export function Crystal({
  seed,
  size = 120,
  grow = false,
  className = "",
  title,
}: {
  seed: string | Uint8Array;
  size?: number;
  grow?: boolean;
  className?: string;
  title?: string;
}) {
  const p = useMemo(() => crystalPaths(seedBytes(seed)), [seed]);
  const key = typeof seed === "string" ? seed : Array.from(seed.slice(0, 6)).join("");
  return (
    <svg
      key={key}
      className={`crystal${grow && !SHOT ? " grow" : ""} ${className}`}
      width={size}
      height={size}
      viewBox="-118 -118 236 236"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path className="cr-halo" d={p.lines} strokeWidth={p.arm * 1.8} />
      <path className="cr-core" d={p.core} />
      {p.ring && <path className="cr-ring" d={p.ring} />}
      <path className="cr-line" d={p.lines} strokeWidth={p.arm * 0.62} />
      {p.plates && <path className="cr-plate" d={p.plates} />}
    </svg>
  );
}
