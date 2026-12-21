// Byte helpers and fixed sizes, with no dependencies, so the API can load them without the ESM-only crypto libraries.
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
export const u32le = (n: number) => {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n >>> 0, true);
  return b;
};
export const u32be = (n: number) => {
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

// solana-winternitz 0.3.0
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

export const MLDSA = { publicKey: 1312, signature: 2420 };
export const VAULT_SEED = utf8("winter-vault");
export const VAULT_LEN = 111; // version, bump, key index, mint, creator, key
export const MEMO_PREFIX = "winter1:";
export const memoFor = (hash: Uint8Array) => `${MEMO_PREFIX}${toHex(hash)}`;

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
