// WINTER's hero: a specimen plate, the way a research paper shows a figure.
// It cycles through coins launched here: each one's frost crystal (grown from its signed receipt),
// the receipt's ML-DSA-44 check and the coin's Winternitz vault with its live balance.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Crystal } from "../components/Crystal";
import { useShared, useVisible, useReducedMotion } from "../lib/hooks";
import { SHOT } from "../lib/preview";
import { short, sol } from "../lib/format";
import { BRAND } from "../../shared/brand";
import type { Board, Coin } from "../lib/api";

const EVERY_MS = 6500;

export default function CustomVisual({ className = "" }: { className?: string }) {
  const { data } = useShared<Board>("/api/coins", 15_000);
  const list: Coin[] = (data?.coins ?? []).filter((c) => c.symbol).slice(0, 6);
  const [i, setI] = useState(0);
  const { ref, visible } = useVisible<HTMLDivElement>();
  const still = useReducedMotion() || SHOT;
  useEffect(() => {
    if (still || !visible || list.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % list.length), EVERY_MS);
    return () => clearInterval(t);
  }, [still, visible, list.length]);

  const c = list[i % Math.max(1, list.length)];
  const pq = c?.pq;
  const seed = pq?.receipt || c?.mint || "WINTER";
  return (
    <div ref={ref} className={`specimen ${className}`}>
      <div className="sp-plate">
        <div className="sp-top mono">
          <span>
            FIG. 01 <i className="dim">·</i> Frost mark
          </span>
          <span className={`qsafe${pq?.qsafe === false ? " off" : ""}`}>
            <i /> {c ? "Q-safe" : "Live"}
          </span>
        </div>
        <div className="sp-stage">
          <span className="sp-axis sp-axis-x mono">60°</span>
          <span className="sp-axis sp-axis-y mono">D6</span>
          <Crystal seed={seed} size={300} grow className="sp-crystal" title={c ? `Frost crystal of $${c.symbol}` : undefined} />
        </div>
        <div className="sp-id">
          {c ? (
            <Link to={`/c/${c.mint}`} className="sp-coin">
              <b>${c.symbol}</b>
              <span className="muted">{c.name}</span>
            </Link>
          ) : (
            <span className="sp-coin">
              <b>${BRAND.ticker}</b>
            </span>
          )}
          <span className="mono dim sp-hash">{pq ? `sha256 ${short(seed, 6)}` : c ? "receipt pending" : "the first crystal grows at launch"}</span>
        </div>
        <dl className="sp-rows">
          <div>
            <dt className="mono">Receipt</dt>
            <dd>
              <span className="pqchip mono">ML-DSA-44</span>
              <span className="pqchip mono ghost">FIPS 204</span>
            </dd>
            <dd className={`sp-v mono${pq?.verified ? " ok" : " dim"}`}>{pq?.verified ? "✓ verified" : c ? "checking" : "signed at launch"}</dd>
          </div>
          <div>
            <dt className="mono">Vault</dt>
            <dd>
              <span className="pqchip mono">Winternitz</span>
              <span className="pqchip mono ghost">Keccak-256</span>
            </dd>
            <dd className="sp-v mono">{pq ? sol(pq.vaultSol, 3) : c ? "–" : "opens at launch"}</dd>
          </div>
          <div>
            <dt className="mono">Key</dt>
            <dd className="muted">one-time, rotates on every withdrawal</dd>
            <dd className="sp-v mono dim">#{pq?.keyIndex ?? 0}</dd>
          </div>
        </dl>
      </div>
      <p className="sp-cap">
        <b>Fig. 01.</b> Each crystal is grown from the SHA-256 of a coin's signed launch receipt. Change one byte of the receipt and a different crystal grows.
      </p>
      {list.length > 1 && (
        <div className="sp-dots" aria-hidden="true">
          {list.map((x, k) => (
            <button key={x.mint} className={k === i % list.length ? "on" : ""} onClick={() => setI(k)} tabIndex={-1} />
          ))}
        </div>
      )}
    </div>
  );
}
