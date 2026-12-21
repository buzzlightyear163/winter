import { PublicKey } from "@solana/web3.js";
import { LAUNCHPAD_PROGRAM, getPdaLaunchpadAuth } from "@raydium-io/raydium-sdk-v2";
import { SUPPLY_TOKENS, WATCH } from "../../shared/curve";
import type { CoinRow, ScanSummary } from "./coins";
import { PUBLIC_RPC, rpcBatch } from "./solana";
import { putJson, readJson } from "./store";

// "Who we watch": the first buyers of a coin traced to the wallets that funded them.

export type Flag = "same-funder" | "same-tx" | "exchange-burst" | "fresh-wallet" | "creator-funded" | "creator" | "flipped";

export type Buyer = {
  wallet: string;
  slot: number;
  at: number | null; // unix s
  tokens: number;
  sold: number; // sold again within the scanned trades
  share: number;
  firstBlock: boolean;
  funder: string | null;
  funderLabel: string | null;
  fundedSol: number | null;
  fundedAt: number | null;
  ageHours: number | null; // wallet age at its first buy
  flags: Flag[];
  bundled: boolean;
};

export type Scan = ScanSummary & {
  mint: string;
  createSlot: number | null;
  creator: string;
  devBuy: number;
  devHolds: number | null;
  buyersList: Buyer[];
};

// Hot wallets of the big exchanges. Many unrelated people withdraw from these, so sharing one is not a bundle on its own.
export const EXCHANGES: Record<string, string> = {
  "5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9": "Binance",
  "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM": "Binance",
  H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS: "Coinbase",
  "2AQdpHJ2JpcEgPiATUXjQxA8QmafFegfQwSLWSprPicm": "Coinbase",
  GJRs4FwHtemZ5ZE9x3FNvJ8TMwitKTh21yxdRPqn7npE: "Coinbase",
  "5VCwKtCXgCJ6kit5FybXjvriW3xELsFDhYrPSqtJNmcD": "OKX",
  is6MTRHEgyFLNTfYcuV4QBWLjrZBfmhVNYR6ccgr8KV: "OKX",
  AC5RDfQFmDS1deWZos921JfqscXdByf8BKHs5ACWjtW2: "Bybit",
  FWznbcNXWQuHTawe9RxvQ2LdCENssh12dsznf4RiouN5: "Kraken",
  BmFdpraQhkiDQE6SnfG5omcA1VwzqfXrwtNYBwWTymy6: "KuCoin",
  u6PJ8DtQuPFnfmwHbGFULQ4u4EgjDiyYKjVEsynXq2w: "Gate",
  ASTyfSima4LLAdDgoFGkgqoKowG1LZFDr9fAQrg7iaJZ: "MEXC",
  A77HErqtfN1hLLpvZ9pCtu66FEtM8BveoaKbbMoZ4RiR: "Bitget",
};

export const AUTH = getPdaLaunchpadAuth(LAUNCHPAD_PROGRAM).publicKey.toBase58();

type Sig = { signature: string; slot: number; blockTime: number | null; err: unknown };

async function oldestSignatures(address: string, maxPages = 8): Promise<{ sigs: Sig[]; complete: boolean }> {
  let before: string | undefined;
  let last: Sig[] = [];
  for (let page = 0; page < maxPages; page++) {
    const [res] = await rpcBatch<Sig[]>([{ method: "getSignaturesForAddress", params: [address, { limit: 1000, ...(before ? { before } : {}) }] }]);
    const sigs = res || [];
    if (!sigs.length) return { sigs: last.slice().reverse(), complete: true };
    if (sigs.length < 1000) return { sigs: sigs.slice().reverse(), complete: true };
    last = sigs;
    before = sigs[sigs.length - 1].signature;
  }
  return { sigs: last.slice().reverse(), complete: false };
}

function keyOf(k: any): string {
  return typeof k === "string" ? k : (k?.pubkey ?? "");
}

// Token deltas per owner for one mint in one parsed transaction.
export function tokenDeltas(tx: any, mint: string): Map<string, number> {
  const m = new Map<string, number>();
  const pre = tx?.meta?.preTokenBalances || [];
  const post = tx?.meta?.postTokenBalances || [];
  for (const b of post) if (b.mint === mint && b.owner) m.set(b.owner, (m.get(b.owner) || 0) + Number(b.uiTokenAmount?.uiAmount || 0));
  for (const b of pre) if (b.mint === mint && b.owner) m.set(b.owner, (m.get(b.owner) || 0) - Number(b.uiTokenAmount?.uiAmount || 0));
  return m;
}

// Who sent SOL into `wallet` in its first transaction, and how much.
function funderOf(tx: any, wallet: string): { funder: string | null; sol: number | null } {
  if (!tx) return { funder: null, sol: null };
  const keys: string[] = (tx.transaction?.message?.accountKeys || []).map(keyOf);
  const ixs: any[] = [...(tx.transaction?.message?.instructions || []), ...((tx.meta?.innerInstructions || []) as any[]).flatMap((x: any) => x.instructions || [])];
  for (const ix of ixs) {
    const info = ix?.parsed?.info;
    if (ix?.program === "system" && (ix?.parsed?.type === "transfer" || ix?.parsed?.type === "transferWithSeed") && info?.destination === wallet) {
      return { funder: info.source, sol: Number(info.lamports || 0) / 1e9 };
    }
    if (ix?.program === "system" && ix?.parsed?.type === "createAccount" && info?.newAccount === wallet) {
      return { funder: info.source, sol: Number(info.lamports || 0) / 1e9 };
    }
  }
  // Fall back to balance changes: the account that lost the most SOL while the wallet gained.
  const pre: number[] = tx.meta?.preBalances || [];
  const post: number[] = tx.meta?.postBalances || [];
  const wi = keys.indexOf(wallet);
  if (wi < 0 || post[wi] - pre[wi] <= 0) return { funder: keys[0] && keys[0] !== wallet ? keys[0] : null, sol: null };
  let best = -1;
  let drop = 0;
  keys.forEach((k, i) => {
    if (k === wallet) return;
    const d = pre[i] - post[i];
    if (d > drop) {
      drop = d;
      best = i;
    }
  });
  return { funder: best >= 0 ? keys[best] : null, sol: (post[wi] - pre[wi]) / 1e9 };
}

export async function runScan(coin: CoinRow): Promise<Scan> {
  const nowS = Math.floor(Date.now() / 1000);
  const base: Scan = {
    mint: coin.mint,
    state: "waiting",
    scannedAt: Date.now(),
    buyers: 0,
    firstBlock: 0,
    bundled: 0,
    bundledShare: 0,
    creatorFlag: null,
    createSlot: null,
    creator: coin.creator,
    devBuy: 0,
    devHolds: null,
    buyersList: [],
  };

  const { sigs, complete } = await oldestSignatures(coin.poolId);
  if (!sigs.length) return base;
  if (!complete) return { ...base, state: "error" };
  const ok = sigs.filter((s) => !s.err);
  const createSlot = ok[0]?.slot ?? sigs[0].slot;
  const createdAt = ok[0]?.blockTime ?? null;
  const early = ok.slice(0, PUBLIC_RPC ? 26 : 32);
  const txs = await rpcBatch<any>(
    early.map((s) => ({ method: "getTransaction", params: [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" }] })),
  );

  const buyers = new Map<string, Buyer>();
  const sameTx: string[][] = [];
  let devBuy = 0;
  txs.forEach((tx, i) => {
    if (!tx) return;
    const deltas = tokenDeltas(tx, coin.mint);
    const credited: string[] = [];
    for (const [owner, d] of deltas) {
      if (owner === AUTH) continue;
      if (d < 0) {
        const b = buyers.get(owner);
        if (b) b.sold += -d;
        continue;
      }
      if (d === 0) continue;
      credited.push(owner);
      if (owner === coin.creator && early[i].slot <= createSlot + WATCH.firstBlockSlots) devBuy += d;
      const prev = buyers.get(owner);
      if (prev) {
        prev.tokens += d;
        continue;
      }
      if (buyers.size >= WATCH.earlyBuyers) continue;
      buyers.set(owner, {
        wallet: owner,
        slot: early[i].slot,
        at: early[i].blockTime,
        tokens: d,
        sold: 0,
        share: 0,
        firstBlock: early[i].slot <= createSlot + WATCH.firstBlockSlots,
        funder: null,
        funderLabel: null,
        fundedSol: null,
        fundedAt: null,
        ageHours: null,
        flags: owner === coin.creator ? ["creator"] : [],
        bundled: false,
      });
    }
    if (credited.length > 1) sameTx.push(credited);
  });

  // Trace each buyer (not the creator) to the wallet that funded it.
  const list = Array.from(buyers.values());
  const traced = list.filter((b) => b.wallet !== coin.creator);
  const walletSigs = await rpcBatch<Sig[]>(traced.map((b) => ({ method: "getSignaturesForAddress", params: [b.wallet, { limit: 1000 }] })));
  const firstTxSig = walletSigs.map((s) => (s && s.length && s.length < 1000 ? s[s.length - 1] : null));
  const want = firstTxSig.map((s, i) => (s ? i : -1)).filter((i) => i >= 0);
  const got = await rpcBatch<any>(
    want.map((i) => ({ method: "getTransaction", params: [firstTxSig[i]!.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }] })),
  );
  const firstTxs: any[] = new Array(traced.length).fill(null);
  want.forEach((i, k) => (firstTxs[i] = got[k]));
  traced.forEach((b, i) => {
    const first = firstTxSig[i];
    if (first?.blockTime && b.at) b.ageHours = Math.max(0, (b.at - first.blockTime) / 3600);
    if (first) {
      const f = funderOf(firstTxs[i], b.wallet);
      b.funder = f.funder;
      b.fundedSol = f.sol;
      b.fundedAt = first.blockTime ?? null;
      b.funderLabel = f.funder ? (EXCHANGES[f.funder] ?? (f.funder === coin.creator ? "Creator" : null)) : null;
    }
    if (b.ageHours != null && b.ageHours < WATCH.freshWalletHours) b.flags.push("fresh-wallet");
  });

  // Name the bundles.
  let creatorFlag: Scan["creatorFlag"] = null;
  for (const b of traced) {
    if (b.funder && b.funder === coin.creator) {
      b.flags.push("creator-funded");
      b.bundled = true;
      creatorFlag = "funded-bundle";
    }
  }
  const byFunder = new Map<string, Buyer[]>();
  for (const b of traced) if (b.funder && b.funder !== coin.creator) byFunder.set(b.funder, [...(byFunder.get(b.funder) || []), b]);
  for (const [funder, group] of byFunder) {
    if (EXCHANGES[funder]) {
      // An exchange burst: several first buyers withdrawn within minutes, in similar amounts.
      const g = group.filter((b) => b.fundedAt != null && b.fundedSol != null).sort((a, b) => a.fundedAt! - b.fundedAt!);
      for (let i = 0; i < g.length; i++) {
        const win = g.filter(
          (x) => Math.abs(x.fundedAt! - g[i].fundedAt!) <= 15 * 60 && Math.abs(x.fundedSol! - g[i].fundedSol!) <= 0.15 * Math.max(x.fundedSol!, g[i].fundedSol!),
        );
        if (win.length >= WATCH.exchangeBurstMin)
          for (const x of win) {
            if (!x.flags.includes("exchange-burst")) x.flags.push("exchange-burst");
            x.bundled = true;
          }
      }
    } else if (group.length >= WATCH.sameFunderMin) {
      for (const x of group) {
        x.flags.push("same-funder");
        x.bundled = true;
      }
    }
  }
  for (const set of sameTx) {
    const members = set.filter((w) => w !== coin.creator);
    if (members.length < 2) continue;
    for (const w of members) {
      const b = buyers.get(w);
      if (!b) continue;
      if (!b.flags.includes("same-tx")) b.flags.push("same-tx");
      b.bundled = true;
    }
  }

  for (const b of list) {
    b.share = b.tokens / SUPPLY_TOKENS;
    if (b.sold >= b.tokens * 0.9 && !b.flags.includes("flipped")) b.flags.push("flipped");
  }
  const bundled = list.filter((b) => b.bundled);
  const ageMin = createdAt ? (nowS - createdAt) / 60 : 0;
  return {
    ...base,
    state: ageMin >= WATCH.scanAfterMin ? "final" : "early",
    createSlot,
    buyers: list.length,
    firstBlock: list.filter((b) => b.firstBlock).length,
    bundled: bundled.length,
    bundledShare: bundled.reduce((s, b) => s + b.share, 0),
    creatorFlag,
    devBuy,
    buyersList: list,
  };
}

const live = new Map<string, { at: number; v: Scan }>();

// A final scan is stored and never recomputed. An early one is recomputed at most every 45 seconds.
export async function getScan(coin: CoinRow): Promise<Scan | null> {
  const stored = await readJson<Scan>(`scans/${coin.mint}.json`);
  if (stored?.state === "final") return stored;
  const hit = live.get(coin.mint);
  if (hit && Date.now() - hit.at < 45_000) return hit.v;
  try {
    const s = await runScan(coin);
    live.set(coin.mint, { at: Date.now(), v: s });
    if (s.state === "final" || s.state === "early") await putJson(`scans/${coin.mint}.json`, s);
    return s;
  } catch {
    return stored ?? null;
  }
}

export async function saveScan(s: Scan) {
  live.set(s.mint, { at: Date.now(), v: s });
  await putJson(`scans/${s.mint}.json`, s);
}

export function isValidKey(v: string) {
  try {
    new PublicKey(v);
    return true;
  } catch {
    return false;
  }
}
