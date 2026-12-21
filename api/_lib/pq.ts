// WINTER's post-quantum layer on the server: signed receipts, the coins' Winternitz vaults and withdrawal intents.
import { PublicKey } from "@solana/web3.js";
import { LAUNCHPAD_PROGRAM, getPdaCreatorVault } from "@raydium-io/raydium-sdk-v2";
import { NATIVE_MINT } from "@solana/spl-token";
import { createHash } from "crypto";
import type * as PqModule from "../../shared/pq";
import type { Receipt } from "../../shared/pq";
import { MLDSA, VAULT_LEN, fromHex, memoFor, parseVault, toHex } from "../../shared/bytes";

// shared/pq.ts bundled to CommonJS (scripts/build_pq_vendor.mjs): its crypto libraries are ESM-only.
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const PQV: typeof PqModule = require("./pq-vendor.cjs");
const { receiptHash, verifyReceipt } = PQV;
import { vaultPda, vaultProgramId } from "../../shared/vaultIx";
import { connection } from "./solana";
import { listJson, putJson, readJson, cached } from "./store";
import type { CoinRow } from "./coins";

export type ReceiptBundle = {
  receipt: Receipt;
  publicKey: string; // ML-DSA-44 public key, hex
  signature: string; // ML-DSA-44 signature, hex
  hash: string; // SHA-256 of receipt bytes ‖ public key ‖ signature: the crystal's seed and the memo payload
  fingerprint: string; // SHA-256 of the public key: the creator's post-quantum identity
  memoSig: string | null; // the transaction that wrote "winter1:<hash>" on Solana
  verified: boolean; // signature valid, fields match the chain, memo found
  problems: string[];
  checkedAt: number;
};

export type CoinPq = {
  receipt: string;
  scheme: "ML-DSA-44";
  verified: boolean;
  vault: string | null;
  vaultSol: number;
  keyIndex: number;
  qsafe: boolean;
};

export function vaultProgram(): PublicKey | null {
  return vaultProgramId(process.env.VAULT_PROGRAM);
}

export const fingerprintOf = (pkHex: string) => createHash("sha256").update(fromHex(pkHex)).digest("hex");

let rentCache: number | null = null;
export async function vaultRent() {
  if (rentCache == null) rentCache = await connection().getMinimumBalanceForRentExemption(VAULT_LEN);
  return rentCache;
}

// Finds the memo transaction among the vault's own transactions (the launch's second transaction opens the vault and writes the memo).
export async function findMemo(vault: PublicKey, hash: string): Promise<string | null> {
  const want = memoFor(fromHex(hash));
  try {
    const sigs = await connection().getSignaturesForAddress(vault, { limit: 30 });
    for (const s of sigs) if (!s.err && s.memo && s.memo.includes(want)) return s.signature;
  } catch {}
  return null;
}

// Checks a submitted receipt against the signature, the coin's pool and the chain.
export async function checkBundle(
  input: { receipt: Receipt; publicKey: string; signature: string },
  coin: CoinRow | null,
): Promise<ReceiptBundle> {
  const problems: string[] = [];
  const r = input.receipt;
  const pkb = fromHex(input.publicKey);
  const sig = fromHex(input.signature);
  if (pkb.length !== MLDSA.publicKey) problems.push("The ML-DSA-44 public key has the wrong length.");
  if (sig.length !== MLDSA.signature) problems.push("The ML-DSA-44 signature has the wrong length.");
  const sigOk = problems.length === 0 && verifyReceipt(r, sig, pkb);
  if (!sigOk) problems.push("The ML-DSA-44 signature does not verify.");
  const hash = toHex(receiptHash(r, pkb, sig));
  const program = vaultProgram();
  let memoSig: string | null = null;
  if (!coin) problems.push("The coin is not on LaunchLab.");
  if (!program) problems.push("WINTER's vault program is not configured.");
  if (coin && program) {
    if (r.mint !== coin.mint) problems.push("The receipt names another coin.");
    if (r.creator !== coin.creator) problems.push("The receipt's creator is not the coin's creator.");
    const [vault] = vaultPda(program, new PublicKey(coin.mint), new PublicKey(coin.creator));
    if (r.feeRecipient !== vault.toBase58()) problems.push("The fee recipient is not the coin's vault.");
    if (r.vaultProgram !== program.toBase58()) problems.push("The receipt names another vault program.");
    memoSig = await findMemo(vault, hash);
    if (!memoSig) problems.push("The receipt's commitment is not on Solana yet.");
  }
  return {
    receipt: r,
    publicKey: input.publicKey,
    signature: input.signature,
    hash,
    fingerprint: fingerprintOf(input.publicKey),
    memoSig,
    verified: problems.length === 0,
    problems,
    checkedAt: Date.now(),
  };
}

export async function readBundle(mint: string) {
  return readJson<ReceiptBundle>(`receipts/${mint}.json`);
}

export async function saveBundle(b: ReceiptBundle) {
  await putJson(`receipts/${b.receipt.mint}.json`, b);
  const c = await readJson<{ fingerprint: string }>(`creators/${b.receipt.creator}.json`);
  if (!c && b.verified) await putJson(`creators/${b.receipt.creator}.json`, { fingerprint: b.fingerprint, firstMint: b.receipt.mint, at: Date.now() });
}

export type VaultInfo = {
  program: string;
  vault: string;
  exists: boolean;
  keyIndex: number;
  lamports: number;
  rentLamports: number;
  availableSol: number;
  key: string | null; // the current one-time public key, hex
};

export async function vaultInfo(mint: string, creator: string): Promise<VaultInfo | null> {
  const program = vaultProgram();
  if (!program) return null;
  const [vault] = vaultPda(program, new PublicKey(mint), new PublicKey(creator));
  const [acc, rent] = await Promise.all([connection().getAccountInfo(vault), vaultRent()]);
  const st = acc && acc.owner.equals(program) ? parseVault(new Uint8Array(acc.data)) : null;
  return {
    program: program.toBase58(),
    vault: vault.toBase58(),
    exists: !!st,
    keyIndex: st?.keyIndex ?? 0,
    lamports: acc?.lamports ?? 0,
    rentLamports: rent,
    availableSol: st ? Math.max(0, (acc!.lamports - rent) / 1e9) : 0,
    key: st ? toHex(st.key) : null,
  };
}

// Creator fees waiting in LaunchLab for this creator (one vault per creator, across all their LaunchLab coins).
export async function unclaimedCreatorFees(creator: string): Promise<number> {
  const v = getPdaCreatorVault(LAUNCHPAD_PROGRAM, new PublicKey(creator), NATIVE_MINT).publicKey;
  try {
    return (await connection().getTokenAccountBalance(v)).value.uiAmount || 0;
  } catch {
    return 0;
  }
}

// The receipt and vault of every listed coin, for the board, explore and the hero.
export async function attachPq(rows: CoinRow[]): Promise<void> {
  const program = vaultProgram();
  if (!rows.length) return;
  const bundles = await cached("receipts", 20_000, () => listJson<ReceiptBundle>("receipts/"));
  const byMint = new Map(bundles.map((b) => [b.receipt.mint, b]));
  const withB = rows.filter((r) => byMint.has(r.mint));
  if (!withB.length) return;
  const vaults = program ? withB.map((r) => vaultPda(program, new PublicKey(r.mint), new PublicKey(r.creator))[0]) : [];
  const [accs, rent] = program
    ? await Promise.all([connection().getMultipleAccountsInfo(vaults).catch(() => vaults.map(() => null)), vaultRent().catch(() => 0)])
    : [[], 0];
  withB.forEach((row, i) => {
    const b = byMint.get(row.mint)!;
    const acc = accs[i] ?? null;
    const st = acc && program && acc.owner.equals(program) ? parseVault(new Uint8Array(acc.data)) : null;
    row.pq = {
      receipt: b.hash,
      scheme: "ML-DSA-44",
      verified: b.verified,
      vault: vaults[i]?.toBase58() ?? null,
      vaultSol: st ? Math.max(0, (acc!.lamports - (rent as number)) / 1e9) : 0,
      keyIndex: st?.keyIndex ?? 0,
      qsafe: b.verified && !!st,
    };
  });
}

// Withdrawal intents: the first signed withdrawal for a vault key is recorded, so a key never signs two different messages.
export type Intent = { vault: string; keyIndex: number; digest: string; recipient: string; lamports: string; nextKey: string; at: number };
export const intentPath = (vault: string, keyIndex: number) => `intents/${vault}-${keyIndex}.json`;
export const readIntent = (vault: string, keyIndex: number) => readJson<Intent>(intentPath(vault, keyIndex));
export const saveIntent = (i: Intent) => putJson(intentPath(i.vault, i.keyIndex), i);
