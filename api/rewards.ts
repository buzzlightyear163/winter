import { handle, ownPlatformId, platformVaultFor, rpcBatch, solUsd, treasuryWallet } from "./_lib/solana";
import { cached } from "./_lib/store";
import { ourCoins } from "./coins";

// The treasury, every payout it has sent, and the creators in line for creator airdrops.

type Receipt = { sig: string; at: number | null; to: string; amount: number; asset: string; mint: string | null };

async function receipts(treasury: string): Promise<Receipt[]> {
  const [sigs] = await rpcBatch<{ signature: string; blockTime: number | null; err: unknown }[]>([
    { method: "getSignaturesForAddress", params: [treasury, { limit: 40 }] },
  ]);
  const ok = (sigs || []).filter((s) => !s.err);
  const txs = await rpcBatch<any>(ok.map((s) => ({ method: "getTransaction", params: [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }] })));
  const out: Receipt[] = [];
  txs.forEach((tx, i) => {
    if (!tx) return;
    const ixs: any[] = [...(tx.transaction?.message?.instructions || []), ...((tx.meta?.innerInstructions || []) as any[]).flatMap((x: any) => x.instructions || [])];
    const post: any[] = tx.meta?.postTokenBalances || [];
    for (const ix of ixs) {
      const info = ix?.parsed?.info;
      if (!info) continue;
      if (ix.program === "system" && ix.parsed.type === "transfer" && info.source === treasury && info.destination !== treasury) {
        const amount = Number(info.lamports || 0) / 1e9;
        if (amount >= 0.001) out.push({ sig: ok[i].signature, at: ok[i].blockTime, to: info.destination, amount, asset: "SOL", mint: null });
      }
      if (
        ix.program === "spl-token" &&
        (ix.parsed.type === "transfer" || ix.parsed.type === "transferChecked") &&
        (info.authority === treasury || info.multisigAuthority === treasury)
      ) {
        const dest = post.find((b) => b.accountIndex != null && tx.transaction.message.accountKeys[b.accountIndex]?.pubkey === info.destination);
        const mint = info.mint || dest?.mint || null;
        const amount = Number(info.tokenAmount?.uiAmount ?? (dest ? Number(info.amount) / 10 ** (dest.uiTokenAmount?.decimals ?? 6) : 0));
        if (amount > 0)
          out.push({
            sig: ok[i].signature,
            at: ok[i].blockTime,
            to: dest?.owner || info.destination,
            amount,
            asset: mint === "So11111111111111111111111111111111111111112" ? "SOL" : "token",
            mint,
          });
      }
    }
  });
  return out;
}

export default handle(async (_req, res) => {
  res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=120");
  return cached("rewards", 60_000, async () => {
    const treasury = treasuryWallet();
    const own = ownPlatformId();
    const [sol, { coins }] = await Promise.all([solUsd().catch(() => ({ usd: 0 })), ourCoins()]);
    let treasuryBalanceSol: number | null = null;
    let unclaimedFeesSol: number | null = null;
    let list: Receipt[] = [];
    if (treasury) {
      const [bal, vault] = await rpcBatch<any>([
        { method: "getBalance", params: [treasury] },
        ...(own ? [{ method: "getTokenAccountBalance", params: [platformVaultFor(own).toBase58()] }] : []),
      ]);
      treasuryBalanceSol = bal?.value != null ? bal.value / 1e9 : null;
      unclaimedFeesSol = vault?.value?.uiAmount ?? (own ? 0 : null);
      list = await receipts(treasury).catch(() => []);
    }
    // Creators ranked by their best coin here. A creator who funded a bundle or sold the dev buy is left out.
    const byCreator = new Map<string, { creator: string; coins: number; bestMcUsd: number | null; bestSymbol: string; bestMint: string; flagged: boolean }>();
    for (const c of coins) {
      const mc = c.mcUsd ?? (c.mcSol != null && sol.usd > 0 ? c.mcSol * sol.usd : null);
      const cur = byCreator.get(c.creator) || { creator: c.creator, coins: 0, bestMcUsd: null, bestSymbol: c.symbol, bestMint: c.mint, flagged: false };
      cur.coins += 1;
      if (mc != null && (cur.bestMcUsd == null || mc > cur.bestMcUsd)) {
        cur.bestMcUsd = mc;
        cur.bestSymbol = c.symbol;
        cur.bestMint = c.mint;
      }
      if (c.scan?.creatorFlag) cur.flagged = true;
      byCreator.set(c.creator, cur);
    }
    const creators = Array.from(byCreator.values())
      .sort((a, b) => (b.bestMcUsd ?? 0) - (a.bestMcUsd ?? 0))
      .slice(0, 12);
    return { at: Date.now(), treasury, treasuryBalanceSol, unclaimedFeesSol, receipts: list, creators };
  });
});
