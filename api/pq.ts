// WINTER's post-quantum routes, in one function (Vercel Hobby allows 12).
//   GET  ?op=receipt&mint=…         the coin's signed receipt bundle, re-checked against the chain while unverified
//   GET  ?op=vault&mint=…           the coin's Winternitz vault: balance, key number, waiting creator fees, a pending withdrawal
//   GET  ?op=creator&wallet=…       the creator's post-quantum fingerprint from earlier receipts
//   GET  ?op=program                the vault program: id, upgrade authority, whether it is locked
//   POST {op:"open"}                the launch's second transaction: open the vault with key #0 and write the receipt memo
//   POST {op:"receipt"}             store a signed receipt after the launch, checked on the server too
//   POST {op:"sweep"}               claim the creator's LaunchLab fees and deposit them in the coin's vault, one transaction
//   POST {op:"withdraw"}            a withdrawal the creator signed in the browser with the vault's one-time key
//   POST {op:"lock"}                make the vault program immutable (upgrade authority only)
import {
  ComputeBudgetProgram,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import { LAUNCHPAD_PROGRAM, claimCreatorFee, getPdaCreatorFeeVaultAuth, getPdaCreatorVault } from "@raydium-io/raydium-sdk-v2";
import {
  NATIVE_MINT,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createCloseAccountInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { HttpError, body, connection, handle, pk, txToBase64 } from "./_lib/solana";
import { loadCoins } from "./_lib/coins";
import {
  checkBundle,
  findMemo,
  readBundle,
  readIntent,
  saveBundle,
  saveIntent,
  unclaimedCreatorFees,
  vaultInfo,
  vaultProgram,
} from "./_lib/pq";
import { readJson } from "./_lib/store";
import type { Receipt } from "../shared/pq";
import { MEMO_PREFIX, W, fromHex, toHex } from "../shared/bytes";
import { PQV } from "./_lib/pq";

const { withdrawDigest, wotsVerify } = PQV;
import { memoIx, openVaultIx, withdrawIx } from "../shared/vaultIx";

const PRIORITY = Number(process.env.PRIORITY_MICROLAMPORTS || 30_000);
const LOADER = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");

async function build(payer: PublicKey, ixs: TransactionInstruction[], cu = 200_000) {
  const { blockhash, lastValidBlockHeight } = await connection().getLatestBlockhash("confirmed");
  const msg = new TransactionMessage({
    payerKey: payer,
    recentBlockhash: blockhash,
    instructions: [ComputeBudgetProgram.setComputeUnitLimit({ units: cu }), ComputeBudgetProgram.setComputeUnitPrice({ microLamports: PRIORITY }), ...ixs],
  }).compileToV0Message();
  const tx = new VersionedTransaction(msg);
  const size = tx.serialize().length;
  if (size > 1232) throw new HttpError(400, `Transaction too large (${size} bytes).`);
  return { tx: txToBase64(tx), lastValidBlockHeight, bytes: size };
}

function needProgram() {
  const p = vaultProgram();
  if (!p) throw new HttpError(503, "WINTER's vault program is not set up yet.");
  return p;
}

async function coinOf(mint: string, tries = 1) {
  for (let i = 0; i < tries; i++) {
    const [row] = await loadCoins([mint]);
    if (row) return row;
    if (i < tries - 1) await new Promise((r) => setTimeout(r, 1500));
  }
  return null;
}

async function programStatus() {
  const program = vaultProgram();
  if (!program) return { program: null, deployed: false, locked: false, authority: null };
  const [programData] = PublicKey.findProgramAddressSync([program.toBytes()], LOADER);
  const [pAcc, dAcc] = await connection().getMultipleAccountsInfo([program, programData]);
  let authority: string | null = null;
  let locked = false;
  if (dAcc && dAcc.data.length >= 45) {
    const has = dAcc.data[12] === 1;
    authority = has ? new PublicKey(dAcc.data.subarray(13, 45)).toBase58() : null;
    locked = !has;
  }
  return { program: program.toBase58(), deployed: !!pAcc?.executable, locked, authority, programData: programData.toBase58() };
}

export default handle(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    const op = String(req.query.op || "");
    if (op === "receipt") {
      const mint = pk(req.query.mint, "mint").toBase58();
      let b = await readBundle(mint);
      if (!b) throw new HttpError(404, "No WINTER receipt for this coin.");
      if (!b.verified && Date.now() - b.checkedAt > 20_000) {
        const coin = await coinOf(mint);
        b = await checkBundle(b, coin);
        await saveBundle(b);
      }
      return b;
    }
    if (op === "vault") {
      const mint = pk(req.query.mint, "mint").toBase58();
      const coin = await coinOf(mint);
      if (!coin) throw new HttpError(404, "This coin is not on LaunchLab.");
      const [v, fees] = await Promise.all([vaultInfo(mint, coin.creator), unclaimedCreatorFees(coin.creator)]);
      const intent = v?.exists ? await readIntent(v.vault, v.keyIndex) : null;
      return { creator: coin.creator, vault: v, creatorFeesSol: fees, intent };
    }
    if (op === "creator") {
      const wallet = pk(req.query.wallet, "wallet").toBase58();
      return (await readJson<{ fingerprint: string }>(`creators/${wallet}.json`)) ?? { fingerprint: null };
    }
    if (op === "program") return programStatus();
    throw new HttpError(400, "Unknown op");
  }

  const b = body(req);
  const op = String(b.op || "");

  if (op === "open") {
    const program = needProgram();
    const acc = await connection().getAccountInfo(program);
    if (!acc?.executable) throw new HttpError(503, "WINTER's vault program is not live yet.");
    const owner = pk(b.owner, "owner");
    const mint = pk(b.mint, "mint");
    const firstKey = fromHex(String(b.firstKey || ""));
    const memo = String(b.memo || "");
    if (firstKey.length !== W.publicKeyLen) throw new HttpError(400, "The vault key must be 41 bytes.");
    if (!new RegExp(`^${MEMO_PREFIX}[0-9a-f]{64}$`).test(memo)) throw new HttpError(400, "Bad receipt memo.");
    // Already open (a retry after the launch): write the memo with a 0-SOL touch of the vault, so it shows in the vault's history.
    const v = await vaultInfo(mint.toBase58(), owner.toBase58()).catch(() => null);
    if (v?.exists) return build(owner, [SystemProgram.transfer({ fromPubkey: owner, toPubkey: new PublicKey(v.vault), lamports: 0 }), memoIx(owner, memo)], 30_000);
    return build(owner, [openVaultIx(program, owner, mint, firstKey), memoIx(owner, memo)], 60_000);
  }

  if (op === "receipt") {
    const r = b.receipt as Receipt;
    if (!r || typeof r !== "object" || r.v !== 1 || r.kind !== "winter-launch") throw new HttpError(400, "Not a WINTER receipt.");
    const mint = pk(r.mint, "mint").toBase58();
    const existing = await readBundle(mint);
    if (existing?.verified) return existing;
    const coin = await coinOf(mint, 4);
    let bundle = await checkBundle({ receipt: r, publicKey: String(b.publicKey || ""), signature: String(b.signature || "") }, coin);
    for (let i = 0; i < 3 && !bundle.verified && bundle.problems.every((p) => p.includes("not on Solana yet")); i++) {
      await new Promise((r) => setTimeout(r, 2000));
      bundle = await checkBundle(bundle, coin);
    }
    // A wrong signature or a receipt for someone else's coin is never stored.
    if (bundle.problems.some((p) => !p.includes("not on Solana yet"))) throw new HttpError(400, bundle.problems.join(" "));
    await saveBundle(bundle);
    return bundle;
  }

  if (op === "sweep") {
    const program = needProgram();
    const owner = pk(b.owner, "owner");
    const mint = pk(b.mint, "mint").toBase58();
    const coin = await coinOf(mint);
    if (!coin) throw new HttpError(404, "This coin is not on LaunchLab.");
    if (coin.creator !== owner.toBase58()) throw new HttpError(403, "Only the coin's creator can sweep its fees.");
    const v = await vaultInfo(mint, coin.creator);
    if (!v?.exists) throw new HttpError(400, "This coin has no WINTER vault.");
    const fees = await unclaimedCreatorFees(coin.creator);
    const lamports = Math.floor(fees * 1e9);
    if (lamports < 10_000) throw new HttpError(400, "No creator fees to sweep yet.");
    const ata = getAssociatedTokenAddressSync(NATIVE_MINT, owner);
    const ixs = [
      createAssociatedTokenAccountIdempotentInstruction(owner, ata, owner, NATIVE_MINT),
      claimCreatorFee(
        LAUNCHPAD_PROGRAM,
        owner,
        getPdaCreatorFeeVaultAuth(LAUNCHPAD_PROGRAM).publicKey,
        getPdaCreatorVault(LAUNCHPAD_PROGRAM, owner, NATIVE_MINT).publicKey,
        ata,
        NATIVE_MINT,
        TOKEN_PROGRAM_ID,
      ),
      createCloseAccountInstruction(ata, owner, owner),
      SystemProgram.transfer({ fromPubkey: owner, toPubkey: new PublicKey(v.vault), lamports }),
    ];
    return { ...(await build(owner, ixs, 200_000)), sweptSol: lamports / 1e9, vault: v.vault, program: program.toBase58() };
  }

  if (op === "withdraw") {
    const program = needProgram();
    const payer = pk(b.payer, "payer");
    const mint = pk(b.mint, "mint").toBase58();
    const recipient = pk(b.recipient, "recipient");
    const lamports = BigInt(String(b.lamports ?? "0"));
    const nextKey = fromHex(String(b.nextKey || ""));
    const signature = fromHex(String(b.signature || ""));
    const coin = await coinOf(mint);
    if (!coin) throw new HttpError(404, "This coin is not on LaunchLab.");
    const v = await vaultInfo(mint, coin.creator);
    if (!v?.exists || !v.key) throw new HttpError(400, "This coin has no WINTER vault.");
    const vault = new PublicKey(v.vault);
    if (recipient.equals(vault)) throw new HttpError(400, "The vault can't pay itself.");
    const rAcc = await connection().getAccountInfo(recipient);
    if (rAcc && (rAcc.executable || !rAcc.owner.equals(SystemProgram.programId)))
      throw new HttpError(400, "Send to a normal wallet address. This address belongs to a program.");
    if (lamports > BigInt(Math.floor(v.availableSol * 1e9))) throw new HttpError(400, "That is more than the vault holds.");
    const digest = withdrawDigest({ program: program.toBytes(), vault: vault.toBytes(), keyIndex: v.keyIndex, recipient: recipient.toBytes(), lamports, nextKey });
    if (!wotsVerify(fromHex(v.key), digest, signature)) throw new HttpError(400, "The one-time signature does not match this vault's current key.");
    const intent = await readIntent(v.vault, v.keyIndex);
    if (intent && intent.digest !== toHex(digest))
      throw new HttpError(409, `Key #${v.keyIndex} already signed another withdrawal (${Number(BigInt(intent.lamports)) / 1e9} SOL to ${intent.recipient}). Retry that one.`);
    if (!intent)
      await saveIntent({ vault: v.vault, keyIndex: v.keyIndex, digest: toHex(digest), recipient: recipient.toBase58(), lamports: lamports.toString(), nextKey: toHex(nextKey), at: Date.now() });
    return build(payer, [withdrawIx(program, vault, recipient, lamports, nextKey, signature)], 120_000);
  }

  if (op === "lock") {
    const st = await programStatus();
    const owner = pk(b.owner, "owner");
    if (!st.program || !st.deployed) throw new HttpError(400, "The vault program is not deployed.");
    if (st.locked) throw new HttpError(400, "The vault program is already locked.");
    if (st.authority !== owner.toBase58()) throw new HttpError(403, "Only the program's upgrade authority can lock it.");
    // BPF Upgradeable Loader SetAuthority (4) with no new authority: the program can never be changed again.
    const ix = new TransactionInstruction({
      programId: LOADER,
      keys: [
        { pubkey: new PublicKey(st.programData!), isSigner: false, isWritable: true },
        { pubkey: owner, isSigner: true, isWritable: false },
      ],
      data: Buffer.from([4, 0, 0, 0]),
    });
    return build(owner, [ix], 30_000);
  }

  if (op === "memo") {
    // Re-check where a coin's memo is (used by /verify when the bundle predates the memo).
    const program = needProgram();
    const mint = pk(b.mint, "mint");
    const creator = pk(b.creator, "creator");
    const hash = String(b.hash || "");
    if (!/^[0-9a-f]{64}$/.test(hash)) throw new HttpError(400, "Bad hash.");
    const [vault] = PublicKey.findProgramAddressSync([new TextEncoder().encode("winter-vault"), mint.toBytes(), creator.toBytes()], program);
    return { memoSig: await findMemo(vault, hash) };
  }

  throw new HttpError(400, "Unknown op");
});
