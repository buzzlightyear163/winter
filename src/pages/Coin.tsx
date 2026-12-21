import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { Avatar, Mc, Panel, Pill, Progress } from "../components/Bits";
import { ScanPill } from "./Explore";
import { usePoll, useCopy } from "../lib/hooks";
import { useSite } from "../lib/site";
import { ago, pct, short, sol, tokens } from "../lib/format";
import type { Buyer, CoinDetail, Holder } from "../lib/api";
import { WATCH } from "../../shared/curve";
import { BRAND, FEATURES, PROOF_LAUNCH, STREAK_TIERS } from "../../shared/brand";
import { COPY } from "../brand/copy";
import { ACTIVE_THEME } from "../lib/preview";
import { CoinPq } from "../brand/CoinPq";

const FLAG_LABEL: Record<string, string> = {
  "same-funder": "Same funder",
  "same-tx": "Same transaction",
  "exchange-burst": "Exchange burst",
  "fresh-wallet": "Fresh wallet",
  "creator-funded": "Funded by creator",
  creator: "Creator",
  flipped: "Sold right away",
};

const EXCL_LABEL: Record<string, string> = {
  bundled: "Bundled",
  "first-block-fresh": "First block, fresh wallet",
  "creator-flagged": "Creator left out",
  program: "Pool or program",
};

function streak(secs: number | null, exact: boolean) {
  if (secs == null) return "–";
  const h = secs / 3600;
  const txt = h < 1 ? `${Math.max(1, Math.round(secs / 60))}m` : h < 48 ? `${Math.floor(h)}h` : `${Math.floor(h / 24)}d`;
  return exact ? txt : `${txt}+`;
}

export default function CoinPage() {
  const { mint = "" } = useParams();
  const { data, error } = usePoll<CoinDetail>(`/api/coin?mint=${mint}`, 15_000);
  const { config, solUsd } = useSite();
  const { copied, copy } = useCopy();
  const c = data?.coin;

  useEffect(() => {
    if (c?.symbol) document.title = `$${c.symbol} · ${BRAND.name}`;
  }, [c?.symbol]);

  if (error && !data)
    return (
      <main className="page">
        <div className="wrap">
          <div className="empty big">
            {error.includes("not on LaunchLab") ? "This coin is not on Raydium LaunchLab." : "Could not load this coin right now."}{" "}
            <Link to="/live">Back to Explore →</Link>
          </div>
        </div>
      </main>
    );
  if (!c)
    return (
      <main className="page">
        <div className="wrap">
          <div className="empty big">Reading the chain…</div>
        </div>
      </main>
    );

  const isToken = !!config?.ca && c.mint === config.ca;
  const isProof = !!PROOF_LAUNCH && c.mint === PROOF_LAUNCH;
  const ours = c.isOurs || isToken;
  const scan = data?.scan;
  const holders = data?.holders?.list ?? [];
  const raydium = `https://raydium.io/launchpad/token/?mint=${c.mint}`;
  const axiom = `https://axiom.trade/meme/${c.poolId}`;
  const dex = `https://dexscreener.com/solana/${c.mint}`;

  return (
    <main className="page">
      <div className="wrap">
        <div className="coin-head">
          <Avatar coin={c} size={64} />
          <div className="coin-t">
            <div className="coin-tt">
              <h1>{c.name || "Unnamed"}</h1>
              <span className="mono hl">${c.symbol}</span>
              {c.status === "curve" ? <Pill>On the curve</Pill> : <Pill tone="ok">Graduated</Pill>}
              {isToken ? <Pill>${BRAND.ticker} token</Pill> : c.isOurs ? <Pill>{COPY.coin.ours}</Pill> : <Pill tone="down">Not a {BRAND.name} launch</Pill>}
              {isProof && <Pill tone="ok">Proof launch</Pill>}
              {c.pq?.qsafe && (
                <span className="qsafe">
                  <i /> Q-safe
                </span>
              )}
            </div>
            <div className="coin-meta">
              <button className="ca-btn mono" onClick={() => copy(c.mint)} title="Copy contract address">
                {short(c.mint, 6)} <span className="dim">{copied === c.mint ? "copied" : "copy"}</span>
              </button>
              <span className="dim">launched {ago(c.createdAt)} ago</span>
              {c.website && (
                <a href={c.website} target="_blank" rel="noreferrer">
                  Website
                </a>
              )}
              {c.twitter && (
                <a href={c.twitter} target="_blank" rel="noreferrer">
                  X
                </a>
              )}
              {c.telegram && (
                <a href={c.telegram} target="_blank" rel="noreferrer">
                  Telegram
                </a>
              )}
            </div>
          </div>
          <div className="coin-trade">
            <a className="btn-primary" href={raydium} target="_blank" rel="noreferrer">
              Trade on Raydium <span aria-hidden="true">↗</span>
            </a>
            <a className="btn-ghost" href={axiom} target="_blank" rel="noreferrer">
              Axiom
            </a>
            <a className="btn-ghost" href={dex} target="_blank" rel="noreferrer">
              Chart
            </a>
          </div>
        </div>

        {isProof && (
          <div className="notice hl">
            {COPY.coin.proofNote}
            {config?.ca && (
              <>
                {" "}
                <Link to={`/c/${config.ca}`}>${BRAND.ticker} is here →</Link>
              </>
            )}
          </div>
        )}
        {isToken && <div className="notice hl">{COPY.coin.tokenNote}</div>}
        {!ours && <div className="notice">{COPY.coin.notOurs}</div>}
        {ours && <CoinPq coin={c} />}

        <div className="coin-stats">
          <div>
            <span className="k">Market cap</span>
            <b className="mono">
              <Mc solValue={c.mcSol} usdValue={c.mcUsd} />
            </b>
            {c.mcSol != null && solUsd > 0 && <span className="dim mono">{sol(c.mcSol, 1)}</span>}
          </div>
          <div className="wide">
            <span className="k">{c.status === "curve" ? "To graduation" : "Graduated"}</span>
            <b className="mono">{c.status === "curve" ? pct(c.fill, 1) : "100%"}</b>
            <Progress value={c.status === "curve" ? c.fill : 1} tone={c.status === "curve" ? "brand" : "ok"} />
            <span className="dim mono">
              {sol(c.raisedSol, 1)} of {sol(c.raiseSol, 1)} raised
            </span>
          </div>
          <div>
            <span className="k">Curve</span>
            <b className="mono sm">
              {sol(c.startMcSol, 0)} → {sol(c.gradMcSol, 0)}
            </b>
            <span className="dim mono">{(c.gradMcSol / c.startMcSol).toFixed(1)}× open to graduation</span>
          </div>
          {FEATURES.scan ? (
            <div>
              <span className="k">First block</span>
              <b className="mono">{scan ? `${scan.firstBlock} buyers` : "–"}</b>
              <ScanPill coin={c} />
            </div>
          ) : (
            <div>
              <span className="k">Creator</span>
              <b className="mono sm">
                <a href={`https://solscan.io/account/${c.creator}`} target="_blank" rel="noreferrer">
                  {short(c.creator, 4)}
                </a>
              </b>
              <span className="dim mono">launched {ago(c.createdAt)} ago</span>
            </div>
          )}
        </div>

        <div className={`coin-grid${ours && FEATURES.scan ? "" : " solo"}`}>
          <div className="coin-l">
            <Panel
              title="Chart"
              aside={
                <a href={dex} target="_blank" rel="noreferrer">
                  DexScreener ↗
                </a>
              }
              className="chart-panel"
            >
              <iframe
                title="Price chart"
                src={`https://dexscreener.com/solana/${c.mint}?embed=1&loadChartSettings=0&trades=0&tabs=0&info=0&chartLeftToolbar=0&chartTheme=${ACTIVE_THEME.mode}&theme=${ACTIVE_THEME.mode}&chartStyle=1&chartType=usd&interval=1`}
                loading="lazy"
              />
            </Panel>

            {ours && FEATURES.airdrops && (
              <Panel title="Airdrop board" aside={data?.holders ? `read ${ago(data.holders.at)} ago` : "reading"}>
                <p className="hint">The biggest holders right now, weighted by how long each has held without selling. Airdrops from the treasury follow this weight.</p>
                <div className="table-wrap">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Wallet</th>
                        <th className="r">Holds</th>
                        <th className="r">Streak</th>
                        <th className="r">Weight</th>
                        <th className="r">Airdrop share</th>
                      </tr>
                    </thead>
                    <tbody>
                      {holders.length === 0 && (
                        <tr>
                          <td colSpan={5} className="dim">
                            {data?.holders?.unavailable
                              ? "Couldn't read holders right now. Retrying shortly."
                              : data?.holders
                                ? "No holders yet."
                                : "Reading holders from the chain…"}
                          </td>
                        </tr>
                      )}
                      {holders.map((h: Holder) => (
                        <tr key={h.wallet} className={h.excluded ? "out" : ""}>
                          <td>
                            <a className="mono" href={`https://solscan.io/account/${h.wallet}`} target="_blank" rel="noreferrer">
                              {short(h.wallet, 4)}
                            </a>
                            {h.wallet === c.creator && <Pill tone="dim">dev</Pill>}
                            {h.excluded && <Pill tone={h.excluded === "program" ? "dim" : "down"}>{EXCL_LABEL[h.excluded]}</Pill>}
                          </td>
                          <td className="r mono">{pct(h.share, 2)}</td>
                          <td className="r mono">{h.excluded === "program" ? "–" : streak(h.streakSecs, h.streakExact)}</td>
                          <td className="r mono">{h.excluded ? "–" : `${h.mult}×`}</td>
                          <td className="r mono">{h.excluded ? "0%" : pct(h.airdropShare, 1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="tiers-inline">
                  {STREAK_TIERS.slice(1).map((t) => (
                    <span key={t.hours} className="mono">
                      {t.label} → <b>{t.mult}×</b>
                    </span>
                  ))}
                </div>
              </Panel>
            )}
          </div>

          {ours && FEATURES.scan && (
            <aside className="coin-r">
              {ours && FEATURES.scan && (
                <Panel title="First-block scan" aside={scan ? (scan.state === "final" ? "final" : scan.state === "early" ? "early read" : "pending") : "–"}>
                  {!scan && <p className="hint">Reading the first block from the chain…</p>}
                  {scan && (
                    <>
                      <div className="scan-sum">
                        <div>
                          <b className="mono">{scan.buyers}</b>
                          <span>early buyers traced</span>
                        </div>
                        <div>
                          <b className={`mono ${scan.bundled ? "down" : "ok"}`}>{scan.bundled}</b>
                          <span>bundled · {pct(scan.bundledShare, 1)} of supply</span>
                        </div>
                      </div>
                      {scan.state === "early" && <p className="hint small">Early read. The scan is final {WATCH.scanAfterMin} minutes after launch.</p>}
                      <ul className="buyers">
                        {scan.buyersList.slice(0, 20).map((b: Buyer) => (
                          <li key={b.wallet} className={b.bundled ? "bad" : ""}>
                            <div className="b-top">
                              <a className="mono" href={`https://solscan.io/account/${b.wallet}`} target="_blank" rel="noreferrer">
                                {short(b.wallet, 4)}
                              </a>
                              <span className="mono dim">{pct(b.share, 2)}</span>
                              {b.firstBlock && <Pill tone="dim">1st block</Pill>}
                            </div>
                            <div className="b-sub">
                              {b.funder ? (
                                <span className="dim">
                                  funded by{" "}
                                  <a className="mono" href={`https://solscan.io/account/${b.funder}`} target="_blank" rel="noreferrer">
                                    {b.funderLabel || short(b.funder, 4)}
                                  </a>
                                </span>
                              ) : (
                                <span className="dim">{b.flags.includes("creator") ? "creator" : "older wallet"}</span>
                              )}
                              {b.flags
                                .filter((f) => f !== "creator")
                                .map((f) => (
                                  <Pill key={f} tone={f === "fresh-wallet" || f === "flipped" ? "dim" : "down"}>
                                    {FLAG_LABEL[f]}
                                  </Pill>
                                ))}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </Panel>
              )}
              {ours && FEATURES.scan && scan && (
                <Panel title="Creator">
                  <dl className="sum">
                    <div>
                      <dt>Wallet</dt>
                      <dd>
                        <a className="mono" href={`https://solscan.io/account/${c.creator}`} target="_blank" rel="noreferrer">
                          {short(c.creator, 4)}
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt>Dev buy</dt>
                      <dd className="mono">{scan.devBuy > 0 ? `${tokens(scan.devBuy)} tokens` : "None"}</dd>
                    </div>
                    <div>
                      <dt>Still holds</dt>
                      <dd className="mono">{scan.devHolds == null ? "–" : `${tokens(scan.devHolds)} tokens`}</dd>
                    </div>
                    {FEATURES.creatorBoard && (
                      <div>
                        <dt>Creator airdrops</dt>
                        <dd>
                          {scan.creatorFlag === "funded-bundle" ? (
                            <Pill tone="down">Left out · funded a bundle</Pill>
                          ) : scan.creatorFlag === "sold-dev-buy" ? (
                            <Pill tone="down">Left out · sold the dev buy</Pill>
                          ) : (
                            <Pill tone="ok">In line</Pill>
                          )}
                        </dd>
                      </div>
                    )}
                  </dl>
                </Panel>
              )}
            </aside>
          )}
        </div>
      </div>
    </main>
  );
}
