import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Avatar, Eyebrow, Mc, Panel, Pill, Progress } from "../components/Bits";
import { Crystal } from "../components/Crystal";
import { usePoll } from "../lib/hooks";
import { ago, pct } from "../lib/format";
import type { Board, Coin } from "../lib/api";
import { WATCH } from "../../shared/curve";
import { BRAND, FEATURES, PROOF_LAUNCH } from "../../shared/brand";
import { COPY } from "../brand/copy";

type StatusF = "all" | "curve" | "graduated";
type SortF = "new" | "mc" | "close";

export function ScanPill({ coin }: { coin: Coin }) {
  const s = coin.scan;
  if (!s || s.state === "waiting") return <Pill tone="dim">Scan at {WATCH.scanAfterMin}m</Pill>;
  if (s.state === "error") return <Pill tone="dim">Scan pending</Pill>;
  if (s.bundled > 0)
    return (
      <Pill tone="down">
        {s.bundled} bundled · {pct(s.bundledShare, 1)}
      </Pill>
    );
  return <Pill tone="ok">{s.state === "final" ? "No bundle found" : "Scanning · clean so far"}</Pill>;
}

export function CoinCard({ c }: { c: Coin }) {
  return (
    <Link to={`/c/${c.mint}`} className="ccard">
      <div className="ccard-h">
        <Avatar coin={c} size={40} />
        <div className="ccard-t">
          <b className="mono">${c.symbol || "…"}</b>
          <span className="muted">
            {c.name || "Unnamed"} · {ago(c.createdAt)}
          </span>
        </div>
        {c.status !== "curve" && <Pill tone="ok">Graduated</Pill>}
        {c.pq && <Crystal seed={c.pq.receipt} size={38} className="ccard-cr" title="Frost crystal" />}
      </div>
      <div className="ccard-mc">
        <span className="mono">
          <Mc solValue={c.mcSol} usdValue={c.mcUsd} />
        </span>
        <span className="dim mono">{c.status === "curve" ? `${pct(c.fill, 1)} to graduate` : "on Raydium"}</span>
      </div>
      <Progress value={c.status === "curve" ? c.fill : 1} tone={c.status === "curve" ? "brand" : "ok"} />
      <div className="ccard-f">
        {c.mint === PROOF_LAUNCH && <Pill tone="ok">Proof launch</Pill>}
        {c.pq?.qsafe ? (
          <span className="qsafe">
            <i /> Q-safe
          </span>
        ) : (
          <Pill>{COPY.coin.ours}</Pill>
        )}
        {c.pq?.vault && <span className="mono dim ccard-v">vault {c.pq.vaultSol.toFixed(3)} SOL</span>}
        {FEATURES.scan && <ScanPill coin={c} />}
        {FEATURES.scan && FEATURES.creatorBoard && c.scan?.creatorFlag && <Pill tone="down">Creator left out</Pill>}
      </div>
    </Link>
  );
}

export default function Explore() {
  const { data, error } = usePoll<Board>("/api/coins", 12_000);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusF>("all");
  const [sort, setSort] = useState<SortF>("new");

  const coins = useMemo(() => {
    let list = data?.coins ?? [];
    const t = q.trim().toLowerCase().replace(/^\$/, "");
    if (t) list = list.filter((c) => c.symbol.toLowerCase().includes(t) || c.name.toLowerCase().includes(t) || c.mint.toLowerCase() === t);
    if (status === "curve") list = list.filter((c) => c.status === "curve");
    if (status === "graduated") list = list.filter((c) => c.status !== "curve");
    const mcOf = (c: Coin) => c.mcUsd ?? (c.mcSol ?? 0) * 100;
    if (sort === "mc") list = [...list].sort((a, b) => mcOf(b) - mcOf(a));
    if (sort === "close") list = [...list].filter((c) => c.status === "curve").sort((a, b) => b.fill - a.fill);
    return list;
  }, [data, q, status, sort]);

  const st = data?.stats;
  return (
    <main className="page">
      <div className="wrap">
        <div className="page-head">
          <Eyebrow>Explore</Eyebrow>
          <h1 className="h-page">{COPY.explore.title}</h1>
          <p className="lead">{COPY.explore.lead}</p>
          <span className="mono dim tiny">
            <span className="dot" /> updates every few seconds
          </span>
        </div>

        <div className="explore-grid">
          <Panel title="Coins launched here" aside={`${data?.coins?.length ?? 0} coins`}>
            <div className="search">
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" fill="none" />
                <path d="m20 20-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, ticker or address" aria-label="Search coins" />
            </div>
            <div className="filters">
              <div className="chips">
                {(["all", "curve", "graduated"] as StatusF[]).map((s) => (
                  <button key={s} className={`chip${status === s ? " on" : ""}`} onClick={() => setStatus(s)}>
                    {s === "all" ? "All" : s === "curve" ? "On the curve" : "Graduated"}
                  </button>
                ))}
              </div>
              <div className="chips">
                {(["new", "mc", "close"] as SortF[]).map((s) => (
                  <button key={s} className={`chip${sort === s ? " on" : ""}`} onClick={() => setSort(s)}>
                    {s === "new" ? "Newest" : s === "mc" ? "Market cap" : "Closest to graduating"}
                  </button>
                ))}
              </div>
            </div>
            {!data && !error && <div className="empty">Reading the chain…</div>}
            {error && !data && <div className="empty">Could not load coins right now. Retrying.</div>}
            {data && coins.length === 0 && (
              <div className="empty">
                {(data.coins?.length ?? 0) === 0 ? (
                  <>
                    No coins yet. <Link to="/launch">Launch the first one →</Link>
                  </>
                ) : (
                  "Nothing matches."
                )}
              </div>
            )}
            <div className="cgrid">
              {coins.map((c) => (
                <CoinCard key={c.mint} c={c} />
              ))}
            </div>
          </Panel>

          <aside className="explore-r">
            <div className="stat4">
              <div>
                <b className="mono">{st?.launched ?? "–"}</b>
                <span>launched</span>
              </div>
              <div>
                <b className="mono">{st?.onCurve ?? "–"}</b>
                <span>on the curve</span>
              </div>
              <div>
                <b className="mono">{st?.graduated ?? "–"}</b>
                <span>graduated</span>
              </div>
              {FEATURES.scan ? (
                <div>
                  <b className="mono down">{st?.bundlersCaught ?? "–"}</b>
                  <span>bundlers caught</span>
                </div>
              ) : (
                <div>
                  <b className="mono">{st ? (st.launched ? Math.round((st.graduated / st.launched) * 100) + "%" : "–") : "–"}</b>
                  <span>graduation rate</span>
                </div>
              )}
            </div>
            {FEATURES.scan ? (
              <Panel title="How bundlers are caught" aside="every coin here">
                <div className="explain">
                  <div>
                    <h4>How a bundle is named</h4>
                    <p>
                      {WATCH.scanAfterMin} minutes after launch, the first {WATCH.earlyBuyers} buyers are traced to the wallets that funded them. Buyers sharing one
                      funder, credited in one transaction, funded by the creator, or a burst of similar withdrawals from one exchange are named a bundle.
                    </p>
                  </div>
                  <div>
                    <h4>{FEATURES.airdrops ? "Who airdrops skip" : "What the scan shows"}</h4>
                    <p>
                      {FEATURES.airdrops
                        ? "Bundled wallets, and first-block wallets under a day old. What they would have earned goes to the other holders."
                        : "Every early buyer, who funded it, and whether it was flagged. It is on every coin's page."}
                    </p>
                  </div>
                  {FEATURES.creatorBoard && (
                    <div>
                      <h4>When a creator is left out</h4>
                      <p>A creator who funded a bundle, or sold more than half of the dev buy, gets no creator airdrops for that coin.</p>
                    </div>
                  )}
                  {FEATURES.airdrops && (
                    <div>
                      <h4>How long it lasts</h4>
                      <p>Every coin's exclusions last {WATCH.exclusionDays} days.</p>
                    </div>
                  )}
                  <Link to="/docs#watch" className="more">
                    The full rules →
                  </Link>
                </div>
              </Panel>
            ) : (
              <Panel title={`How ${BRAND.name} works`}>
                <div className="explain">
                  <div>
                    <h4>One curve for every coin</h4>
                    <p>Every coin here launches on the same LaunchLab curve and graduates to a Raydium pool when the curve fills.</p>
                  </div>
                  <Link to="/docs" className="more">
                    The full rules →
                  </Link>
                </div>
              </Panel>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
