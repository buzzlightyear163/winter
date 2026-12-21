// WINTER's post-quantum layer, shared by the browser and the API. Pure functions, no network.
//
//   1. Key derivation: the creator's wallet signs one fixed message. Ed25519 signatures are deterministic, so the same wallet
//      always gives the same 64 bytes. They are hashed (HKDF-SHA256) into the ML-DSA-44 seed and one seed per vault key.
//      The signature never leaves the tab. A quantum computer that recovers the wallet's signing scalar from its public key
//      still can't recompute these bytes: the nonce comes from the hidden half of the wallet seed (RFC 8032), and the
//      signature itself is never published.
//   2. The launch receipt: CA, supply, creator, fee recipient (the vault), platform and time, as canonical JSON,
//      signed with ML-DSA-44 (FIPS 204) under the context "winter/receipt/v1".
//   3. The crystal seed and the on-chain commitment: SHA-256 of receipt bytes ‖ ML-DSA-44 public key ‖ signature.
//      The launch writes "winter1:<hex>" as a memo, so the receipt can't be swapped later.
//   4. The vault: DKKW25 target-sum Winternitz over Keccak-256, byte for byte solana-winternitz 0.3.0
//      (849-byte signatures, 41-byte keys). Salts are derived, not random, so the same message always gives the same signature.

import { keccak_256 } from "@noble/hashes/sha3.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";

const te = new TextEncoder();
export const utf8 = (s: string) => te.encode(s);

export function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
const u32le = (n: number) => {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n >>> 0, true);
  return b;
};
const u32be = (n: number) => {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n >>> 0, false);
  return b;
};
export const u64le = (n: bigint) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, n, true);
  return b;
};
export const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export const fromHex = (h: string) => Uint8Array.from((h.replace(/^0x/, "").match(/../g) ?? []).map((x) => parseInt(x, 16)));
const eq = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

// ───────────────────────── 1. key derivation ─────────────────────────

// The one message a creator's wallet signs. Never change it: every key on WINTER is derived from its signature.
export function deriveMessage(wallet: string) {
  return [
    "WINTER key derivation v1",
    "",
    "Signing this message derives your post-quantum keys in this browser tab:",
    "your ML-DSA-44 receipt key and your Winternitz vault keys.",
    "It is not a transaction and costs nothing. Nothing is stored or sent.",
    "",
    `Wallet: ${wallet}`,
  ].join("\n");
}

const SALT = utf8("winter/derive/v1");
export const mldsaSeed = (walletSig: Uint8Array) => hkdf(sha256, walletSig, SALT, utf8("ml-dsa-44"), 32);
export const vaultSeed = (walletSig: Uint8Array, mint: Uint8Array, index: number) =>
  hkdf(sha256, walletSig, SALT, concat(utf8("vault"), mint, u32le(index)), 32);

// ───────────────────────── 2. ML-DSA-44 receipts ─────────────────────────

export const RECEIPT_CONTEXT = utf8("winter/receipt/v1");
export const MLDSA = { publicKey: 1312, signature: 2420 };

export type Receipt = {
  v: 1;
  kind: "winter-launch";
  mint: string; // the CA
  name: string;
  symbol: string;
  supply: string; // raw units, as a string
  decimals: number;
  creator: string;
  feeRecipient: string; // the coin's Winternitz vault
  platform: string; // WINTER's LaunchLab platform config
  vaultProgram: string;
  signedAt: string; // ISO time
};

const RECEIPT_KEYS: (keyof Receipt)[] = ["v", "kind", "mint", "name", "symbol", "supply", "decimals", "creator", "feeRecipient", "platform", "vaultProgram", "signedAt"];

// Canonical bytes: the keys in a fixed order, no spaces.
export function receiptBytes(r: Receipt): Uint8Array {
  const o: Record<string, unknown> = {};
  for (const k of RECEIPT_KEYS) o[k] = r[k];
  return utf8(JSON.stringify(o));
}

export function mldsaKeys(walletSig: Uint8Array) {
  return ml_dsa44.keygen(mldsaSeed(walletSig));
}

export function signReceipt(r: Receipt, secretKey: Uint8Array) {
  return ml_dsa44.sign(receiptBytes(r), secretKey, { context: RECEIPT_CONTEXT });
}

export function verifyReceipt(r: Receipt, signature: Uint8Array, publicKey: Uint8Array): boolean {
  try {
    return ml_dsa44.verify(signature, receiptBytes(r), publicKey, { context: RECEIPT_CONTEXT });
  } catch {
    return false;
  }
}

// The crystal's seed and the memo's payload.
export function receiptHash(r: Receipt, publicKey: Uint8Array, signature: Uint8Array): Uint8Array {
  return sha256(concat(receiptBytes(r), publicKey, signature));
}
export const MEMO_PREFIX = "winter1:";
export const memoFor = (hash: Uint8Array) => `${MEMO_PREFIX}${toHex(hash)}`;

// ───────────────────────── 4. Winternitz (solana-winternitz 0.3.0) ─────────────────────────

export const W = {
  chains: 36,
  positions: 16,
  targetSum: 297,
  saltLen: 21,
  elementLen: 23,
  parameterLen: 18,
  maxTrials: 4096,
  publicKeyLen: 41, // leaf ‖ P
  signatureLen: 849, // salt ‖ 36 chain elements
} as const;
const ELEMENTS_LEN = W.chains * W.elementLen; // 828
const ROLE_CHAIN = 0,
  ROLE_TREE = 1,
  ROLE_MESSAGE = 2;

function encode(salt: Uint8Array, parameter: Uint8Array, leaf: number, message: Uint8Array): Uint8Array | null {
  const d = keccak_256(concat(salt, parameter, Uint8Array.of(ROLE_MESSAGE), u32le(leaf), message));
  const x = new Uint8Array(W.chains);
  let sum = 0;
  for (let i = 0; i < W.chains; i++) {
    x[i] = (d[i >> 1] >> (4 * (i & 1))) & 0x0f;
    sum += x[i];
  }
  return sum === W.targetSum ? x : null;
}

// Construction 2: Trunc_23(Keccak(P ‖ 0 ‖ leaf_be ‖ i ‖ k+1 ‖ x)), stepping from `from` to `to`.
function walk(parameter: Uint8Array, leaf: number, i: number, from: number, to: number, x: Uint8Array): Uint8Array {
  const buf = new Uint8Array(W.parameterLen + 7 + W.elementLen);
  buf.set(parameter, 0);
  buf[18] = ROLE_CHAIN;
  buf.set(u32be(leaf), 19);
  buf[23] = i;
  buf.set(x, 25);
  for (let k = from; k < to; k++) {
    buf[24] = k + 1;
    buf.set(keccak_256(buf).subarray(0, W.elementLen), 25);
  }
  return buf.slice(25);
}

function leafHash(parameter: Uint8Array, leaf: number, ends: Uint8Array[]): Uint8Array {
  return keccak_256(concat(parameter, Uint8Array.of(ROLE_TREE, 0), u32be(leaf), ...ends)).slice(0, W.elementLen);
}

// A one-time key from a 32-byte seed: 36 chain starts and the public parameter P, expanded with Keccak.
export class WotsKey {
  readonly seed: Uint8Array;
  readonly starts: Uint8Array; // 828 bytes
  readonly parameter: Uint8Array; // 18 bytes
  constructor(seed: Uint8Array) {
    if (seed.length !== 32) throw new Error("seed must be 32 bytes");
    this.seed = seed.slice();
    const blocks: Uint8Array[] = [];
    for (let i = 0; blocks.length * 32 < ELEMENTS_LEN + W.parameterLen; i++) blocks.push(keccak_256(concat(utf8("winter/wots/expand"), seed, u32le(i))));
    const all = concat(...blocks);
    this.starts = all.slice(0, ELEMENTS_LEN);
    this.parameter = all.slice(ELEMENTS_LEN, ELEMENTS_LEN + W.parameterLen);
  }
  #start(i: number) {
    return this.starts.subarray(i * W.elementLen, (i + 1) * W.elementLen);
  }
  // leaf ‖ P, 41 bytes: what the vault account stores.
  publicKey(): Uint8Array {
    const ends = Array.from({ length: W.chains }, (_, i) => walk(this.parameter, 0, i, 0, W.positions - 1, this.#start(i)));
    return concat(leafHash(this.parameter, 0, ends), this.parameter);
  }
  // The salt that meets the target sum, derived from the seed and the message: the same message always signs the same way.
  salt(message: Uint8Array): Uint8Array {
    for (let t = 0; t < W.maxTrials; t++) {
      const s = keccak_256(concat(utf8("winter/wots/salt"), this.seed, message, u32le(t))).slice(0, W.saltLen);
      if (encode(s, this.parameter, 0, message)) return s;
    }
    throw new Error("No salt met the target sum. This key can't sign this message.");
  }
  // salt ‖ elements, 849 bytes. Sign one message per key, ever. Retrying the exact same message is safe.
  sign(message: Uint8Array): Uint8Array {
    if (message.length !== 32) throw new Error("digest must be 32 bytes");
    const salt = this.salt(message);
    const x = encode(salt, this.parameter, 0, message)!;
    const el = Array.from({ length: W.chains }, (_, i) => walk(this.parameter, 0, i, 0, x[i], this.#start(i)));
    return concat(salt, ...el);
  }
}

export function wotsVerify(publicKey: Uint8Array, message: Uint8Array, signature: Uint8Array): boolean {
  if (publicKey.length !== W.publicKeyLen || message.length !== 32 || signature.length !== W.signatureLen) return false;
  const parameter = publicKey.subarray(W.elementLen);
  const salt = signature.subarray(0, W.saltLen);
  const x = encode(salt, parameter, 0, message);
  if (!x) return false;
  const ends = Array.from({ length: W.chains }, (_, i) =>
    walk(parameter, 0, i, x[i], W.positions - 1, signature.subarray(W.saltLen + i * W.elementLen, W.saltLen + (i + 1) * W.elementLen)),
  );
  return eq(leafHash(parameter, 0, ends), publicKey.subarray(0, W.elementLen));
}

// ───────────────────────── the vault program's messages ─────────────────────────
// Must match programs/winter-vault/src/lib.rs exactly.

export const VAULT_SEED = utf8("winter-vault");
export const VAULT_LEN = 111; // version, bump, key index, mint, creator, key
export const VAULT_IX = { open: 0, withdraw: 1 } as const;

// What a withdrawal signs: the program, the vault, the key number, where the SOL goes, how much, and the next key.
export function withdrawDigest(o: { program: Uint8Array; vault: Uint8Array; keyIndex: number; recipient: Uint8Array; lamports: bigint; nextKey: Uint8Array }) {
  return keccak_256(concat(utf8("winter-vault/withdraw/v1"), o.program, o.vault, u32le(o.keyIndex), o.recipient, u64le(o.lamports), o.nextKey));
}

export type VaultState = { version: number; bump: number; keyIndex: number; mint: Uint8Array; creator: Uint8Array; key: Uint8Array };
export function parseVault(data: Uint8Array): VaultState | null {
  if (data.length !== VAULT_LEN || data[0] !== 1) return null;
  return {
    version: data[0],
    bump: data[1],
    keyIndex: new DataView(data.buffer, data.byteOffset).getUint32(2, true),
    mint: data.slice(6, 38),
    creator: data.slice(38, 70),
    key: data.slice(70, 111),
  };
}
