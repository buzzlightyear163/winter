// A small check of the deployed vault program on mainnet, paid by the deployer: open a vault for a throwaway mint address,
// deposit 0.002 SOL, withdraw 0.001 SOL with key #0 (moving to key #1), and refuse a replay. Costs about 0.003 SOL in rent and fees,
// most of which stays in the test vault's rent.
//   PROGRAM_ID=<id> KEYPAIR=<deployer.json> RPC=<mainnet rpc> node --experimental-strip-types tests/mainnet-smoke.mts
import { readFileSync } from "node:fs";
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, ComputeBudgetProgram, sendAndConfirmTransaction } from "@solana/web3.js";
import { WotsKey, withdrawDigest, parseVault } from "../../../shared/pq.ts";
import { openVaultIx, withdrawIx, vaultPda } from "../../../shared/vaultIx.ts";
import { keccak_256 } from "@noble/hashes/sha3.js";

const conn = new Connection(process.env.RPC || "https://api.mainnet-beta.solana.com", "confirmed");
const PROGRAM = new PublicKey(process.env.PROGRAM_ID!);
const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.env.KEYPAIR!, "utf8"))));
const cb = () => [ComputeBudgetProgram.setComputeUnitLimit({ units: 100_000 }), ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 20_000 })];
const send = (ixs: any[]) => sendAndConfirmTransaction(conn, new Transaction().add(...cb(), ...ixs), [payer], { commitment: "confirmed" });

const mint = Keypair.generate().publicKey;
const [vault] = vaultPda(PROGRAM, mint, payer.publicKey);
const k = (i: number) => new WotsKey(keccak_256(new TextEncoder().encode(`smoke-${mint.toBase58()}-${i}`)));

console.log("vault", vault.toBase58());
console.log("open", await send([openVaultIx(PROGRAM, payer.publicKey, mint, k(0).publicKey())]));
console.log("deposit", await send([SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: vault, lamports: 2_000_000 })]));
const lamports = 1_000_000n;
const d = withdrawDigest({ program: PROGRAM.toBytes(), vault: vault.toBytes(), keyIndex: 0, recipient: payer.publicKey.toBytes(), lamports, nextKey: k(1).publicKey() });
const sig = k(0).sign(d);
console.log("withdraw", await send([withdrawIx(PROGRAM, vault, payer.publicKey, lamports, k(1).publicKey(), sig)]));
const st = parseVault(new Uint8Array((await conn.getAccountInfo(vault))!.data))!;
console.log("key index now", st.keyIndex, "balance", await conn.getBalance(vault));
try {
  await conn.simulateTransaction(new Transaction().add(withdrawIx(PROGRAM, vault, payer.publicKey, lamports, k(1).publicKey(), sig)), [payer]).then((r) => {
    if (r.value.err) console.log("replay refused:", JSON.stringify(r.value.err));
    else console.log("REPLAY ACCEPTED (bad)");
  });
} catch (e) {
  console.log("replay refused:", String(e).slice(0, 80));
}
