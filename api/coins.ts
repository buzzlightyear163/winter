import { WATCH } from "../shared/curve";
import { FEATURES } from "../shared/brand";
import { HttpError, handle, launchApi, ownPlatformId, rpcBatch } from "./_lib/solana";
import { cached, listJson } from "./_lib/store";
import { type CoinRow, loadCoins } from "./_lib/coins";
import { attachPq } from "./_lib/pq";

// Every coin launched here: this project's platform and curve. With FEATURES.oneTicker, one coin per ticker.
// The project's own coin trades on Raydium LaunchLab and is not listed here.

export async function ourCoins(): Promise<{ coins: CoinRow[]; hidden: CoinRow[] }> {
  return cached("coins", 15_000, async () => {
    const registry = await listJson<{ mint: string }>("launches/");
    const mints = registry.map((r) => r.mint);
    const own = ownPlatformId();
    if (own) {
      try {
        for (const sort of ["new", "lastTrade"]) {
          const d = await launchApi<{ rows: any[] }>(`/get/list?sort=${sort}&size=100&mintType=default&includeNsfw=true&platformId=${own.toBase58()}`);
          for (const r of d.rows || []) mints.push(r.mint);
        }
      } catch {}
    }
    const rows = await loadCoins(mints, { withScans: true });
    const ownId = own?.toBase58();
    const eligible = rows.filter((r) => r.isOurs && (!ownId || r.platformId === ownId)).sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
    // One coin per ticker: the first launch keeps it, later copies are hidden.
    const seen = new Set<string>();
    const coins: CoinRow[] = [];
    const hidden: CoinRow[] = [];
    for (const r of eligible) {
      const t = (r.symbol || "").toUpperCase();
      if (FEATURES.oneTicker && t && seen.has(t)) hidden.push(r);
      else {
        if (t) seen.add(t);
        coins.push(r);
      }
    }
    coins.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    await attachPq(coins).catch(() => {});
    return { coins, hidden };
  });
}

// Is a ticker free to launch here? Taken while a coin launched here with it has traded in the last 24 hours.
export async function tickerStatus(symbol: string) {
  const t = symbol.trim().replace(/^\$/, "").toUpperCase();
  if (!t) throw new HttpError(400, "Ticker is empty.");
  if (!FEATURES.oneTicker) return { ticker: t, free: true as const };
  const { coins } = await ourCoins();
  const same = coins.filter((c) => (c.symbol || "").toUpperCase() === t);
  if (!same.length) return { ticker: t, free: true as const };
  const lasts = await rpcBatch<{ blockTime: number | null }[]>(same.map((c) => ({ method: "getSignaturesForAddress", params: [c.mint, { limit: 1 }] })));
  const now = Date.now() / 1000;
  for (let i = 0; i < same.length; i++) {
    const last = lasts[i]?.[0]?.blockTime ?? null;
    if (last == null || now - last < WATCH.tickerFreeHours * 3600)
      return { ticker: t, free: false as const, by: { mint: same[i].mint, name: same[i].name, lastTradeAt: last } };
  }
  return { ticker: t, free: true as const };
}

export default handle(async (req, res) => {
  if (req.query.ticker) {
    res.setHeader("Cache-Control", "no-store");
    return tickerStatus(String(req.query.ticker).slice(0, 12));
  }
  const { coins } = await ourCoins();
  res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=30");
  return {
    at: Date.now(),
    coins,
    stats: {
      launched: coins.length,
      onCurve: coins.filter((c) => c.status === "curve").length,
      graduated: coins.filter((c) => c.status !== "curve").length,
      bundlersCaught: coins.reduce((s, c) => s + (c.scan?.bundled ?? 0), 0),
    },
  };
});
