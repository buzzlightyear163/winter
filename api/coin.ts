import { waitUntil } from "@vercel/functions";
import { HttpError, handle, tokenCa, pk } from "./_lib/solana";
import { FEATURES } from "../shared/brand";
import { putJson, readJson } from "./_lib/store";
import { loadCoins } from "./_lib/coins";
import { attachPq } from "./_lib/pq";
import { getScan, type Scan } from "./_lib/scan";
import { loadHolders } from "./_lib/holders";

type Holders = Awaited<ReturnType<typeof loadHolders>>;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

// One coin: pool state, the first-block scan (FEATURES.scan) and the airdrop board (FEATURES.airdrops).
// Slow chain reads keep running after the response (waitUntil) and are stored, so the next load has them.
export default handle(async (req, res) => {
  const mint = pk(req.query.mint, "mint").toBase58();
  const [coin] = await loadCoins([mint], { withScans: true });
  if (!coin) throw new HttpError(404, "This coin is not on LaunchLab.");
  await attachPq([coin]).catch(() => {});
  const isOurs = coin.isOurs || (!!tokenCa() && mint === tokenCa());
  let scan: Scan | null = null;
  let holders: Holders | null = null;
  if (isOurs && (FEATURES.scan || FEATURES.airdrops)) {
    const scanP = getScan(coin).catch(() => null);
    waitUntil(scanP);
    scan = (await withTimeout(scanP, 9000)) ?? (await readJson<Scan>(`scans/${mint}.json`));
    const sc = scan;
    const holdersP = (async () => {
      if (!FEATURES.airdrops) return null;
      const stored = await readJson<Holders>(`holders/${mint}.json`);
      if (stored && Date.now() - stored.at < 5 * 60_000) return stored;
      const fresh = await loadHolders(coin, sc);
      if (fresh.list.length) await putJson(`holders/${mint}.json`, fresh);
      return fresh.list.length ? fresh : (stored ?? fresh);
    })().catch(() => null);
    waitUntil(holdersP);
    holders = await withTimeout(holdersP, 9000);
    if (scan)
      coin.scan = {
        state: scan.state,
        scannedAt: scan.scannedAt,
        buyers: scan.buyers,
        firstBlock: scan.firstBlock,
        bundled: scan.bundled,
        bundledShare: scan.bundledShare,
        creatorFlag: scan.creatorFlag,
      };
  }
  res.setHeader("Cache-Control", "s-maxage=8, stale-while-revalidate=30");
  return { coin, scan, holders, now: Math.floor(Date.now() / 1000) };
});
