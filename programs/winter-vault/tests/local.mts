// End-to-end test of the vault program on a local validator, with the site's own TypeScript signer (shared/pq.ts).
//   PROGRAM_ID=<id> RPC=http://127.0.0.1:8899 node --experimental-strip-types tests/local.mts
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  ComputeBudgetProgram,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { WotsKey, withdrawDigest, parseVault, concat, u64le, VAULT_SEED, W } from "../../../shared/pq.ts";
import { keccak_256 } from "@noble/hashes/sha3.js";

const conn = new Connection(process.env.RPC || "http://127.0.0.1:8899", "confirmed");
const PROGRAM = new PublicKey(process.env.PROGRAM_ID!);
let pass = 0,
  fail = 0;
const ok = (c: boolean, m: string) => {
  console.log(`${c ? "PASS" : "FAIL"} ${m}`);
  c ? pass++ : fail++;
};

async function fund(k: PublicKey, sol: number) {
  const s = await conn.requestAirdrop(k, sol * LAMPORTS_PER_SOL);
  await conn.confirmTransaction(s, "confirmed");
}
const key = (mint: Uint8Array, i: number) => new WotsKey(keccak_256(concat(new TextEncoder().encode("test"), mint, Uint8Array.of(i))));

function vaultAddress(mint: PublicKey, creator: PublicKey) {
  return PublicKey.findProgramAddressSync([VAULT_SEED, mint.toBuffer(), creator.toBuffer()], PROGRAM);
}

function openIx(creator: PublicKey, vault: PublicKey, bump: number, mint: PublicKey, pk: Uint8Array) {
  return new TransactionInstruction({
    programId: PROGRAM,
    keys: [
      { pubkey: creator, isSigner: true, isWritable: true },
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.from(concat(Uint8Array.of(0, bump), mint.toBytes(), pk)),
  });
}

function withdrawIx(vault: PublicKey, recipient: PublicKey, lamports: bigint, nextKey: Uint8Array, sig: Uint8Array) {
  return new TransactionInstruction({
    programId: PROGRAM,
    keys: [
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: recipient, isSigner: false, isWritable: true },
    ],
    data: Buffer.from(concat(Uint8Array.of(1), u64le(lamports), nextKey, sig)),
  });
}

async function send(payer: Keypair, ixs: TransactionInstruction[], extra: Keypair[] = []) {
  const tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 120_000 }), ...ixs);
  const size = (() => {
    tx.feePayer = payer.publicKey;
    tx.recentBlockhash = "11111111111111111111111111111111";
    return tx.serializeMessage().length + 1 + 64 * (1 + extra.length);
  })();
  try {
    const sig = await sendAndConfirmTransaction(conn, tx, [payer, ...extra], { commitment: "confirmed" });
    const t = await conn.getTransaction(sig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
    return { ok: true, size, cu: t?.meta?.computeUnitsConsumed };
  } catch (e: any) {
    return { ok: false, size, err: String(e?.message || e).slice(0, 160) };
  }
}

async function main() {
  const creator = Keypair.generate();
  const relayer = Keypair.generate(); // someone else pays the withdrawal fee: authority is the Winternitz signature alone
  const recipient = Keypair.generate().publicKey;
  await fund(creator.publicKey, 5);
  await fund(relayer.publicKey, 2);
  const mint = Keypair.generate().publicKey;
  const [vault, bump] = vaultAddress(mint, creator.publicKey);
  const k0 = key(mint.toBytes(), 0);

  // A stranger pre-funds the vault address: open still works.
  await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: relayer.publicKey, toPubkey: vault, lamports: 1_000_000 })), [relayer]);
  let r = await send(creator, [openIx(creator.publicKey, vault, bump, mint.toBytes() as any, k0.publicKey())]);
  ok(r.ok, `open (pre-funded address) cu=${r.cu} ${r.err ?? ""}`);
  r = await send(creator, [openIx(creator.publicKey, vault, bump, mint.toBytes() as any, k0.publicKey())]);
  ok(!r.ok, "open twice is refused");

  // Wrong creator can't open someone else's vault address.
  const other = Keypair.generate();
  await fund(other.publicKey, 1);
  const mint2 = Keypair.generate().publicKey;
  const [v2, b2] = vaultAddress(mint2, creator.publicKey);
  r = await send(other, [openIx(other.publicKey, v2, b2, mint2.toBytes() as any, k0.publicKey())]);
  ok(!r.ok, "a different wallet can't open the creator's vault");

  // Deposit like a fee sweep.
  await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: creator.publicKey, toPubkey: vault, lamports: 2 * LAMPORTS_PER_SOL })), [creator]);
  let info = await conn.getAccountInfo(vault);
  let st = parseVault(new Uint8Array(info!.data))!;
  ok(st.keyIndex === 0 && Buffer.from(st.key).equals(Buffer.from(k0.publicKey())), "state holds key #0");

  // Withdraw 0.5 SOL with key #0, naming key #1.
  const k1 = key(mint.toBytes(), 1);
  const amt = BigInt(0.5 * LAMPORTS_PER_SOL);
  const d0 = withdrawDigest({ program: PROGRAM.toBytes(), vault: vault.toBytes(), keyIndex: 0, recipient: recipient.toBytes(), lamports: amt, nextKey: k1.publicKey() });
  const s0 = k0.sign(d0);
  ok(s0.length === W.signatureLen, "signature is 849 bytes");
  r = await send(relayer, [withdrawIx(vault, recipient, amt, k1.publicKey(), s0)]);
  ok(r.ok, `withdraw #0 (paid by another wallet) cu=${r.cu} tx=${r.size} bytes ${r.err ?? ""}`);
  ok((await conn.getBalance(recipient)) === Number(amt), "recipient got 0.5 SOL");
  st = parseVault(new Uint8Array((await conn.getAccountInfo(vault))!.data))!;
  ok(st.keyIndex === 1 && Buffer.from(st.key).equals(Buffer.from(k1.publicKey())), "vault re-keyed to #1");

  // Replaying the same signature fails: the key it was made for is gone.
  r = await send(relayer, [withdrawIx(vault, recipient, amt, k1.publicKey(), s0)]);
  ok(!r.ok, "replay of signature #0 is refused");

  // Changing the amount or recipient breaks the signature.
  const d1 = withdrawDigest({ program: PROGRAM.toBytes(), vault: vault.toBytes(), keyIndex: 1, recipient: recipient.toBytes(), lamports: amt, nextKey: key(mint.toBytes(), 2).publicKey() });
  const s1 = k1.sign(d1);
  r = await send(relayer, [withdrawIx(vault, recipient, amt + 1n, key(mint.toBytes(), 2).publicKey(), s1)]);
  ok(!r.ok, "a tampered amount is refused");
  r = await send(relayer, [withdrawIx(vault, relayer.publicKey, amt, key(mint.toBytes(), 2).publicKey(), s1)]);
  ok(!r.ok, "a tampered recipient is refused");

  // Overdraw: more than the balance above rent.
  const k2 = key(mint.toBytes(), 2);
  const big = BigInt(5 * LAMPORTS_PER_SOL);
  const dBig = withdrawDigest({ program: PROGRAM.toBytes(), vault: vault.toBytes(), keyIndex: 1, recipient: recipient.toBytes(), lamports: big, nextKey: k2.publicKey() });
  r = await send(relayer, [withdrawIx(vault, recipient, big, k2.publicKey(), k1.sign(dBig))]);
  ok(!r.ok, "overdraw is refused");

  // Withdraw everything above rent with key #1 (the exact message signed first: d1 at amt).
  r = await send(relayer, [withdrawIx(vault, recipient, amt, key(mint.toBytes(), 2).publicKey(), s1)]);
  ok(r.ok, `withdraw #1 cu=${r.cu} ${r.err ?? ""}`);
  const bal = await conn.getBalance(vault);
  const rent = await conn.getMinimumBalanceForRentExemption(111);
  ok(bal >= rent, `vault keeps its rent (${bal} >= ${rent})`);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
