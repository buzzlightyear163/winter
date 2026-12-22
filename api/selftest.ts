import { Keypair } from "@solana/web3.js";
import { checkLaunchAgainstCurveRule } from "@raydium-io/raydium-sdk-v2";
import BN from "bn.js";
import { ENFORCE, OUR_CURVE, curveProblems } from "../shared/curve";
import { BRAND } from "../shared/brand";
import { activePlatform, connection, getConfigInfo, handle } from "./_lib/solana";
import { loadCoins } from "./_lib/coins";
import { runScan } from "./_lib/scan";
import { loadHolders } from "./_lib/holders";
import { buildLaunch } from "./build-launch";
import { RULE_CONSTRAINTS, buildSetupTx } from "./setup";
import { PublicKey } from "@solana/web3.js";

// Simulates full launches on this project's curve against mainnet without sending them. results[].err should be null.
// With ?mint=<LaunchLab coin> it runs the bundle scan and the airdrop board on that coin instead.
export default handle(async (req) => {
  const conn = connection();
  if (req.query.setup) {
    const admin = new PublicKey(String(req.query.setup));
    const out = await buildSetupTx(admin, "all", {}, { skipBalance: true });
    const sim = await conn.simulateTransaction(out.tx, { sigVerify: false, replaceRecentBlockhash: true, commitment: "processed" });
    return {
      status: out.status,
      bytes: out.bytes,
      err: sim.value.err,
      units: sim.value.unitsConsumed,
      logs: (sim.value.logs || []).filter((l) => /Instruction:|error|Error|failed|insufficient/i.test(l)).slice(-16),
    };
  }
  if (req.query.rpcprobe) {
    const mint = "8upKfmZRt7bVK27EvYLD2TkqmUuqpQ3LZPZ4EaAg1aV9";
    const wallet = "E9sn5F9yMidQvcHQfEvLZS46NHUotpf12j2RfFUJDxKu";
    const urls = ["https://api.mainnet-beta.solana.com", "https://solana-rpc.publicnode.com", "https://solana.drpc.org", "https://rpc.ankr.com/solana"];
    const calls = [
      { method: "getTokenLargestAccounts", params: [mint] },
      { method: "getSignaturesForAddress", params: [wallet, { limit: 1000 }] },
    ];
    const out: any = {};
    for (const u of urls) {
      const row: any = {};
      for (const c of calls) {
        try {
          const t = Date.now();
          const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, ...c }) });
          const j: any = await r.json().catch(() => null);
          row[c.method] = {
            status: r.status,
            ms: Date.now() - t,
            ok: !!j?.result,
            n: Array.isArray(j?.result) ? j.result.length : Array.isArray(j?.result?.value) ? j.result.value.length : null,
            err: j?.error?.message?.slice(0, 120),
          };
        } catch (e: any) {
          row[c.method] = { error: String(e?.message || e).slice(0, 120) };
        }
      }
      try {
        const r = await fetch(u, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(calls.map((c, i) => ({ jsonrpc: "2.0", id: i, ...c }))),
        });
        const j: any = await r.json().catch(() => null);
        row.batch = {
          status: r.status,
          isArray: Array.isArray(j),
          errs: Array.isArray(j) ? j.map((x: any) => x?.error?.message?.slice(0, 80) || null) : String(JSON.stringify(j)).slice(0, 160),
        };
      } catch (e: any) {
        row.batch = { error: String(e?.message || e).slice(0, 120) };
      }
      out[u] = row;
    }
    return out;
  }
  if (req.query.mint) {
    const [coin] = await loadCoins([String(req.query.mint)]);
    if (!coin) return { error: "not a LaunchLab coin" };
    const t0 = Date.now();
    const scan = await runScan(coin);
    const t1 = Date.now();
    const holders = await loadHolders(coin, scan);
    return { coin, scanMs: t1 - t0, holdersMs: Date.now() - t1, scan, holders };
  }
  const owner = String(req.query.owner || "5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9");
  const [platform, cfg] = await Promise.all([activePlatform(), getConfigInfo()]);
  const c = OUR_CURVE.raw;
  const ruleCheck = !ENFORCE
    ? null
    : checkLaunchAgainstCurveRule({
        rule: { groups: [{ groupId: 0, constraints: RULE_CONSTRAINTS }] } as any,
        context: {
          curveType: 0,
          migrateType: 1,
          migrateCpmmFeeOn: 0,
          supply: new BN(c.supply),
          totalSellA: new BN(c.totalSellA),
          totalFundRaisingB: new BN(c.totalFundRaisingB),
          totalLockedAmount: new BN(0),
          cliffPeriod: new BN(0),
          unlockPeriod: new BN(0),
          baseTokenProgram: 0,
          transferFeeEnabled: 0,
          transferFeeBasisPoints: 0,
          transferFeeMaximumFee: new BN(0),
          unixTimestamp: new BN(Math.floor(Date.now() / 1000)),
        } as any,
      });
  const config = {
    minSellRateA: Number(cfg.minSellRateA.toString()) / 1e6,
    minMigrateRateA: Number(cfg.minMigrateRateA.toString()) / 1e6,
    minFundRaisingSol: Number(cfg.minFundRaisingB.toString()) / 1e9,
    migrateFeeSol: Number(cfg.migrateFee.toString()) / 1e9,
    tradeFeeRate: Number(cfg.tradeFeeRate.toString()) / 1e6,
  };
  const cases = [
    { label: `${BRAND.name} curve, no dev buy`, devBuySol: 0 },
    { label: `${BRAND.name} curve, 1 SOL dev buy`, devBuySol: 1 },
  ];
  const results = [];
  for (const k of cases) {
    try {
      const out = await buildLaunch(
        { owner, name: "Selftest", symbol: "TEST", uri: "https://example.com/meta.json", ...k },
        { mint: Keypair.generate(), skipTicker: true },
      );
      const sim = await conn.simulateTransaction(out.tx, { sigVerify: false, replaceRecentBlockhash: true, commitment: "processed" });
      results.push({
        label: k.label,
        bytes: out.tx.serialize().length,
        err: sim.value.err,
        units: sim.value.unitsConsumed,
        logs: req.query.full ? sim.value.logs || [] : (sim.value.logs || []).filter((l) => /Instruction:|error|Error|failed|success/i.test(l)).slice(-14),
      });
    } catch (e: any) {
      results.push({ label: k.label, buildError: String(e?.message || e) });
    }
  }
  return { platform, config, curve: { ...OUR_CURVE, raw: c }, curveProblems: curveProblems(), ruleCheck, results };
});
