import { Link } from "react-router-dom";
import { Eyebrow, Panel, Pill } from "../components/Bits";
import { usePoll, useCopy } from "../lib/hooks";
import { useSite } from "../lib/site";
import { ago, short, sol, usd } from "../lib/format";
import type { Rewards as R } from "../lib/api";
import { MAX_MULT, WATCH } from "../../shared/curve";
import { BRAND, ECON, FEATURES, STREAK_TIERS } from "../../shared/brand";
import { COPY } from "../brand/copy";
import { pctText } from "../components/Live";

export default function Rewards() {
  const { data } = usePoll<R>("/api/rewards", 60_000);
  const { config, solUsd } = useSite();
  const { copied, copy } = useCopy();
  const treasury = data?.treasury ?? config?.treasury ?? null;

  return (
    <main className="page">
      <div className="wrap">
        <div className="page-head">
          <Eyebrow>{FEATURES.airdrops ? "Rewards" : "Treasury"}</Eyebrow>
          <h1 className="h-page">{COPY.rewards.title}</h1>
          <p className="lead">{COPY.rewards.lead}</p>
        </div>

        <section className="steps3">
          {steps().map((st, i) => (
            <div className="step3" key={i}>
              <span className="mono hl">{String(i + 1).padStart(2, "0")}</span>
              <h3>{st.title}</h3>
              <p>{st.text}</p>
            </div>
          ))}
        </section>

        <div className="rewards-grid">
          <Panel title="Treasury" aside="on chain">
            <div className="treasury">
              {treasury ? (
                <button className="ca-btn mono" onClick={() => copy(treasury)}>
                  {short(treasury, 6)} <span className="dim">{copied === treasury ? "copied" : "copy"}</span>
                </button>
              ) : (
                <span className="dim">Shown once {BRAND.name}'s platform is set up.</span>
              )}
              <div className="tre-stats">
                <div>
                  <span className="k">Treasury balance</span>
                  <b className="mono">{data?.treasuryBalanceSol != null ? sol(data.treasuryBalanceSol, 2) : "–"}</b>
                  {data?.treasuryBalanceSol != null && solUsd > 0 && <span className="dim mono">{usd(data.treasuryBalanceSol * solUsd)}</span>}
                </div>
                <div>
                  <span className="k">Fees waiting in LaunchLab</span>
                  <b className="mono">{data?.unclaimedFeesSol != null ? sol(data.unclaimedFeesSol, 2) : "–"}</b>
                  <span className="dim">{FEATURES.airdrops ? "moved to the treasury before each airdrop" : "claimed to the treasury in the open"}</span>
                </div>
              </div>
              {treasury && (
                <a className="more" href={`https://solscan.io/account/${treasury}`} target="_blank" rel="noreferrer">
                  Check it on Solscan ↗
                </a>
              )}
            </div>
          </Panel>

          {FEATURES.airdrops ? (
            <Panel title="Hold streak" aside="no lock needed">
              <p className="hint">Your weight is your bag times your streak. The streak is the time since this wallet last sent or sold any of the coin.</p>
              <div className="streak-rows">
                {STREAK_TIERS.map((t) => (
                  <div key={t.hours} className="streak-row">
                    <span>{t.hours === 0 ? "Under 12 hours" : `Held ${t.label}`}</span>
                    <span className="streak-bar">
                      <span style={{ width: `${(t.mult / MAX_MULT) * 100}%` }} />
                    </span>
                    <b className="mono">{t.mult}×</b>
                  </div>
                ))}
              </div>
            </Panel>
          ) : (
            <Panel title="Where the fees go">
              <dl className="sum">
                <div>
                  <dt>Treasury</dt>
                  <dd className="mono">{pctText(ECON.platformFee)} of every curve trade</dd>
                </div>
                {ECON.creatorFee > 0 && (
                  <div>
                    <dt>Creator</dt>
                    <dd className="mono">{pctText(ECON.creatorFee)} of every trade on their coin</dd>
                  </div>
                )}
                <div>
                  <dt>LaunchLab</dt>
                  <dd className="mono">0.25%</dd>
                </div>
              </dl>
            </Panel>
          )}
        </div>

        {(FEATURES.creatorBoard || FEATURES.scan) && (
          <div className="rewards-grid">
            {FEATURES.creatorBoard && (
              <Panel title="Top creators" aside="ranked by their best coin here">
                <p className="hint">Creator airdrops go to the creators whose coins hold up. A creator who funds a bundle or sells most of the dev buy is left out.</p>
                <div className="table-wrap">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Creator</th>
                        <th>Best coin</th>
                        <th className="r">Market cap</th>
                        <th className="r">Coins</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!data && (
                        <tr>
                          <td colSpan={5} className="dim">
                            Reading…
                          </td>
                        </tr>
                      )}
                      {data && !data.creators?.length && (
                        <tr>
                          <td colSpan={5} className="dim">
                            No creators yet. <Link to="/launch">Be the first →</Link>
                          </td>
                        </tr>
                      )}
                      {data?.creators?.map((c, i) => (
                        <tr key={c.creator} className={c.flagged ? "out" : ""}>
                          <td className="mono dim">{i + 1}</td>
                          <td>
                            <a className="mono" href={`https://solscan.io/account/${c.creator}`} target="_blank" rel="noreferrer">
                              {short(c.creator, 4)}
                            </a>
                            {c.flagged && <Pill tone="down">Left out</Pill>}
                          </td>
                          <td>
                            <Link className="mono hl" to={`/c/${c.bestMint}`}>
                              ${c.bestSymbol}
                            </Link>
                          </td>
                          <td className="r mono">{usd(c.bestMcUsd)}</td>
                          <td className="r mono">{c.coins}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            )}

            {FEATURES.scan && (
              <Panel title={FEATURES.airdrops ? "Left out of every airdrop" : "Bundles, named"} aside="bundlers">
                <div className="explain">
                  <div>
                    <h4>How a bundle is named</h4>
                    <p>
                      The first {WATCH.earlyBuyers} buyers of every coin are traced to their funders. One funder behind several of them, several of them credited in one
                      transaction, the creator funding them, or a burst of near-identical withdrawals from one exchange: that is a bundle.
                    </p>
                  </div>
                  <div>
                    <h4>What happens to their share</h4>
                    <p>Bundled wallets and first-block wallets under a day old are skipped. Their share goes to the other holders of that coin.</p>
                  </div>
                  <div>
                    <h4>For how long</h4>
                    <p>{WATCH.exclusionDays} days from launch, per coin.</p>
                  </div>
                </div>
              </Panel>
            )}
          </div>
        )}

        <Panel title="Receipts" aside="every payout, with its transaction" className="receipts">
          <div id="receipts" />
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>When</th>
                  <th>To</th>
                  <th className="r">Amount</th>
                  <th className="r">Transaction</th>
                </tr>
              </thead>
              <tbody>
                {!data && (
                  <tr>
                    <td colSpan={4} className="dim">
                      Reading the treasury…
                    </td>
                  </tr>
                )}
                {data && !data.receipts?.length && (
                  <tr>
                    <td colSpan={4} className="dim">
                      {FEATURES.airdrops ? "No payouts yet. The first airdrop will be announced on X before it is sent." : "No payouts yet."}
                    </td>
                  </tr>
                )}
                {data?.receipts?.map((r) => (
                  <tr key={`${r.sig}-${r.to}-${r.amount}`}>
                    <td className="mono dim">{r.at ? `${ago(r.at * 1000)} ago` : "–"}</td>
                    <td>
                      <a className="mono" href={`https://solscan.io/account/${r.to}`} target="_blank" rel="noreferrer">
                        {short(r.to, 4)}
                      </a>
                    </td>
                    <td className="r mono">
                      {r.asset === "SOL" ? sol(r.amount, 3) : `${r.amount.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${r.mint ? short(r.mint, 3) : "tokens"}`}
                    </td>
                    <td className="r">
                      <a className="mono" href={`https://solscan.io/tx/${r.sig}`} target="_blank" rel="noreferrer">
                        {short(r.sig, 5)} ↗
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </main>
  );
}

function steps() {
  if (COPY.rewards.steps?.length) return COPY.rewards.steps;
  const out = [
    {
      title: "Fees fill the treasury",
      text: `${pctText(ECON.platformFee)} of every trade on the curve goes to ${BRAND.name}'s LaunchLab fee vault, on chain, and from there to the treasury.`,
    },
  ];
  if (FEATURES.airdrops) {
    out.push({
      title: "Holders are read from the chain",
      text: "Before an airdrop each coin's biggest holders are read, weighted by their hold streak. Bundlers and fresh first-block wallets are removed.",
    });
    out.push({
      title: "Announced, then sent",
      text: "The airdrop is posted on X first, then sent from the treasury by hand. The transactions are public and show up in the receipts.",
    });
  } else {
    out.push({ title: "Claimed in the open", text: "Fees are claimed from LaunchLab to the treasury wallet with a public transaction." });
    out.push({ title: "Every payout listed", text: "Anything the treasury sends shows up in the receipts below with its transaction." });
  }
  return out;
}
