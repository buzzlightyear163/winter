import { PublicKey } from "@solana/web3.js";
import { DAY, SUPPLY_TOKENS, WATCH, streakMult } from "../../shared/curve";
import type { CoinRow } from "./coins";
import { AUTH, type Scan, saveScan, tokenDeltas } from "./scan";
import { PUBLIC_RPC, rpcBatch } from "./solana";

// The airdrop board for one coin: biggest holders, how long each has held without selling, and who is left outside.

export type Holder = {
  wallet: string;
  tokens: number;
  share: number;
  streakSecs: number | null;
  streakExact: boolean;
  mult: number;
  weight: number;
  airdropShare: number;
  excluded: null | "bundled" | "first-block-fresh" | "creator-flagged" | "program";
};

type Sig = { signature: string; slot: number; blockTime: number | null; err: unknown };

function onCurve(addr: string) {
  try {
    return PublicKey.isOnCurve(new PublicKey(addr).toBytes());
  } catch {
    return false;
  }
}

export async function loadHolders(coin: CoinRow, scan: Scan | null): Promise<{ at: number; list: Holder[]; unavailable?: boolean }> {
  const now = Math.floor(Date.now() / 1000);
  const [largest] = await rpcBatch<{ value: { address: string; uiAmount: number | null }[] }>([
    { method: "getTokenLargestAccounts", params: [coin.mint, { commitment: "confirmed" }] },
  ]);
  if (!largest) return { at: Date.now(), list: [], unavailable: true };
  const accts = (largest.value || []).filter((a) => (a.uiAmount || 0) > 0).slice(0, 20);
  if (!accts.length) return { at: Date.now(), list: [] };
  const [multi] = await rpcBatch<{ value: any[] }>([{ method: "getMultipleAccounts", params: [accts.map((a) => a.address), { encoding: "jsonParsed" }] }]);
  const owners = (multi?.value || []).map((v) => v?.data?.parsed?.info?.owner as string | undefined);

  // merge token accounts per owner
  const byOwner = new Map<string, { tokens: number; accounts: string[] }>();
  accts.forEach((a, i) => {
    const o = owners[i];
    if (!o) return;
    const cur = byOwner.get(o) || { tokens: 0, accounts: [] };
    cur.tokens += a.uiAmount || 0;
    cur.accounts.push(a.address);
    byOwner.set(o, cur);
  });

  const coinAgeDays = coin.createdAt ? (Date.now() - coin.createdAt) / 1000 / DAY : 0;
  const exclusionsLive = coinAgeDays < WATCH.exclusionDays;
  const buyers = new Map((scan?.buyersList || []).map((b) => [b.wallet, b]));

  const holders: (Holder & { account: string })[] = [];
  for (const [wallet, v] of byOwner) {
    let excluded: Holder["excluded"] = null;
    if (wallet === AUTH || !onCurve(wallet)) excluded = "program";
    else if (exclusionsLive) {
      const b = buyers.get(wallet);
      if (b?.bundled) excluded = "bundled";
      else if (b?.firstBlock && b.flags.includes("fresh-wallet")) excluded = "first-block-fresh";
      else if (wallet === coin.creator && scan?.creatorFlag) excluded = "creator-flagged";
    }
    holders.push({
      wallet,
      account: v.accounts[0],
      tokens: v.tokens,
      share: v.tokens / SUPPLY_TOKENS,
      streakSecs: null,
      streakExact: false,
      mult: 1,
      weight: 0,
      airdropShare: 0,
      excluded,
    });
  }
  holders.sort((a, b) => b.tokens - a.tokens);

  // Hold streaks: time since each wallet's last outflow of this coin, read from its token account history.
  const live = holders.filter((h) => h.excluded !== "program").slice(0, PUBLIC_RPC ? 8 : 12);
  const sigLists = await rpcBatch<Sig[]>(live.map((h) => ({ method: "getSignaturesForAddress", params: [h.account, { limit: 9 }] })));
  const pending = live.map((h, i) => ({ h, sigs: (sigLists[i] || []).filter((s) => !s.err), idx: 0, done: false }));
  for (let round = 0; round < 2; round++) {
    const todo = pending.filter((p) => !p.done && p.idx < p.sigs.length);
    if (!todo.length) break;
    const reqs: { p: (typeof pending)[number]; sig: Sig }[] = [];
    for (const p of todo) for (const s of p.sigs.slice(p.idx, p.idx + 4)) reqs.push({ p, sig: s });
    const txs = await rpcBatch<any>(
      reqs.map((r) => ({ method: "getTransaction", params: [r.sig.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }] })),
    );
    for (const p of todo) {
      const mine = reqs.map((r, i) => ({ r, tx: txs[i] })).filter((x) => x.r.p === p);
      for (const { r, tx } of mine) {
        const d = tx ? (tokenDeltas(tx, coin.mint).get(p.h.wallet) ?? 0) : 0;
        if (d < -1e-6) {
          p.h.streakSecs = Math.max(0, now - (r.sig.blockTime ?? now));
          p.h.streakExact = true;
          p.done = true;
          break;
        }
      }
      p.idx += 4;
    }
  }
  for (const p of pending) {
    if (p.done || !p.sigs.length) continue;
    const checked = p.sigs.slice(0, Math.min(p.idx, p.sigs.length));
    const oldest = checked[checked.length - 1];
    p.h.streakSecs = oldest?.blockTime ? Math.max(0, now - oldest.blockTime) : null;
    // exact only when the whole history of the account was checked
    p.h.streakExact = p.sigs.length < 9 && p.idx >= p.sigs.length;
  }

  let total = 0;
  for (const h of holders) {
    h.mult = streakMult(h.streakSecs);
    h.weight = h.excluded ? 0 : h.tokens * h.mult;
    total += h.weight;
  }
  for (const h of holders) h.airdropShare = total > 0 ? h.weight / total : 0;

  // A creator who sold most of the dev buy is left out of creator airdrops.
  if (scan && scan.devBuy > 0) {
    let holds: number = byOwner.get(coin.creator)?.tokens ?? -1;
    if (holds < 0) {
      const [res] = await rpcBatch<{ value: any[] }>([{ method: "getTokenAccountsByOwner", params: [coin.creator, { mint: coin.mint }, { encoding: "jsonParsed" }] }]);
      holds = (res?.value || []).reduce((s, a) => s + Number(a?.account?.data?.parsed?.info?.tokenAmount?.uiAmount || 0), 0);
    }
    const sold = holds < scan.devBuy * (1 - WATCH.devSoldShare);
    const flag = scan.creatorFlag === "funded-bundle" ? "funded-bundle" : sold ? "sold-dev-buy" : null;
    if (scan.devHolds !== holds || scan.creatorFlag !== flag) {
      scan.devHolds = holds;
      scan.creatorFlag = flag;
      if (scan.state === "final") await saveScan(scan);
    }
  }

  return { at: Date.now(), list: holders.map(({ account: _a, ...h }) => h) };
}
