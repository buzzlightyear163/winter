import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Avatar, Mc, Pill, Progress, TokenPill } from "../components/Bits";
import { HeroVisual } from "../visuals/HeroVisual";
import { BrandSections } from "../brand/Sections";
import { useSite } from "../lib/site";
import { useShared } from "../lib/hooks";
import { ACTIVE_LAYOUT } from "../lib/preview";
import { BRAND, FEATURES, PROOF_LAUNCH, STREAK_TIERS } from "../../shared/brand";
import { CUSTOM, FEE_RATE, MAX_MULT, OUR_CURVE, STANDARD_CURVE, bundleCompare } from "../../shared/curve";
import { COPY } from "../brand/copy";
import { usd, sol, pct } from "../lib/format";
import type { Board, Coin } from "../lib/api";

function Money({ s, digits = 0 }: { s: number; digits?: number }) {
  const { solUsd } = useSite();
  return <>{solUsd > 0 ? usd(s * solUsd) : sol(s, digits)}</>;
}

export default function Home() {
  const L = ACTIVE_LAYOUT;
  return (
    <main className={`home home-${L.hero}`}>
      {L.hero === "split" && (
        <section className="hero hero-split">
          <div className="hero-l">
            <HeroText />
          </div>
          <div className="hero-r">
            {L.visual !== "curve" && <div className="scene-glow" />}
            {L.visual === "curve" ? <VisualFrame kind="curve" /> : <HeroVisual kind={L.visual} className={L.visual === "moat" ? "" : "vis-fit"} />}
            <Legend />
          </div>
        </section>
      )}
      {L.hero === "center" && (
        <section className="hero hero-center">
          <HeroText center />
          <div className="hero-wide">
            {L.visual !== "curve" && <div className="scene-glow" />}
            {L.visual === "curve" ? <VisualFrame kind="curve" /> : <HeroVisual kind={L.visual} className={L.visual === "moat" ? "" : "vis-fit"} />}
            <Legend />
          </div>
        </section>
      )}
      {L.hero === "board" && (
        <section className="hero hero-board">
          <HeroText board />
          <LiveBoard />
        </section>
      )}

      {L.sections.map((s) => {
        if (s === "strip") return <LaunchedStrip key={s} />;
        if (s === "ledger" && COPY.ledger) return <Ledger key={s} />;
        if (s === "features" && COPY.features) return <Features key={s} />;
        if (s === "bundle" && CUSTOM && COPY.bundle) return <BundleSection key={s} />;
        if (s === "streaks" && FEATURES.airdrops && COPY.streaks) return <Streaks key={s} />;
        if (s === "brand") return <BrandSections key={s} />;
        if (s === "end") return <EndCta key={s} />;
        return null;
      })}
    </main>
  );
}

function Title() {
  const [a, b] = COPY.hero.title;
  return (
    <h1 className="h-display">
      {a}
      <br />
      {b}
    </h1>
  );
}

function HeroText({ center, board }: { center?: boolean; board?: boolean }) {
  const h = COPY.hero;
  const strip = h.curveStrip !== false;
  const cta = (
    <div className="hero-cta">
      <Link to="/launch" className="btn-primary">
        {h.primary} <span aria-hidden="true">→</span>
      </Link>
      {h.secondary && (
        <Link to={h.secondaryTo || "/docs"} className="btn-ghost">
          {h.secondary}
        </Link>
      )}
    </div>
  );
  const facts = <HeroFacts strip={strip} />;
  if (board)
    return (
      <div className="hero-top">
        <div>
          {h.eyebrow && <span className="hero-eyebrow mono">{h.eyebrow}</span>}
          <Title />
        </div>
        <div className="hero-top-r">
          <p className="lead">{h.lead}</p>
          {facts}
          {cta}
          <TokenPill />
        </div>
      </div>
    );
  return (
    <div className={center ? "hero-c" : undefined}>
      {h.eyebrow && <span className="hero-eyebrow mono">{h.eyebrow}</span>}
      <Title />
      <p className="lead">{h.lead}</p>
      {facts}
      {cta}
      <TokenPill />
    </div>
  );
}

// The key numbers under the lead: open, graduation and the copy's stat, in a quiet row with a hairline above.
function HeroFacts({ strip }: { strip: boolean }) {
  const st = COPY.hero.stat;
  const facts = COPY.hero.facts;
  if (facts?.length)
    return (
      <dl className="hero-facts">
        {facts.slice(0, 3).map((x, i) => (
          <div key={i}>
            <dt>{x.k}</dt>
            <dd>{x.v}</dd>
          </div>
        ))}
      </dl>
    );
  if (!strip && !st) return null;
  return (
    <dl className="hero-facts">
      {strip && (
        <>
          <div>
            <dt>Opens at</dt>
            <dd>
              <Money s={OUR_CURVE.openMcSol} />
            </dd>
          </div>
          <div>
            <dt>Graduates at</dt>
            <dd>
              <Money s={OUR_CURVE.gradMcSol} />
            </dd>
          </div>
        </>
      )}
      {st && (
        <div className="hf-stat">
          <dt>{st.label}</dt>
          <dd>{st.value}</dd>
        </div>
      )}
    </dl>
  );
}

// The curve shown as a product window (title bar, live dot), the way the premium references show the product.
function VisualFrame({ kind }: { kind: typeof ACTIVE_LAYOUT.visual }) {
  if (kind !== "curve") return <HeroVisual kind={kind} />;
  return (
    <div className="pwin">
      <div className="pwin-bar">
        <span className="pwin-who">
          <i className="live-dot" /> Live curve
        </span>
        <span className="mono dim">{BRAND.name} · Raydium LaunchLab</span>
      </div>
      <div className="pwin-body">
        <HeroVisual kind="curve" />
      </div>
    </div>
  );
}

// A small legend under the hero visual (the curve visual labels itself).
function Legend() {
  const items = COPY.hero.legend;
  if (!items?.length || ACTIVE_LAYOUT.visual === "curve") return null;
  return (
    <div className="scene-legend">
      {items.map((l) => (
        <span key={l.label}>
          <i className={`lg lg-${l.tone}`} /> {l.label}
        </span>
      ))}
    </div>
  );
}

function LaunchedStrip() {
  const { data } = useShared<Board>("/api/coins", 15_000);
  const coins = data?.coins?.filter((c) => c.symbol).slice(0, 10) ?? [];
  return (
    <section className="strip wrap">
      <div className="strip-l">
        <span className="live-dot" />
        <span>{COPY.strip.label}</span>
      </div>
      <div className="strip-coins">
        {coins.length === 0 && <span className="muted strip-empty">{data ? COPY.strip.empty : "Reading the chain…"}</span>}
        {coins.map((c) => (
          <Link key={c.mint} to={`/c/${c.mint}`} className="strip-coin" title={`${c.name} ($${c.symbol})`}>
            <Avatar coin={c} size={26} />
            <span className="mono">${c.symbol}</span>
            {c.mint === PROOF_LAUNCH && <span className="strip-tag mono">proof</span>}
            <span className="muted mono">
              <Mc solValue={c.mcSol} usdValue={c.mcUsd} />
            </span>
          </Link>
        ))}
      </div>
      <Link to="/live" className="strip-all">
        Explore <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}

// The live board on the first screen (LAYOUT.hero = "board").
function LiveBoard() {
  const { data } = useShared<Board>("/api/coins", 15_000);
  const all = data?.coins ?? [];
  const mcOf = (c: Coin) => c.mcUsd ?? (c.mcSol ?? 0) * 100;
  const cols: { k: string; t: string; list: Coin[] }[] = [
    { k: "new", t: "New", list: [...all].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)) },
    { k: "top", t: "Top", list: [...all].sort((a, b) => mcOf(b) - mcOf(a)) },
    { k: "grad", t: "Graduating", list: all.filter((c) => c.status === "curve").sort((a, b) => b.fill - a.fill) },
    { k: "done", t: "Graduated", list: all.filter((c) => c.status !== "curve") },
  ];
  return (
    <div className="board">
      {cols.map((col) => (
        <div className="board-col" key={col.k}>
          <div className="board-h">
            <span>{col.t}</span>
            <span className="mono dim">{col.list.length}</span>
          </div>
          {col.list.length === 0 && <div className="board-empty dim">{data ? "Nothing here yet." : "Reading the chain…"}</div>}
          {col.list.slice(0, 4).map((c) => (
            <Link to={`/c/${c.mint}`} className="board-row" key={c.mint}>
              <Avatar coin={c} size={30} />
              <div className="board-t">
                <b className="mono">${c.symbol}</b>
                <span className="muted mono">
                  <Mc solValue={c.mcSol} usdValue={c.mcUsd} />
                </span>
              </div>
              {c.status === "curve" ? (
                <div className="board-fill">
                  <span className="mono dim">{pct(c.fill, 0)}</span>
                  <Progress value={c.fill} />
                </div>
              ) : (
                <Pill tone="ok">Graduated</Pill>
              )}
            </Link>
          ))}
        </div>
      ))}
    </div>
  );
}

function SecHead({ title, lead }: { title: ReactNode; lead?: ReactNode }) {
  return (
    <div className="sec-head">
      <h2 className="h2">{title}</h2>
      {lead && <p className="muted">{lead}</p>}
    </div>
  );
}

function Ledger() {
  const l = COPY.ledger!;
  return (
    <section className="ledger wrap">
      <SecHead title={l.title} />
      <div className="ledger-t">
        <div className="ledger-hd">
          <span>{l.left}</span>
          <span>{l.right}</span>
        </div>
        {l.rows.map((r, i) => (
          <div className="ledger-r" key={i}>
            <span className="ledger-bad">
              <s>{r.bad}</s>
            </span>
            <span className="ledger-good">
              <span className="ledger-tag mono">{r.tag}</span>
              {r.good}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Features() {
  const f = COPY.features!;
  return (
    <section className="features wrap">
      <SecHead title={f.title} lead={f.lead} />
      <div className={`feat-grid n${f.items.length}`}>
        {f.items.map((it, i) => (
          <div className="feat" key={i}>
            <span className="mono hl feat-n">{String(i + 1).padStart(2, "0")}</span>
            <h3>{it.title}</h3>
            <p>{it.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function BundleSection() {
  const { solUsd } = useSite();
  const [f, setF] = useState(0.25);
  const c = useMemo(() => bundleCompare(f), [f]);
  const max = c.ours;
  const fmt = (s: number) => (solUsd > 0 ? `${sol(s, 1)} · ${usd(s * solUsd)}` : sol(s, 1));
  // Average market cap the bundle buys in at, and how much room it has before graduation.
  const entryO = c.ours / (1 + FEE_RATE) / f;
  const entryS = c.standard / (1 + FEE_RATE) / f;
  const roomO = OUR_CURVE.gradMcSol / entryO;
  const roomS = STANDARD_CURVE.gradMcSol / entryS;
  const mc = (s: number) => (solUsd > 0 ? usd(s * solUsd) : sol(s, 0));
  return (
    <section className="bundle wrap">
      <SecHead title={COPY.bundle!.title} lead={COPY.bundle!.lead} />
      <div className="bundle-card">
        <div className="seg" role="tablist" aria-label="Share of supply">
          {[0.1, 0.25, 0.5].map((v) => (
            <button key={v} role="tab" aria-selected={f === v} className={f === v ? "on" : ""} onClick={() => setF(v)}>
              {Math.round(v * 100)}%
            </button>
          ))}
          <span className="seg-l mono dim">OF SUPPLY, BOUGHT IN THE FIRST BLOCK</span>
        </div>
        <div className="bars">
          <div className="bar-row">
            <span className="bar-k">
              <b>{BRAND.name}</b>
            </span>
            <div className="bar">
              <span className="bar-fill ours" style={{ width: `${(c.ours / max) * 100}%` }} />
            </div>
            <span className="bar-v mono">{fmt(c.ours)}</span>
          </div>
          <div className="bar-row">
            <span className="bar-k muted">Standard launch</span>
            <div className="bar">
              <span className="bar-fill std" style={{ width: `${Math.min(1, c.standard / max) * 100}%` }} />
            </div>
            <span className="bar-v mono muted">{fmt(c.standard)}</span>
          </div>
        </div>
        <div className="bundle-foot">
          <Pill>{c.times.toFixed(1)}× the cost</Pill>
          <span className="muted">
            That bundle buys in at an average of <b className="mono">{mc(entryO)}</b> here, so it has <b className="mono">{roomO.toFixed(1)}×</b> of room before
            graduation. On a standard curve it buys in at <span className="mono">{mc(entryS)}</span> with <span className="mono">{roomS.toFixed(0)}×</span> of room to
            dump into.
          </span>
        </div>
      </div>
    </section>
  );
}

function Streaks() {
  return (
    <section className="streaks wrap">
      <SecHead title={COPY.streaks!.title} lead={COPY.streaks!.lead} />
      <div className="tiers">
        {STREAK_TIERS.slice(1).map((t) => (
          <div className="tier" key={t.hours}>
            <span className="tier-x mono">{t.mult}×</span>
            <span className="tier-l">held {t.label}</span>
            <span className="tier-bar">
              <span style={{ width: `${(t.mult / MAX_MULT) * 100}%` }} />
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function EndCta() {
  return (
    <section className="endcta wrap">
      <h2 className="h2">{COPY.end.title}</h2>
      <p className="muted">{COPY.end.lead}</p>
      <Link to="/launch" className="btn-primary">
        {COPY.end.button} <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}
