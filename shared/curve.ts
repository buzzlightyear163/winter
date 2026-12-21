// Launch math, shared by the site (live numbers) and the API (the real launch). Engine file: don't edit per project.
// Raydium LaunchLab constant-product curve, checked against LaunchLab's own pool math.
// Everything here follows from CURVE, ECON and FEATURES in ./brand.

import { CURVE, ECON, FEATURES, STREAK_TIERS } from "./brand";

export const SUPPLY_TOKENS = 1_000_000_000; // 1B, 6 decimals
export const DECIMALS = 6;
export const HOUR = 3600;
export const DAY = 86_400;

// LaunchLab SOL global config (6s1xP3hpbAfFoNtUNF8mfHsjr2Bd97JxFJRWLbL6aHuX)
export const LL = {
  configId: "6s1xP3hpbAfFoNtUNF8mfHsjr2Bd97JxFJRWLbL6aHuX",
  protocolFee: 0.0025,
  // A standard LaunchLab launch: 79.31% of supply sold on the curve, 85 SOL raised to graduate.
  standardSoldRate: 0.7931,
  standardRaiseSol: 85,
};

// What a trade on the curve pays, all fees in.
export const FEE_RATE = LL.protocolFee + ECON.platformFee + ECON.creatorFee;
export const CUSTOM = CURVE.mode === "custom";
export const ENFORCE = !!CURVE.enforce;

export type Curve = {
  openMcSol: number;
  gradMcSol: number;
  run: number;
  raiseSol: number;
  soldRate: number;
  poolRate: number;
  virtualA: number; // tokens
  virtualB: number; // SOL
  raw: { supply: string; totalSellA: string; totalLockedAmount: string; totalFundRaisingB: string };
};

const RAW = 10n ** BigInt(DECIMALS);
const RAW_SUPPLY = BigInt(SUPPLY_TOKENS) * RAW;

// A curve from where it opens and how far it runs to graduation.
export function curveFrom(openMcSol: number, run: number): Curve {
  const N = SUPPLY_TOKENS;
  const r = Math.sqrt(run);
  const pool = N / (1 + r); // tokens left for the graduated pool
  const sold = N - pool; // tokens sold on the curve
  const grad = openMcSol * run;
  const raise = (grad * pool) / N; // graduation price = raise / pool
  const p0 = openMcSol / N;
  const A0 = (raise + (raise * sold) / pool) / (raise / pool - p0);
  const B0 = p0 * A0;
  return {
    openMcSol,
    gradMcSol: grad,
    run,
    raiseSol: raise,
    soldRate: sold / N,
    poolRate: pool / N,
    virtualA: A0,
    virtualB: B0,
    raw: {
      supply: RAW_SUPPLY.toString(),
      totalSellA: BigInt(Math.floor(sold * 1e6)).toString(),
      totalLockedAmount: "0",
      totalFundRaisingB: BigInt(Math.round(raise * 1e9)).toString(),
    },
  };
}

// A curve from the share sold and the SOL raised (how LaunchLab itself describes a launch).
export function curveFromSale(soldRate: number, raiseSol: number): Curve {
  const N = SUPPLY_TOKENS;
  const sold = soldRate * N;
  const pool = N - sold;
  const pGrad = raiseSol / pool;
  const aRest = (raiseSol * sold) / (pGrad * sold - raiseSol); // A0 - sold
  const A0 = aRest + sold;
  const B0 = pGrad * aRest - raiseSol;
  const p0 = B0 / A0;
  return {
    openMcSol: p0 * N,
    gradMcSol: pGrad * N,
    run: pGrad / p0,
    raiseSol,
    soldRate,
    poolRate: pool / N,
    virtualA: A0,
    virtualB: B0,
    raw: {
      supply: RAW_SUPPLY.toString(),
      totalSellA: ((BigInt(Math.round(soldRate * 1e4)) * RAW_SUPPLY) / 10_000n).toString(),
      totalLockedAmount: "0",
      totalFundRaisingB: BigInt(Math.round(raiseSol * 1e9)).toString(),
    },
  };
}

export const STANDARD_CURVE = curveFromSale(LL.standardSoldRate, LL.standardRaiseSol);
// The curve every coin here launches on.
export const OUR_CURVE: Curve = CURVE.mode === "custom" ? curveFrom(CURVE.openMcSol, CURVE.run) : STANDARD_CURVE;

// Rule bands written on chain when CURVE.enforce is on (ppm of supply for the sell rate, lamports for the raise).
// Loose enough for rounding, tight enough that no other curve fits.
const soldPpm = Math.round(OUR_CURVE.soldRate * 1e6);
const raiseLam = Math.round(OUR_CURVE.raiseSol * 1e9);
const raiseBand = Math.max(500_000_000, Math.round(raiseLam * 0.006));
export const RULE = {
  sellRateMinPpm: soldPpm - 1000,
  sellRateMaxPpm: soldPpm + 1000,
  raiseMinLamports: raiseLam - raiseBand,
  raiseMaxLamports: raiseLam + raiseBand,
};

// Does a pool's curve sit inside our rule? (Standard mode without enforce: any 1B, unlocked curve counts.)
export function isOurCurve(supply: number, sellA: number, raiseLamports: number, locked: number) {
  if (supply !== 1e15 || locked !== 0) return false;
  if (!CUSTOM && !ENFORCE) return true;
  const sellPpm = (sellA / supply) * 1e6;
  return sellPpm >= RULE.sellRateMinPpm && sellPpm <= RULE.sellRateMaxPpm && raiseLamports >= RULE.raiseMinLamports && raiseLamports <= RULE.raiseMaxLamports;
}

// SOL it costs to buy a fraction of supply from a fresh curve, fee included.
export function costToBuy(c: Curve, fraction: number, feeRate = FEE_RATE) {
  const a = fraction * SUPPLY_TOKENS;
  if (a >= c.soldRate * SUPPLY_TOKENS) return Infinity;
  const k = c.virtualA * c.virtualB;
  return (k / (c.virtualA - a) - c.virtualB) * (1 + feeRate);
}

// Market cap (SOL) after a given share of supply has been bought from a fresh curve.
export function mcAfter(c: Curve, fraction: number) {
  const a = fraction * SUPPLY_TOKENS;
  const k = c.virtualA * c.virtualB;
  const A = c.virtualA - a;
  const B = k / A;
  return (B / A) * SUPPLY_TOKENS;
}

// Market cap (SOL) when a share `fill` of the graduation raise is in the pool (0 = open, 1 = graduation).
export function mcAtFill(c: Curve, fill: number) {
  const B = c.virtualB + Math.max(0, Math.min(1, fill)) * c.raiseSol;
  return ((B * B) / (c.virtualA * c.virtualB)) * SUPPLY_TOKENS;
}

// Tokens a buy of `solIn` (fee included) gets from a fresh curve.
export function tokensFor(c: Curve, solIn: number, feeRate = FEE_RATE) {
  if (!(solIn > 0)) return 0;
  const k = c.virtualA * c.virtualB;
  const B = c.virtualB + solIn / (1 + feeRate);
  return Math.min(c.virtualA - k / B, c.soldRate * SUPPLY_TOKENS);
}

// The same bundle on our curve and on a standard LaunchLab curve.
export function bundleCompare(fraction: number) {
  const ours = costToBuy(OUR_CURVE, fraction);
  const standard = costToBuy(STANDARD_CURVE, fraction);
  return { ours, standard, times: ours / standard };
}

// The dev buy can take at most FEATURES.maxDevBuyShare of supply.
export const MAX_DEV_BUY_SOL = Math.floor(costToBuy(OUR_CURVE, FEATURES.maxDevBuyShare) * 10) / 10;

export const MAX_MULT = Math.max(...STREAK_TIERS.map((t) => t.mult));
export function streakMult(seconds: number | null) {
  if (seconds == null) return 1;
  let m = 1;
  for (const t of STREAK_TIERS) if (seconds >= t.hours * HOUR) m = t.mult;
  return m;
}

// The bundle scan and the airdrop exclusions.
export const WATCH = {
  scanAfterMin: 10, // the scan is final this long after launch
  firstBlockSlots: 2, // creation slot and the next two count as the first block
  earlyBuyers: 20, // buyers traced to their funders
  freshWalletHours: 24,
  sameFunderMin: 2, // early buyers sharing one funder
  exchangeBurstMin: 3, // early buyers funded by one exchange within minutes, similar amounts
  exclusionDays: 30,
  devSoldShare: 0.5, // a creator who sells more than this share of the dev buy is left out
  tickerFreeHours: 24, // a ticker frees up after this long with no trades
};

// Sanity checks for the config. Shown by /api/selftest and scripts/qa.py. Empty means fine.
export function curveProblems(): string[] {
  const out: string[] = [];
  const c = OUR_CURVE;
  if (CURVE.mode === "custom") {
    if (!(CURVE.openMcSol > 0)) out.push("CURVE.openMcSol has to be above 0.");
    if (CURVE.run < 1.5) out.push(`CURVE.run is ${CURVE.run}: under 1.5× there is almost nothing to climb before graduation.`);
    if (CURVE.run > 15) out.push(`CURVE.run is ${CURVE.run}: over 15× is a steeper curve than LaunchLab's standard.`);
  }
  if (c.raiseSol < 30) out.push(`The curve raises ${c.raiseSol.toFixed(1)} SOL to graduate. Keep it at 30 SOL or more, or the graduated pool is thin.`);
  if (c.soldRate < 0.2 || c.poolRate < 0.2) out.push("Both the curve and the graduated pool need at least 20% of supply.");
  if (ECON.platformFee < 0 || ECON.platformFee > 0.05) out.push("ECON.platformFee has to be between 0 and 0.05.");
  if (ECON.creatorFee < 0 || ECON.creatorFee > 0.05) out.push("ECON.creatorFee has to be between 0 and 0.05.");
  const lp = ECON.lp.burn + ECON.lp.platform + ECON.lp.creator;
  if (Math.abs(lp - 1) > 1e-9) out.push(`ECON.lp adds up to ${lp}, it has to be 1.`);
  if (!(FEATURES.maxDevBuyShare > 0 && FEATURES.maxDevBuyShare < c.soldRate))
    out.push("FEATURES.maxDevBuyShare has to be above 0 and below the share sold on the curve.");
  if (FEATURES.creatorBoard && !FEATURES.airdrops) out.push("FEATURES.creatorBoard needs FEATURES.airdrops.");
  return out;
}
