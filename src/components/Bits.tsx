import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Mark } from "../brand/Mark";
import { BRAND } from "../../shared/brand";
import { COPY } from "../brand/copy";
import { useSite } from "../lib/site";
import { useCopy } from "../lib/hooks";
import { short, usd, sol } from "../lib/format";
import type { Coin } from "../lib/api";

export function Avatar({ coin, size = 32 }: { coin: Pick<Coin, "image" | "symbol">; size?: number }) {
  return coin.image ? (
    <img className="ava" src={coin.image} alt="" width={size} height={size} loading="lazy" style={{ width: size, height: size }} />
  ) : (
    <span className="ava ava-txt" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {(coin.symbol || "?").slice(0, 2)}
    </span>
  );
}

export function Pill({ children, tone = "brand" }: { children: ReactNode; tone?: "brand" | "down" | "ok" | "dim" }) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span className="eyebrow">
      <span className="dot" />
      {children}
    </span>
  );
}

export function Panel({ title, aside, children, className = "" }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <header className="panel-h">
          <h3>
            <span className="dot" />
            {title}
          </h3>
          {aside && <span className="panel-aside">{aside}</span>}
        </header>
      )}
      <div className="panel-b">{children}</div>
    </section>
  );
}

// Market cap in USD when the SOL price is known, SOL otherwise.
export function Mc({ solValue, usdValue }: { solValue: number | null; usdValue?: number | null }) {
  const { solUsd } = useSite();
  if (usdValue != null) return <>{usd(usdValue)}</>;
  if (solValue == null) return <>–</>;
  if (solUsd > 0) return <>{usd(solValue * solUsd)}</>;
  return <>{sol(solValue, 0)}</>;
}

// The project's own coin: ticker, copy button and chart. Before the CA is live it points to X.
export function TokenPill() {
  const { config } = useSite();
  const { copied, copy } = useCopy();
  const ca = config?.ca;
  const x = config?.x || `https://x.com/${BRAND.x}`;
  return (
    <div className="tokenpill" id="token">
      <div className="tokenpill-l">
        <Mark size={26} />
        <b>${BRAND.ticker}</b>
        <span className="muted">{COPY.token.label}</span>
      </div>
      <div className="tokenpill-r">
        {ca ? (
          <>
            <span className="mono ca-short">{short(ca, 4)}</span>
            <button className="btn-mini" onClick={() => copy(ca)}>
              {copied === ca ? "Copied" : "Copy CA"}
            </button>
          </>
        ) : (
          <a className="mono muted ca-short" href={x} target="_blank" rel="noreferrer">
            CA on X
          </a>
        )}
      </div>
      {ca && (
        <Link className="btn-mini chart" to={`/c/${ca}`}>
          <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </svg>
          Chart
        </Link>
      )}
    </div>
  );
}

export function Wordmark({ size = 26 }: { size?: number }) {
  return (
    <span className="wordmark">
      <Mark size={size} />
      <span>{BRAND.name}</span>
    </span>
  );
}

export function Progress({ value, tone = "brand" }: { value: number; tone?: "brand" | "ok" }) {
  return (
    <div className={`prog prog-${tone}`} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

export function Arrow() {
  return (
    <svg className="arrow-curve" width="58" height="22" viewBox="0 0 58 22" aria-hidden="true">
      <path d="M2 18C18 18 30 6 50 5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M45 1.5 51 5l-5 4.5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
