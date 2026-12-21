export async function getJSON<T = any>(url: string): Promise<T> {
  const r = await fetch(url);
  const j = await r.json().catch(() => null);
  if (!r.ok || j == null) throw new Error(j?.error || `Request failed (${r.status})`);
  return j as T;
}

export async function postJSON<T = any>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error || `Request failed (${r.status})`);
  return j as T;
}

export type Platform = {
  id: string;
  own: boolean;
  name: string;
  feeRate: number;
  creatorFeeRate: number;
  restrictCurveParam: boolean;
};

export type SiteConfig = {
  ticker: string;
  ca: string | null;
  x: string | null;
  platform: Platform | null;
  ownPlatformExpected: string | null;
  platformAdmin: string | null;
  ruleLive: boolean;
  treasury: string | null;
  protocolFee: number;
  solUsd: number;
  vaultProgram: string | null;
};

export type ScanSummary = {
  state: "waiting" | "early" | "final" | "error";
  scannedAt: number | null;
  buyers: number;
  firstBlock: number;
  bundled: number;
  bundledShare: number; // of supply
  creatorFlag: null | "funded-bundle" | "sold-dev-buy";
};

export type Coin = {
  mint: string;
  poolId: string;
  name: string;
  symbol: string;
  image: string | null;
  creator: string;
  createdAt: number | null;
  platformId: string;
  status: "curve" | "graduating" | "graduated";
  mcSol: number | null;
  mcUsd: number | null;
  fill: number;
  raiseSol: number;
  raisedSol: number;
  startMcSol: number;
  gradMcSol: number;
  isOurs: boolean; // launched here, on this platform's curve
  scan: ScanSummary | null;
  website?: string;
  twitter?: string;
  telegram?: string;
  description?: string;
  pq?: CoinPq | null; // WINTER's post-quantum layer, when the coin was launched with it
};

// A coin's post-quantum record: the signed launch receipt and its Winternitz vault.
export type CoinPq = {
  receipt: string; // SHA-256 (hex) of the receipt bytes and its ML-DSA-44 signature, the crystal's seed
  scheme: "ML-DSA-44";
  verified: boolean; // the register checked the signature and the on-chain commitment
  vault: string | null; // the vault account
  vaultSol: number; // live balance of the vault, in SOL
  keyIndex: number; // how many one-time keys the vault has used
  qsafe: boolean; // receipt verified and vault open
};

export type Board = {
  at: number;
  coins: Coin[];
  stats: { launched: number; onCurve: number; graduated: number; bundlersCaught: number };
};

export type Buyer = {
  wallet: string;
  slot: number;
  at: number | null;
  tokens: number;
  share: number;
  firstBlock: boolean;
  funder: string | null;
  funderLabel: string | null;
  ageHours: number | null;
  sold?: number;
  flags: ("same-funder" | "same-tx" | "exchange-burst" | "fresh-wallet" | "creator-funded" | "creator" | "flipped")[];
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

export type CoinDetail = {
  coin: Coin;
  scan: Scan | null;
  holders: { at: number; list: Holder[]; unavailable?: boolean } | null;
  now: number;
};

export type Receipt = { sig: string; at: number | null; to: string; amount: number; asset: string; mint: string | null };

export type Rewards = {
  at: number;
  treasury: string | null;
  treasuryBalanceSol: number | null;
  unclaimedFeesSol: number | null;
  receipts: Receipt[];
  creators: { creator: string; coins: number; bestMcUsd: number | null; bestSymbol: string; bestMint: string; flagged: boolean }[];
};
