// The frost crystal: a six-fold ice crystal grown from 32 bytes.
// WINTER grows every coin's crystal from the SHA-256 of its signed launch receipt (receipt bytes + ML-DSA-44 signature),
// so the same receipt always grows the same crystal, and any change to the receipt grows a different one.
// Pure and deterministic: the site, the verify page and the og card all call crystalPaths() on the same bytes.

export type CrystalSpec = {
  core: number; // radius of the center plate
  ring: boolean; // a second hexagon inside the plate
  arm: number; // main arm stroke width
  tip: 0 | 1 | 2; // 0 point, 1 hexagon plate, 2 fork
  plates: boolean; // small sector plates between the arm and the first branch
  branches: { at: number; len: number; twig: boolean; angle: number }[];
};

const R = 100; // arm length in crystal units; the view box is −120..120

export function crystalSpec(seed: Uint8Array): CrystalSpec {
  const b = (i: number) => seed[i % seed.length] ?? 0;
  const n = 2 + (b(3) % 4); // 2–5 side branches per arm
  const branches = Array.from({ length: n }, (_, j) => {
    const base = 22 + ((j + 0.55) / n) * 64;
    const at = Math.min(90, Math.max(18, base + ((b(4 + j) % 9) - 4)));
    const room = R - at;
    // A branch longer than its distance from the center would cross into the next arm.
    const len = Math.min(at * 0.9, Math.max(7, (0.32 + (b(10 + j) / 255) * 0.62) * room * (j === n - 1 ? 0.75 : 1)));
    const angle = [60, 60, 52, 66][b(16 + j) % 4];
    return { at, len, twig: (b(22 + j) & 1) === 1 && len > 16, angle };
  });
  return {
    core: (b(29) & 3) === 0 ? 17 + (b(0) % 6) : 8 + (b(0) % 7),
    ring: (b(1) & 1) === 1,
    arm: 3.4 + (b(2) % 4) * 0.45,
    tip: (b(28) % 3) as 0 | 1 | 2,
    plates: (b(29) & 3) === 0,
    branches,
  };
}

const rot = (x: number, y: number, a: number): [number, number] => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
};
const f = (v: number) => (Math.round(v * 100) / 100).toString();

function hexPath(r: number, cx = 0, cy = 0, turn = 0) {
  const pts = Array.from({ length: 6 }, (_, i) => rot(r, 0, (i * Math.PI) / 3 + turn)).map(([x, y]) => `${f(x + cx)} ${f(y + cy)}`);
  return `M${pts.join("L")}Z`;
}

// One arm along +x, both sides, as line segments.
function armSegments(s: CrystalSpec): [number, number, number, number][] {
  const seg: [number, number, number, number][] = [[s.core * 0.6, 0, R, 0]];
  for (const br of s.branches) {
    const a = (br.angle * Math.PI) / 180;
    for (const side of [1, -1]) {
      const ex = br.at + Math.cos(a) * br.len;
      const ey = side * Math.sin(a) * br.len;
      seg.push([br.at, 0, ex, ey]);
      if (br.twig) {
        const tx = br.at + Math.cos(a) * br.len * 0.55;
        const ty = side * Math.sin(a) * br.len * 0.55;
        const tl = br.len * 0.34;
        seg.push([tx, ty, tx + tl, ty]); // a twig parallel to the arm, pointing out
      }
    }
  }
  if (s.tip === 2) {
    const a = Math.PI / 3;
    for (const side of [1, -1]) seg.push([R - 7, 0, R - 7 + Math.cos(a) * 11, side * Math.sin(a) * 11]);
  }
  return seg;
}

export type CrystalPaths = { lines: string; plates: string; core: string; ring: string; arm: number };

export function crystalPaths(seed: Uint8Array): CrystalPaths {
  const s = crystalSpec(seed);
  const base = armSegments(s);
  let lines = "";
  let plates = "";
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 - Math.PI / 2;
    for (const [x1, y1, x2, y2] of base) {
      const [ax, ay] = rot(x1, y1, a);
      const [bx, by] = rot(x2, y2, a);
      lines += `M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}`;
    }
    if (s.tip === 1) {
      const [cx, cy] = rot(R - 2, 0, a);
      plates += hexPath(6.5, cx, cy, a);
    }
    if (s.plates) {
      // A sector plate: ribs from the center to each corner of the big core plate.
      const [rx, ry] = rot(s.core * 0.92, 0, a);
      plates += `M0 0L${f(rx)} ${f(ry)}`;
    }
  }
  return { lines, plates, core: hexPath(s.core, 0, 0, -Math.PI / 2), ring: s.ring ? hexPath(s.core * 0.5, 0, 0, -Math.PI / 2) : "", arm: s.arm };
}

// Hex string or bytes in, bytes out (receipt hashes are stored as hex).
export function seedBytes(v: string | Uint8Array): Uint8Array {
  if (v instanceof Uint8Array) return v;
  const h = v.replace(/^0x/, "");
  if (/^[0-9a-f]{64}$/i.test(h)) return Uint8Array.from(h.match(/../g)!.map((x) => parseInt(x, 16)));
  // Anything else (a mint before its receipt exists): a stable 32-byte spread of its characters.
  const out = new Uint8Array(32);
  let x = 2166136261;
  for (let i = 0; i < 32; i++) {
    for (let j = 0; j < v.length; j++) x = Math.imul(x ^ v.charCodeAt(j) ^ i, 16777619) >>> 0;
    out[i] = x & 0xff;
  }
  return out;
}
