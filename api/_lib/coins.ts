import { PublicKey } from "@solana/web3.js";
import { LAUNCHPAD_PROGRAM, LaunchpadPool, getPdaLaunchpadPoolId } from "@raydium-io/raydium-sdk-v2";
import { NATIVE_MINT } from "@solana/spl-token";
import { isOurCurve } from "../../shared/curve";
import { connection, launchApi, ownPlatformId } from "./solana";
import { readJson } from "./store";

export type ScanSummary = {
  state: "waiting" | "early" | "final" | "error";
  scannedAt: number | null;
  buyers: number;
  firstBlock: number;
  bundled: number;
  bundledShare: number;
  creatorFlag: null | "funded-bundle" | "sold-dev-buy";
};

export type CoinRow = {
  mint: string;
  poolId: string;
  name: string;
  symbol: string;
  image: string | null;
  creator: string;
  createdAt: number | null; // ms
  platformId: string;
  status: "curve" | "graduating" | "graduated";
  mcSol: number | null;
  mcUsd: number | null;
  fill: number; // 0..1 curve progress
  raiseSol: number;
  raisedSol: number;
  startMcSol: number;
  gradMcSol: number;
  isOurs: boolean; // on this platform (when it is set up) and on this project's curve
  scan: ScanSummary | null;
  website?: string;
  twitter?: string;
  telegram?: string;
  description?: string;
  pq?: import("./pq").CoinPq | null; // WINTER: signed receipt and Winternitz vault
};

function n(b: { toString(): string }) {
  return Number(b.toString());
}

export function poolIdFor(mint: string) {
  return getPdaLaunchpadPoolId(LAUNCHPAD_PROGRAM, new PublicKey(mint), NATIVE_MINT).publicKey;
}

function fromPool(mint: string, poolId: PublicKey, p: ReturnType<typeof LaunchpadPool.decode>, ownId: string | null): CoinRow {
  const supply = n(p.supply);
  const vA = n(p.virtualA),
    vB = n(p.virtualB),
    rA = n(p.realA),
    rB = n(p.realB);
  const priceLamportsPerRaw = (vB + rB) / (vA - rA);
  const mcSol = (priceLamportsPerRaw * supply) / 1e9;
  const startMcSol = ((vB / vA) * supply) / 1e9;
  const sellA = n(p.totalSellA),
    locked = n(p.vestingSchedule.totalLockedAmount),
    raise = n(p.totalFundRaisingB);
  const migrateAmt = supply - sellA - locked;
  const gradMcSol = migrateAmt > 0 ? (((raise - n(p.migrateFee)) / migrateAmt) * supply) / 1e9 : 0;
  const status = p.status === 0 ? "curve" : p.status === 1 ? "graduating" : "graduated";
  return {
    mint,
    poolId: poolId.toBase58(),
    name: "",
    symbol: "",
    image: null,
    creator: p.creator.toBase58(),
    createdAt: null,
    platformId: p.platformId.toBase58(),
    status,
    mcSol: status === "curve" ? mcSol : status === "graduating" ? gradMcSol : null,
    mcUsd: null,
    fill: Math.min(1, raise > 0 ? rB / raise : 0),
    raiseSol: raise / 1e9,
    raisedSol: rB / 1e9,
    startMcSol,
    gradMcSol,
    isOurs: isOurCurve(supply, sellA, raise, locked) && (!ownId || p.platformId.toBase58() === ownId),
    scan: null,
  };
}

async function chunked<T, R>(items: T[], size: number, fn: (c: T[]) => Promise<R[]>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await fn(items.slice(i, i + size))));
  return out;
}

export async function loadCoins(mints: string[], opts: { withScans?: boolean } = {}): Promise<CoinRow[]> {
  const uniq = Array.from(new Set(mints)).slice(0, 300);
  if (!uniq.length) return [];
  const conn = connection();
  const poolIds = uniq.map((m) => poolIdFor(m));
  const ownId = ownPlatformId()?.toBase58() ?? null;
  const accs = await chunked(poolIds, 100, (c) => conn.getMultipleAccountsInfo(c));
  const rows: CoinRow[] = [];
  uniq.forEach((mint, i) => {
    const a = accs[i];
    if (!a) return;
    try {
      rows.push(fromPool(mint, poolIds[i], LaunchpadPool.decode(a.data), ownId));
    } catch {}
  });

  // Names, images and links from Raydium's LaunchLab index.
  await chunked(rows, 40, async (c) => {
    try {
      const d = await launchApi<{ rows: any[] }>(`/get/by/mints?ids=${c.map((r) => r.mint).join(",")}`);
      for (const api of d.rows || []) {
        const row = c.find((r) => r.mint === api.mint);
        if (!row) continue;
        row.name = api.name || row.name;
        row.symbol = api.symbol || row.symbol;
        row.image = api.imgUrl || null;
        row.createdAt = api.createAt ?? null;
        row.website = api.website || undefined;
        row.twitter = api.twitter || undefined;
        row.telegram = api.telegram || undefined;
        row.description = api.description || undefined;
      }
    } catch {}
    return [];
  });

  // Market caps of graduated coins from DexScreener.
  const grads = rows.filter((r) => r.status === "graduated");
  await chunked(grads, 30, async (c) => {
    try {
      const r = await fetch(`https://api.dexscreener.com/tokens/v1/solana/${c.map((x) => x.mint).join(",")}`);
      const pairs: any[] = await r.json();
      for (const row of c) {
        const best = pairs.filter((p) => p?.baseToken?.address === row.mint).sort((a, b) => (b?.liquidity?.usd || 0) - (a?.liquidity?.usd || 0))[0];
        if (best?.marketCap) row.mcUsd = Number(best.marketCap);
      }
    } catch {}
    return [];
  });

  if (opts.withScans) {
    await Promise.all(
      rows.map(async (row) => {
        const s = await readJson<any>(`scans/${row.mint}.json`);
        if (s) {
          row.scan = {
            state: s.state,
            scannedAt: s.scannedAt ?? null,
            buyers: s.buyers ?? 0,
            firstBlock: s.firstBlock ?? 0,
            bundled: s.bundled ?? 0,
            bundledShare: s.bundledShare ?? 0,
            creatorFlag: s.creatorFlag ?? null,
          };
        }
      }),
    );
  }
  return rows;
}
