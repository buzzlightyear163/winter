// Debug: simulate a launch + dev buy against different LaunchLab platforms and print the outcome.
//   PLATFORMS=<id,id> OWNER=<wallet> node debug_devbuy.mjs
import { ComputeBudgetProgram, Keypair, PublicKey, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import BN from "bn.js";
import { LAUNCHPAD_PROGRAM, TxVersion, PlatformConfig } from "@raydium-io/raydium-sdk-v2";
import { connection, raydiumFor, SOL_CONFIG } from "../api/_lib/solana.ts";
import { getConfigInfo } from "../api/_lib/solana.ts";
import { OUR_CURVE } from "../shared/curve.ts";

const conn = connection();
const owner = new PublicKey(process.env.OWNER || "5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9");
const raydium = await raydiumFor(owner);
const configInfo = await getConfigInfo();
const c = OUR_CURVE.raw;

for (const pid of (process.env.PLATFORMS || "").split(",").filter(Boolean)) {
  const acc = await conn.getAccountInfo(new PublicKey(pid));
  const pc: any = PlatformConfig.decode(acc!.data);
  console.log("\n=== platform", pid, "fee", pc.feeRate.toString(), "creatorFee", pc.creatorFeeRate?.toString(), "vestingScale", pc.platformVestingScale?.toString());
  for (const sol of [0.1, 1]) {
    const mint = Keypair.generate();
    try {
      const res = await raydium.launchpad.createLaunchpad({
        programId: LAUNCHPAD_PROGRAM,
        mintA: mint.publicKey,
        name: "Dbg",
        symbol: "DBG",
        uri: "https://example.com/m.json",
        decimals: 6,
        migrateType: "cpmm",
        configId: SOL_CONFIG,
        configInfo,
        platformId: new PublicKey(pid),
        txVersion: TxVersion.V0,
        slippage: new BN(300),
        buyAmount: new BN(Math.floor(sol * 1e9)),
        createOnly: false,
        extraSigners: [mint],
        supply: new BN(c.supply),
        totalSellA: new BN(c.totalSellA),
        totalFundRaisingB: new BN(c.totalFundRaisingB),
        totalLockedAmount: new BN(0),
        cliffPeriod: new BN(0),
        unlockPeriod: new BN(0),
      } as any);
      const ixs = res.builder.allInstructions.filter((ix: any) => !ix.programId.equals(ComputeBudgetProgram.programId));
      const { blockhash } = await conn.getLatestBlockhash();
      const tx = new VersionedTransaction(
        new TransactionMessage({ payerKey: owner, recentBlockhash: blockhash, instructions: [ComputeBudgetProgram.setComputeUnitLimit({ units: 600_000 }), ...ixs] }).compileToV0Message(),
      );
      const sim = await conn.simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true });
      console.log(`dev buy ${sol} SOL ->`, JSON.stringify(sim.value.err));
      if (sim.value.err) console.log((sim.value.logs || []).filter((l) => /log:|failed/.test(l)).slice(-6).join("\n"));
    } catch (e: any) {
      console.log(`dev buy ${sol} SOL -> build error`, String(e?.message || e).slice(0, 200));
    }
  }
}
