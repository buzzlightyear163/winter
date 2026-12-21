// The logo, drawn in a 64×64 viewBox with 2–4 shapes that say the narrative.
// Colors only as style={{ fill: "var(--brand)" }} (SVG attributes can't read CSS variables).
// Keep data-mark on the <svg>: the favicon, mark-512.png and the 3D coin face are made from it.
//
// WINTER: a six-arm frost crystal around a solid hexagon plate. The crystal is the coin's post-quantum signature made visible.

const ARMS = Array.from({ length: 6 }, (_, k) => (k * 60 - 90) * (Math.PI / 180));
const P = (r: number, a: number) => `${(32 + r * Math.cos(a)).toFixed(2)} ${(32 + r * Math.sin(a)).toFixed(2)}`;

// One arm: the spine, and a V of branches two thirds out.
const crystal = ARMS.map((a) => {
  const at = 17;
  const len = 9;
  const b1 = a + Math.PI / 3;
  const b2 = a - Math.PI / 3;
  const base = { x: 32 + at * Math.cos(a), y: 32 + at * Math.sin(a) };
  const end = (b: number) => `${(base.x + len * Math.cos(b)).toFixed(2)} ${(base.y + len * Math.sin(b)).toFixed(2)}`;
  return `M${P(8, a)}L${P(29, a)}M${P(at, a)}L${end(b1)}M${P(at, a)}L${end(b2)}`;
}).join("");

const hex = (r: number) => `M${ARMS.map((a) => P(r, a + Math.PI / 6)).join("L")}Z`;

export function Mark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg data-mark className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d={crystal} style={{ stroke: "var(--brand)" }} strokeWidth="4.2" strokeLinecap="round" fill="none" />
      <path d={hex(8.2)} style={{ fill: "var(--brand2)" }} />
    </svg>
  );
}
