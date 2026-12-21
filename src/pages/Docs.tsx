import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Eyebrow } from "../components/Bits";
import { pctText } from "../components/Live";
import { useSite } from "../lib/site";
import { BRAND, ECON, FEATURES, STREAK_TIERS } from "../../shared/brand";
import { CUSTOM, ENFORCE, FEE_RATE, LL, MAX_DEV_BUY_SOL, OUR_CURVE, RULE, STANDARD_CURVE, WATCH, costToBuy } from "../../shared/curve";
import { COPY } from "../brand/copy";
import { pct, short, sol, usd } from "../lib/format";

// Every rule on one page. The sections follow the config: a feature that is off has no section.
export default function Docs() {
  const sections: { id: string; t: string; body: ReactNode }[] = [];
  sections.push({ id: "curve", t: COPY.docs.curve?.title ?? (CUSTOM ? "The curve" : "LaunchLab's standard curve"), body: <CurveSection /> });
  if (ENFORCE) sections.push({ id: "rule", t: "The program says no.", body: <RuleSection /> });
  if (FEATURES.scan) sections.push({ id: "watch", t: "We watch buyers and creators.", body: <WatchSection /> });
  if (FEATURES.airdrops)
    sections.push({ id: "airdrops", t: FEATURES.creatorBoard ? "Airdrops for top holders and creators." : "Airdrops for top holders.", body: <AirdropSection /> });
  if (FEATURES.oneTicker) sections.push({ id: "tickers", t: "One coin per ticker.", body: <TickerSection /> });
  sections.push({ id: "fees", t: "Fees.", body: <FeeSection /> });
  for (const x of COPY.docs.extra ?? []) sections.push({ id: x.id, t: x.title, body: x.body });
  sections.push({
    id: "faq",
    t: "Questions.",
    body: (
      <div className="faq">
        {COPY.docs.faq.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    ),
  });

  return (
    <main className="page">
      <div className="wrap docs">
        <aside className="docs-nav">
          <Eyebrow>Docs</Eyebrow>
          <nav>
            {sections.map((s, i) => (
              <a key={s.id} href={`#${s.id}`}>
                <span className="mono dim">{String(i + 1).padStart(2, "0")}</span> {navTitle(s)}
              </a>
            ))}
          </nav>
        </aside>
        <article className="docs-body">
          <h1 className="h-page">{COPY.docs.title}</h1>
          <p className="lead">{COPY.docs.lead}</p>
          {sections.map((s, i) => (
            <section id={s.id} key={s.id}>
              <span className="mono hl sec-n">{String(i + 1).padStart(2, "0")}</span>
              <h2>{s.t}</h2>
              {s.body}
            </section>
          ))}
        </article>
      </div>
    </main>
  );
}

function navTitle(s: { id: string; t: string }) {
  const map: Record<string, string> = {
    curve: `The ${BRAND.name} curve`,
    rule: "The rule on chain",
    watch: "Who we watch",
    airdrops: "Airdrops",
    tickers: "Tickers",
    fees: "Fees",
    faq: "Questions",
  };
  return map[s.id] ?? s.t;
}

function Row({ k, a, b, note }: { k: string; a: string; b?: string; note?: string }) {
  return (
    <tr>
      <td>{k}</td>
      <td className="r mono">{a}</td>
      {b !== undefined && <td className="r mono dim">{b}</td>}
      {b !== undefined && <td className="r mono hl">{note || ""}</td>}
    </tr>
  );
}

function CurveSection() {
  const { solUsd } = useSite();
  const c = OUR_CURVE;
  const cost = (f: number) => {
    const m = costToBuy(c, f);
    const s = costToBuy(STANDARD_CURVE, f);
    return <Row key={f} k={`Cost to buy ${Math.round(f * 100)}% of supply, fee in`} a={sol(m, 2)} b={sol(s, 2)} note={`${(m / s).toFixed(1)}×`} />;
  };
  const intro = COPY.docs.curve?.body ?? (
    <p>
      Every coin on {BRAND.name} launches on the same constant-product curve on Raydium LaunchLab. It opens at a market cap of {sol(c.openMcSol, 0)}
      {solUsd > 0 && ` (${usd(c.openMcSol * solUsd)} at today's SOL)`} and graduates at {sol(c.gradMcSol, 0)} after raising {sol(c.raiseSol, 1)}, when the coin moves to a
      Raydium pool.
    </p>
  );
  return (
    <>
      {intro}
      <div className="table-wrap">
        {CUSTOM ? (
          <table className="tbl docs-tbl">
            <thead>
              <tr>
                <th />
                <th className="r">{BRAND.name}</th>
                <th className="r">Standard LaunchLab</th>
                <th className="r" />
              </tr>
            </thead>
            <tbody>
              <Row k="Market cap at open" a={sol(c.openMcSol, 1)} b={sol(STANDARD_CURVE.openMcSol, 2)} />
              <Row k="Market cap at graduation" a={sol(c.gradMcSol, 1)} b={sol(STANDARD_CURVE.gradMcSol, 1)} />
              <Row k="Climb from open to graduation" a={`${c.run.toFixed(1)}×`} b={`${STANDARD_CURVE.run.toFixed(1)}×`} />
              <Row k="SOL raised to graduate" a={sol(c.raiseSol, 1)} b={sol(STANDARD_CURVE.raiseSol, 1)} />
              <Row k="Supply sold on the curve" a={pct(c.soldRate, 1)} b={pct(STANDARD_CURVE.soldRate, 1)} />
              {[0.1, 0.25, 0.5].map(cost)}
            </tbody>
          </table>
        ) : (
          <table className="tbl docs-tbl">
            <tbody>
              <Row k="Market cap at open" a={sol(c.openMcSol, 2)} />
              <Row k="Market cap at graduation" a={sol(c.gradMcSol, 1)} />
              <Row k="Climb from open to graduation" a={`${c.run.toFixed(1)}×`} />
              <Row k="SOL raised to graduate" a={sol(c.raiseSol, 1)} />
              <Row k="Supply sold on the curve" a={pct(c.soldRate, 2)} />
              <Row k="Largest dev buy" a={`${sol(MAX_DEV_BUY_SOL, 1)} · ${pctText(FEATURES.maxDevBuyShare)} of supply`} />
            </tbody>
          </table>
        )}
      </div>
      <p className="dim small">
        {CUSTOM ? `Both columns use the same ${pctText(FEE_RATE)} trade fee so only the curve differs. ` : ""}Supply is 1,000,000,000 with 6 decimals.
      </p>
    </>
  );
}

function RuleSection() {
  const { config } = useSite();
  return (
    <>
      <p>
        LaunchLab lets a platform write rules that every launch on it must meet. {BRAND.name}'s platform carries one rule, and enforcement is switched on, so the
        LaunchLab program itself rejects a launch that doesn't match. That holds for launches from this site and from any other app that uses {BRAND.name}'s platform.
      </p>
      <ul className="facts">
        <li>Supply is exactly 1,000,000,000.</li>
        <li>
          Between {(RULE.sellRateMinPpm / 1e4).toFixed(1)}% and {(RULE.sellRateMaxPpm / 1e4).toFixed(1)}% of supply is sold on the curve.
        </li>
        <li>
          Between {(RULE.raiseMinLamports / 1e9).toFixed(1)} and {(RULE.raiseMaxLamports / 1e9).toFixed(1)} SOL is raised to graduate.
        </li>
        <li>No locked allocation. Every token is either sold on the curve or goes into the graduated pool.</li>
      </ul>
      <p>
        Together these pin the open at about {sol(OUR_CURVE.openMcSol, 0)} and the climb to about {OUR_CURVE.run.toFixed(1)}×.
      </p>
      {config?.ownPlatformExpected && (
        <p>
          {BRAND.name}'s platform:{" "}
          <a className="mono" href={`https://solscan.io/account/${config.ownPlatformExpected}`} target="_blank" rel="noreferrer">
            {short(config.ownPlatformExpected, 6)} ↗
          </a>{" "}
          {config.ruleLive ? <span className="ok">· rule live</span> : <span className="dim">· rule pending</span>}
        </p>
      )}
    </>
  );
}

function WatchSection() {
  return (
    <>
      <p>
        From the first trade, and finally {WATCH.scanAfterMin} minutes after launch, a scan traces the first {WATCH.earlyBuyers} buyers of every coin to the wallets that
        funded them. The result is on every coin's page.
      </p>
      <ul className="facts">
        <li>
          <b>Same funder.</b> {WATCH.sameFunderMin} or more early buyers funded by one wallet.
        </li>
        <li>
          <b>Same transaction.</b> Several wallets credited with the coin in one transaction.
        </li>
        <li>
          <b>Creator funded.</b> An early buyer funded by the coin's creator.
        </li>
        <li>
          <b>Exchange burst.</b> {WATCH.exchangeBurstMin} or more early buyers withdrawn from one exchange within 15 minutes, in amounts within 15% of each other.
        </li>
        <li>
          <b>Fresh wallet.</b> A wallet whose first transaction was under {WATCH.freshWalletHours} hours before its buy.
        </li>
      </ul>
      {FEATURES.airdrops && (
        <p>
          Bundled wallets miss that coin's airdrops, and so do first-block wallets under a day old. The first block means the launch slot and the next{" "}
          {WATCH.firstBlockSlots}.
          {FEATURES.creatorBoard && " A creator who funded a bundle, or sold more than half of the dev buy, is left out of creator airdrops for that coin."} Exclusions
          last {WATCH.exclusionDays} days.
        </p>
      )}
    </>
  );
}

function AirdropSection() {
  return (
    <>
      <p>
        {pctText(ECON.platformFee)} of every trade on the curve goes to {BRAND.name}'s fee vault on LaunchLab. The treasury airdrops to each coin's biggest holders
        {FEATURES.creatorBoard ? " and to the top creators" : ""}. Volume and callouts earn nothing.
      </p>
      <p>
        A holder's weight is the size of the bag times the hold streak: the time since that wallet last sent or sold any of the coin, read from its token account. No lock
        and no escrow. Sell any of it and the streak starts over.
      </p>
      <div className="tiers-inline big">
        {STREAK_TIERS.map((t) => (
          <span key={t.hours} className="mono">
            {t.hours === 0 ? "under 12h" : t.label} → <b>{t.mult}×</b>
          </span>
        ))}
      </div>
      <p>
        Airdrops count what each wallet holds when they are calculated. A wallet that sold out gets nothing. Each airdrop is announced on X before it is sent from the
        treasury by hand, and every payout is on the <Link to="/rewards#receipts">receipts</Link> list with its transaction.
      </p>
    </>
  );
}

function TickerSection() {
  return (
    <ul className="facts">
      <li>While a coin launched here still trades, its ticker can't be launched here again.</li>
      <li>
        Capitalization is ignored: ${BRAND.ticker.toUpperCase()} and ${BRAND.ticker.toLowerCase()} are one ticker. Other spellings are other tickers.
      </li>
      <li>A ticker frees up after {WATCH.tickerFreeHours} hours with no trades.</li>
      <li>Only coins launched here reserve a ticker. A coin with the same ticker somewhere else does not block you.</li>
      <li>A copy launched around the site never shows on {BRAND.name}.</li>
    </ul>
  );
}

function FeeSection() {
  const lp = ECON.lp;
  const lpText =
    lp.burn >= 1
      ? "the pool's LP is burned"
      : [
          lp.burn > 0 && `${pctText(lp.burn)} of the LP is burned`,
          lp.creator > 0 && `${pctText(lp.creator)} goes to the creator`,
          lp.platform > 0 && `${pctText(lp.platform)} to the treasury`,
        ]
          .filter(Boolean)
          .join(", ");
  return (
    <ul className="facts">
      <li>
        <b>{pctText(FEE_RATE)} per trade on the curve.</b> {pctText(LL.protocolFee)} to LaunchLab
        {ECON.platformFee > 0 && `, ${pctText(ECON.platformFee)} to ${BRAND.name}'s treasury`}
        {ECON.creatorFee > 0 && `, ${pctText(ECON.creatorFee)} to the coin's creator`}.
      </li>
      <li>
        <b>Launching</b> costs only the network: about 0.03 SOL for the coin's accounts, plus your dev buy if you make one (up to {sol(MAX_DEV_BUY_SOL, 1)}).
      </li>
      <li>
        <b>At graduation</b> the coin moves to a Raydium CPMM pool. LaunchLab takes its migration fee, and {lpText}.
      </li>
    </ul>
  );
}
