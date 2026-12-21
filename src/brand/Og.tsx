// Optional: the right half of the og card (public/og.png). null uses the hero visual.
import { Crystal } from "../components/Crystal";

export function OgVisual() {
  return (
    <div className="og-spec">
      <div className="sp-top mono">
        <span>FIG. 01 · Frost mark</span>
        <span className="qsafe">
          <i /> Q-safe
        </span>
      </div>
      <div className="og-stage">
        <span className="sp-axis sp-axis-x mono">60°</span>
        <span className="sp-axis sp-axis-y mono">D6</span>
        <Crystal seed="WINTER" size={330} />
      </div>
      <div className="og-spec-f mono">
        <span>ML-DSA-44 · FIPS 204</span>
        <span>Winternitz · Keccak-256</span>
      </div>
    </div>
  );
}
