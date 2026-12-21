// The hero visual every launchpad can use: this project's real bonding curve, the coins that sit on it right now,
// and buys landing on it. With a custom curve, LaunchLab's standard curve is drawn faintly for comparison.

import { useEffect, useMemo, useState } from "react";
import { OUR_CURVE, STANDARD_CURVE, CUSTOM, mcAtFill } from "../../shared/curve";
import { BRAND } from "../../shared/brand";
import { useReducedMotion, useShared, useVisible } from "../lib/hooks";
import { useSite } from "../lib/site";
import { sol, usd } from "../lib/format";
import { SHOT } from "../lib/preview";
import type { Board, Coin } from "../lib/api";

const W = 600,
  H = 440;
const PAD = { l: 58, r: 26, t: 34, b: 52 };

type Pulse = { id: number; fill: number; big: boolean };

export default function CurveVisual({ className = "", still = false, coins: given }: { className?: string; still?: boolean; coins?: Coin[] }) {
  const { data } = useShared<Board>("/api/coins", 15_000);
  const { solUsd } = useSite();
  const reduce = useReducedMotion();
  const { ref, visible } = useVisible<HTMLDivElement>();
  const frozen = still || SHOT || reduce;

  const c = OUR_CURVE;
  const showStd = CUSTOM;
  const xMax = Math.max(c.raiseSol, showStd ? STANDARD_CURVE.raiseSol : 0);
  const yMax = Math.max(c.gradMcSol, showStd ? STANDARD_CURVE.gradMcSol : 0) * 1.08;
  const yMin = 0;
  const X = (solIn: number) => PAD.l + (solIn / xMax) * (W - PAD.l - PAD.r);
  const Y = (mc: number) => H - PAD.b - ((mc - yMin) / (yMax - yMin)) * (H - PAD.t - PAD.b);
  const at = (fill: number, cv = c) => ({ x: X(fill * cv.raiseSol), y: Y(mcAtFill(cv, fill)) });

  const path = (cv = c) => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const p = at(i / 60, cv);
      pts.push(`${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
    }
    return pts.join(" ");
  };
  const ours = path();
  const end = at(1);
  const start = at(0);
  const area = `${ours} L${end.x.toFixed(1)} ${(H - PAD.b).toFixed(1)} L${start.x.toFixed(1)} ${(H - PAD.b).toFixed(1)} Z`;

  const coins = useMemo(() => (given ?? data?.coins ?? []).filter((x) => x.symbol), [given, data]);
  const onCurve = coins.filter((x) => x.status === "curve").slice(0, 9);
  const graduated = coins.filter((x) => x.status !== "curve");

  // Buys landing: a pulse on a live coin (or anywhere on the curve before the first launch).
  const [pulses, setPulses] = useState<Pulse[]>(() => (frozen ? [0.32, 0.56, 0.8].map((f, i) => ({ id: i, fill: f, big: i === 1 })) : []));
  useEffect(() => {
    if (frozen || !visible) return;
    let n = 100;
    const t = setInterval(() => {
      const target = onCurve.length && Math.random() < 0.8 ? onCurve[Math.floor(Math.random() * onCurve.length)].fill : 0.08 + Math.random() * 0.84;
      const id = n++;
      setPulses((p) => [...p.slice(-5), { id, fill: Math.min(0.995, target + Math.random() * 0.01), big: Math.random() < 0.25 }]);
    }, 1100);
    return () => clearInterval(t);
  }, [frozen, visible, onCurve.length]);

  const money = (s: number) => (solUsd > 0 ? usd(s * solUsd) : sol(s, 0));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * xMax);

  return (
    <div ref={ref} className={`curvevis ${frozen ? "still" : ""} ${className}`}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`${BRAND.name} bonding curve`}>
        <defs>
          <linearGradient id="cv-stroke" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" style={{ stopColor: "var(--brand)" }} />
            <stop offset="1" style={{ stopColor: "var(--accent)" }} />
          </linearGradient>
          <linearGradient id="cv-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--accent)", stopOpacity: 0.12 }} />
            <stop offset="1" style={{ stopColor: "var(--accent)", stopOpacity: 0 }} />
          </linearGradient>
          <clipPath id="cv-ava">
            <circle r="11" />
          </clipPath>
        </defs>

        {/* grid */}
        {ticks.map((t) => (
          <g key={t}>
            <line className="cv-grid" x1={X(t)} x2={X(t)} y1={PAD.t} y2={H - PAD.b} />
            <text className="cv-tick" x={X(t)} y={H - PAD.b + 20} textAnchor="middle">
              {Math.round(t)}
            </text>
          </g>
        ))}
        <line className="cv-axis" x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} />
        <text className="cv-label" x={W - PAD.r} y={H - 10} textAnchor="end">
          SOL in the curve →
        </text>
        <text className="cv-label" x={14} y={PAD.t - 12}>
          Market cap
        </text>
        {graduated.length > 0 && (
          <text className="cv-label ok" x={W - PAD.r} y={PAD.t - 12} textAnchor="end">
            {graduated.length} graduated
          </text>
        )}

        {/* graduation line */}
        <line className="cv-grad" x1={PAD.l} x2={W - PAD.r} y1={end.y} y2={end.y} />
        <text className="cv-label hl" x={PAD.l + 6} y={end.y - 10}>
          Graduates at <tspan className="cv-strong">{money(c.gradMcSol)}</tspan>
        </text>

        {showStd && (
          <g className="cv-std">
            <path d={path(STANDARD_CURVE)} />
            <text x={at(0.5, STANDARD_CURVE).x + 10} y={at(0.5, STANDARD_CURVE).y + 18}>
              standard LaunchLab
            </text>
          </g>
        )}

        <path d={area} fill="url(#cv-area)" />
        <path className="cv-line" d={ours} stroke="url(#cv-stroke)" />

        {/* open */}
        <line className="cv-axis" x1={start.x} x2={start.x} y1={start.y - 8} y2={start.y - 32} />
        <circle className="cv-open" cx={start.x} cy={start.y} r="5" />
        <text className="cv-label" x={start.x - 4} y={start.y - 40}>
          Opens at <tspan className="cv-strong">{money(c.openMcSol)}</tspan>
        </text>

        {/* buys landing */}
        {pulses.map((p) => {
          const q = at(p.fill);
          return (
            <g key={p.id} className={`cv-pulse ${p.big ? "big" : ""}`} transform={`translate(${q.x} ${q.y})`}>
              <line className="cv-drop" x1="0" x2="0" y1="-44" y2="-6" />
              <circle className="cv-ring" r="6" />
              <circle className="cv-dot" r="3" />
            </g>
          );
        })}

        {/* coins on the curve now */}
        {onCurve.map((coin, i) => {
          const q = at(coin.fill);
          const up = coin.fill > 0.2 && i % 2 === 0;
          return (
            <g key={coin.mint} className="cv-coin" transform={`translate(${q.x} ${q.y})`}>
              <circle className="cv-coin-ring" r="13" />
              {coin.image ? (
                <image href={coin.image} x="-11" y="-11" width="22" height="22" clipPath="url(#cv-ava)" preserveAspectRatio="xMidYMid slice" />
              ) : (
                <>
                  <circle className="cv-coin-fill" r="11" />
                  <text className="cv-coin-i" y="3.5" textAnchor="middle">
                    {coin.symbol.slice(0, 2)}
                  </text>
                </>
              )}
              <text className="cv-coin-t" x="0" y={up ? -20 : 30} textAnchor="middle">
                ${coin.symbol}
              </text>
            </g>
          );
        })}

        {onCurve.length === 0 && (
          <text className="cv-label dim" x={start.x + 12} y={start.y + 22}>
            {data ? "The first coin lands here." : ""}
          </text>
        )}
      </svg>
    </div>
  );
}
