import { ComputeBudgetProgram, PublicKey, TransactionInstruction, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import BN from "bn.js";
import {
  LAUNCHPAD_PROGRAM,
  LaunchpadCurveRuleField as F,
  LaunchpadCurveRuleOp as Op,
  PlatformConfig,
  checkCurveRuleGroupWritable,
  claimPlatformFeeFromVault,
  createPlatformConfig,
  createPlatformCurveRuleIns,
  getPdaPlatformFeeVaultAuth,
  getPdaPlatformId,
  updatePlatformConfig,
  updatePlatformCurveRuleIns,
} from "@raydium-io/raydium-sdk-v2";
import {
  NATIVE_MINT,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createCloseAccountInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import type { VercelRequest } from "@vercel/node";
import { ENFORCE, RULE } from "../shared/curve";
import { BRAND, ECON } from "../shared/brand";
import { CPMM_CONFIG, HttpError, SITE_URL, SOL_CONFIG, connection, handle, pk, platformVaultFor, ruleIdFor, txToBase64 } from "./_lib/solana";

// The project's curve as an on-chain rule (CURVE.enforce): one group, every constraint must hold or LaunchLab rejects the launch.
export const RULE_CONSTRAINTS = [
  { field: F.Supply, op: Op.Eq, value: new BN("1000000000000000") },
  { field: F.SellRateA, op: Op.Gte, value: new BN(RULE.sellRateMinPpm) },
  { field: F.SellRateA, op: Op.Lte, value: new BN(RULE.sellRateMaxPpm) },
  { field: F.TotalFundRaisingB, op: Op.Gte, value: new BN(RULE.raiseMinLamports) },
  { field: F.TotalFundRaisingB, op: Op.Lte, value: new BN(RULE.raiseMaxLamports) },
  { field: F.TotalLockedAmount, op: Op.Eq, value: new BN(0) },
];

// SOL a wallet should hold before setup: account deposits plus network fees, with margin.
export const SETUP_MIN_SOL = 0.03;

export async function setupStatus(admin: PublicKey) {
  const platformId = getPdaPlatformId(LAUNCHPAD_PROGRAM, admin).publicKey;
  const ruleId = ruleIdFor(platformId);
  const vault = platformVaultFor(platformId);
  const conn = connection();
  const [pAcc, rAcc, vAcc] = await conn.getMultipleAccountsInfo([platformId, ruleId, vault]);
  const balance = await conn.getBalance(admin).catch(() => null);
  let enforced = false;
  if (pAcc) {
    try {
      enforced = Number((PlatformConfig.decode(pAcc.data) as any).restrictCurveParam ?? 0) === 1;
    } catch {}
  }
  let fees = 0;
  if (vAcc) {
    try {
      fees = (await conn.getTokenAccountBalance(vault)).value.uiAmount || 0;
    } catch {}
  }
  const expected = (process.env.PLATFORM_ADMIN || "").trim();
  return {
    wallet: admin.toBase58(),
    isExpectedWallet: !expected || expected === admin.toBase58(),
    expectedWallet: expected || null,
    balanceSol: balance == null ? null : balance / 1e9,
    minSol: SETUP_MIN_SOL,
    platformId: platformId.toBase58(),
    platformExists: !!pAcc,
    ruleExists: !!rAcc,
    enforced,
    enforce: ENFORCE,
    done: !!pAcc && (!ENFORCE || (!!rAcc && enforced)),
    unclaimedFeesSol: fees,
  };
}

// The platform itself: fees and LP split from ECON in shared/brand.ts, BRAND.name as its name on chain.
function platformIx(admin: PublicKey, platformId: PublicKey, b: Record<string, any>) {
  const feeRate = Math.round(ECON.platformFee * 1e6);
  const creatorFeeRate = Math.round(ECON.creatorFee * 1e6);
  if (!(feeRate >= 0 && feeRate <= 50_000)) throw new HttpError(400, "ECON.platformFee has to be between 0% and 5%.");
  if (!(creatorFeeRate >= 0 && creatorFeeRate <= 50_000)) throw new HttpError(400, "ECON.creatorFee has to be between 0% and 5%.");
  const burn = Math.round(ECON.lp.burn * 1e6);
  const creator = Math.round(ECON.lp.creator * 1e6);
  const platform = 1_000_000 - burn - creator;
  if (platform < 0) throw new HttpError(400, "ECON.lp has to add up to 1.");
  return createPlatformConfig(
    LAUNCHPAD_PROGRAM,
    admin,
    admin,
    admin,
    admin,
    platformId,
    CPMM_CONFIG,
    admin,
    { platformScale: new BN(platform), creatorScale: new BN(creator), burnScale: new BN(burn) },
    new BN(feeRate),
    new BN(creatorFeeRate),
    BRAND.name,
    String(b.web || SITE_URL).slice(0, 80),
    String(b.img || `${SITE_URL}/mark-512.png`).slice(0, 120),
    new BN(0),
  );
}

function ruleIxs(admin: PublicKey, platformId: PublicKey, ruleExists: boolean) {
  const check = checkCurveRuleGroupWritable({ groupId: 0, constraints: RULE_CONSTRAINTS, curveType: 0 });
  if (!check.ok) throw new HttpError(400, `Rule rejected: ${check.errors.map((e) => e.message).join("; ")}`);
  const ruleId = ruleIdFor(platformId);
  const out: TransactionInstruction[] = [];
  if (!ruleExists) out.push(createPlatformCurveRuleIns(LAUNCHPAD_PROGRAM, admin, platformId, SOL_CONFIG, ruleId));
  out.push(updatePlatformCurveRuleIns(LAUNCHPAD_PROGRAM, admin, platformId, SOL_CONFIG, ruleId, 0, RULE_CONSTRAINTS));
  out.push(updatePlatformConfig(LAUNCHPAD_PROGRAM, admin, platformId, { type: "updateRestrictCurveParam", value: new BN(1) }));
  return out;
}

export async function buildSetupTx(admin: PublicKey, step: string, b: Record<string, any> = {}, opts: { skipBalance?: boolean } = {}) {
  const st = await setupStatus(admin);
  const platformId = new PublicKey(st.platformId);
  const ixs: TransactionInstruction[] = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 30_000 }),
  ];

  if (step === "all") {
    // Everything still missing, in one approval: the platform, and with CURVE.enforce the curve rule and enforcement.
    if (st.done) throw new HttpError(400, `${BRAND.name}'s platform is already set up for this wallet.`);
    if (!opts.skipBalance && st.balanceSol != null && st.balanceSol < SETUP_MIN_SOL)
      throw new HttpError(400, `This wallet has ${st.balanceSol.toFixed(3)} SOL. Send at least ${SETUP_MIN_SOL} SOL to it first.`);
    if (!st.platformExists) ixs.push(platformIx(admin, platformId, b));
    if (ENFORCE) ixs.push(...ruleIxs(admin, platformId, st.ruleExists));
  } else if (step === "claim") {
    if (!st.platformExists) throw new HttpError(400, "Set up the platform first.");
    if (!(st.unclaimedFeesSol > 0)) throw new HttpError(400, "No fees yet.");
    const ata = getAssociatedTokenAddressSync(NATIVE_MINT, admin);
    ixs.push(createAssociatedTokenAccountIdempotentInstruction(admin, ata, admin, NATIVE_MINT));
    ixs.push(
      claimPlatformFeeFromVault(
        LAUNCHPAD_PROGRAM,
        platformId,
        admin,
        getPdaPlatformFeeVaultAuth(LAUNCHPAD_PROGRAM).publicKey,
        platformVaultFor(platformId),
        ata,
        NATIVE_MINT,
        TOKEN_PROGRAM_ID,
      ),
    );
    ixs.push(createCloseAccountInstruction(ata, admin, admin));
  } else {
    throw new HttpError(400, "Unknown step");
  }

  const { blockhash, lastValidBlockHeight } = await connection().getLatestBlockhash("confirmed");
  const tx = new VersionedTransaction(new TransactionMessage({ payerKey: admin, recentBlockhash: blockhash, instructions: ixs }).compileToV0Message());
  const size = tx.serialize().length;
  if (size > 1232) throw new Error(`Setup transaction is too large (${size} bytes).`);
  // Simulate before handing it to the wallet, so an on-chain refusal shows as a clear message instead of a wallet error.
  const sim = await connection()
    .simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true, commitment: "confirmed" })
    .catch(() => null);
  if (sim?.value.err) {
    const logs = sim.value.logs || [];
    const why = logs.find((l) => /Error Message:/.test(l))?.replace(/.*Error Message:\s*/, "") || logs.slice(-1)[0] || JSON.stringify(sim.value.err);
    throw new HttpError(400, `LaunchLab would refuse this setup: ${why}`);
  }
  return { tx, lastValidBlockHeight, platformId: st.platformId, bytes: size, status: st };
}

function input(req: VercelRequest): Record<string, any> {
  if (req.method === "GET") return { ...req.query, step: "status" };
  const b = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  if (!b || typeof b !== "object") throw new HttpError(400, "Missing body");
  return b;
}

// GET ?owner=… or POST {step:"status"}: what exists for this wallet.
// POST {step:"all"}: one transaction that creates the platform and, with CURVE.enforce, writes the curve rule and turns enforcement on.
// POST {step:"claim"}: moves the platform fees from LaunchLab's fee vault to the wallet as SOL.
export default handle(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const b = input(req);
  const admin = pk(b.owner, "owner");
  if (b.step === "status") return setupStatus(admin);
  const out = await buildSetupTx(admin, String(b.step), b);
  return { tx: txToBase64(out.tx), lastValidBlockHeight: out.lastValidBlockHeight, platformId: out.platformId };
});
