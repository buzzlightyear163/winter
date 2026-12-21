// Instructions for WINTER's vault program (programs/winter-vault) and the receipt memo. Used by the site and the API.
import { PublicKey, SystemProgram, TransactionInstruction } from "@solana/web3.js";
import { concat, u64le, VAULT_SEED, W } from "./bytes";
import { PQ } from "./brand";

export const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

export function vaultProgramId(override?: string | null): PublicKey | null {
  const id = (override || PQ.vaultProgram || "").trim();
  if (!id) return null;
  try {
    return new PublicKey(id);
  } catch {
    return null;
  }
}

// One vault per coin and creator.
export function vaultPda(program: PublicKey, mint: PublicKey, creator: PublicKey) {
  return PublicKey.findProgramAddressSync([VAULT_SEED, mint.toBytes(), creator.toBytes()], program);
}

export function openVaultIx(program: PublicKey, creator: PublicKey, mint: PublicKey, firstKey: Uint8Array) {
  if (firstKey.length !== W.publicKeyLen) throw new Error("A vault key is 41 bytes.");
  const [vault, bump] = vaultPda(program, mint, creator);
  return new TransactionInstruction({
    programId: program,
    keys: [
      { pubkey: creator, isSigner: true, isWritable: true },
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.from(concat(Uint8Array.of(0, bump), mint.toBytes(), firstKey)),
  });
}

export function withdrawIx(program: PublicKey, vault: PublicKey, recipient: PublicKey, lamports: bigint, nextKey: Uint8Array, signature: Uint8Array) {
  if (nextKey.length !== W.publicKeyLen || signature.length !== W.signatureLen) throw new Error("Bad key or signature length.");
  return new TransactionInstruction({
    programId: program,
    keys: [
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: recipient, isSigner: false, isWritable: true },
    ],
    data: Buffer.from(concat(Uint8Array.of(1), u64le(lamports), nextKey, signature)),
  });
}

export function memoIx(signer: PublicKey, text: string) {
  return new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [{ pubkey: signer, isSigner: true, isWritable: false }], data: Buffer.from(text, "utf8") });
}
