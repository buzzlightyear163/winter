// A coin's post-quantum record on its page: the frost crystal, the signed receipt and the Winternitz vault, live.
// The creator sweeps LaunchLab fees into the vault and withdraws from it here, signing with the vault's one-time key in this tab.
import { useState } from "react";
import { Link } from "react-router-dom";
import { useWallet } from "@solana/wallet-adapter-react";
import { Crystal } from "../components/Crystal";
import { usePoll } from "../lib/hooks";
import { useSite } from "../lib/site";
import { pqLib, usePqKeys, useSendTxs } from "../lib/pq";
import { postJSON, type Coin } from "../lib/api";
import { short, sol } from "../lib/format";
import { PQ } from "../../shared/brand";
import { OUR_CURVE } from "../../shared/curve";

type Bundle = {
  receipt: { mint: string; creator: string; feeRecipient: string; signedAt: string; supply: string; platform: string; vaultProgram: string };
  hash: string;
  fingerprint: string;
  memoSig: string | null;
  verified: boolean;
  problems: string[];
};
type VaultResp = {
  creator: string;
  vault: { program: string; vault: string; exists: boolean; keyIndex: number; availableSol: number; key: string | null } | null;
  creatorFeesSol: number;
  intent: { recipient: string; lamports: string; keyIndex: number } | null;
};

const solscan = (k: string, kind: "account" | "tx" = "account") => `https://solscan.io/${kind}/${k}`;

export function CoinPq({ coin }: { coin: Coin }) {
  const { publicKey } = useWallet();
  const { openWallet, toast } = useSite();
  const { derive } = usePqKeys();
  const sendTxs = useSendTxs();
  const rc = usePoll<Bundle>(`/api/pq?op=receipt&mint=${coin.mint}`, 30_000);
  const vq = usePoll<VaultResp>(`/api/pq?op=vault&mint=${coin.mint}`, 10_000);
  const b = rc.data;
  const v = vq.data?.vault;
  const isCreator = !!publicKey && publicKey.toBase58() === coin.creator;
  const [busy, setBusy] = useState<null | "sweep" | "withdraw" | "finish">(null);
  const [amount, setAmount] = useState("");
  const [to, setTo] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const noReceipt = rc.error?.includes("No WINTER receipt");
  const qsafe = !!b?.verified && !!v?.exists;
  const seed = b?.hash || coin.mint;

  // If the launch's second transaction never landed: sign a receipt now and open the vault (or write the memo).
  async function finish() {
    if (!publicKey || !v) return;
    setErr(null);
    setBusy("finish");
    try {
      const lib = await pqLib();
      const { PublicKey } = await import("@solana/web3.js");
      const keys = await derive();
      const mint = new PublicKey(coin.mint);
      const receipt: import("../../shared/pq").Receipt = {
        v: 1,
        kind: "winter-launch",
        mint: coin.mint,
        name: coin.name,
        symbol: coin.symbol,
        supply: OUR_CURVE.raw.supply,
        decimals: 6,
        creator: coin.creator,
        feeRecipient: v.vault,
        platform: coin.platformId,
        vaultProgram: v.program,
        signedAt: new Date().toISOString(),
      };
      const signature = lib.signReceipt(receipt, keys.mldsa.secretKey);
      const hash = lib.receiptHash(receipt, keys.mldsa.publicKey, signature);
      const firstKey = new lib.WotsKey(lib.vaultSeed(keys.walletSig, mint.toBytes(), 0)).publicKey();
      const r = await postJSON<{ tx: string }>("/api/pq", { op: "open", owner: publicKey.toBase58(), mint: coin.mint, firstKey: lib.toHex(firstKey), memo: lib.memoFor(hash) });
      await sendTxs([r.tx]);
      await postJSON("/api/pq", { op: "receipt", receipt, publicKey: lib.toHex(keys.mldsa.publicKey), signature: lib.toHex(signature) });
      toast("Signed and vaulted.");
    } catch (e: any) {
      setErr(String(e?.message || e));
    } finally {
      setBusy(null);
    }
  }

  async function sweep() {
    if (!publicKey) return openWallet();
    setErr(null);
    setBusy("sweep");
    try {
      const r = await postJSON<{ tx: string; sweptSol: number }>("/api/pq", { op: "sweep", owner: publicKey.toBase58(), mint: coin.mint });
      await sendTxs([r.tx]);
      toast(`${sol(r.sweptSol, 4)} swept into the vault.`);
    } catch (e: any) {
      setErr(String(e?.message || e));
    } finally {
      setBusy(null);
    }
  }

  async function withdraw(retry?: { recipient: string; lamports: string }) {
    if (!publicKey) return openWallet();
    if (!v?.exists || !v.key) return;
    setErr(null);
    setBusy("withdraw");
    try {
      const lib = await pqLib();
      const { PublicKey } = await import("@solana/web3.js");
      const recipient = new PublicKey(retry?.recipient || to.trim() || publicKey.toBase58());
      const lamports = retry ? BigInt(retry.lamports) : BigInt(Math.round(Number(amount) * 1e9));
      if (!retry && !(Number(amount) > 0)) throw new Error("Enter an amount.");
      const keys = await derive();
      const mint = new PublicKey(coin.mint).toBytes();
      const key = new lib.WotsKey(lib.vaultSeed(keys.walletSig, mint, v.keyIndex));
      if (lib.toHex(key.publicKey()) !== v.key) throw new Error("This wallet's keys don't open this vault. Use the wallet that launched the coin.");
      const nextKey = new lib.WotsKey(lib.vaultSeed(keys.walletSig, mint, v.keyIndex + 1)).publicKey();
      const digest = lib.withdrawDigest({
        program: new PublicKey(v.program).toBytes(),
        vault: new PublicKey(v.vault).toBytes(),
        keyIndex: v.keyIndex,
        recipient: recipient.toBytes(),
        lamports,
        nextKey,
      });
      const signature = key.sign(digest);
      const r = await postJSON<{ tx: string }>("/api/pq", {
        op: "withdraw",
        payer: publicKey.toBase58(),
        mint: coin.mint,
        recipient: recipient.toBase58(),
        lamports: lamports.toString(),
        nextKey: lib.toHex(nextKey),
        signature: lib.toHex(signature),
      });
      await sendTxs([r.tx]);
      setAmount("");
      toast(`Withdrawn. The vault moved to key #${v.keyIndex + 1}.`);
    } catch (e: any) {
      setErr(String(e?.message || e));
    } finally {
      setBusy(null);
    }
  }

  const pending = vq.data?.intent && v && vq.data.intent.keyIndex === v.keyIndex ? vq.data.intent : null;

  return (
    <section className="coinpq">
      <div className="cpq-fig">
        <div className="sp-top mono">
          <span>FIG. 01 · Frost mark</span>
          <span className={`qsafe${qsafe ? "" : " off"}`}>
            <i /> {qsafe ? "Q-safe" : noReceipt ? "No receipt" : "Checking"}
          </span>
        </div>
        <div className="cpq-stage">
          <Crystal seed={seed} size={210} grow title={`Frost crystal of $${coin.symbol}`} />
        </div>
        <span className="mono dim cpq-hash">{b ? `sha256 ${short(b.hash, 8)}` : noReceipt ? "grown from the mint, no receipt" : "reading the receipt…"}</span>
      </div>

      <div className="cpq-col">
        <h3 className="fig">Receipt</h3>
        {noReceipt ? (
          <>
            <p className="muted">This coin has no WINTER receipt. Coins launched on WINTER sign one at launch.</p>
            {isCreator && v && (
              <button className="btn-primary small" disabled={!!busy} onClick={finish}>
                {busy === "finish" ? "Approve in your wallet…" : "Sign the receipt now"}
              </button>
            )}
            {err && busy === null && !v?.exists && <p className="err">{err}</p>}
          </>
        ) : !b ? (
          <p className="muted">Reading the receipt…</p>
        ) : (
          <dl className="cpq-dl">
            <div>
              <dt>Signature</dt>
              <dd>
                <span className="pqchip mono">{PQ.receiptScheme}</span> <span className="pqchip mono ghost">{PQ.receiptStandard}</span>{" "}
                <b className={b.verified ? "ok" : "warn"}>{b.verified ? "✓ verified" : "checking"}</b>
              </dd>
            </div>
            <div>
              <dt>On Solana</dt>
              <dd>
                {b.memoSig ? (
                  <a className="mono" href={solscan(b.memoSig, "tx")} target="_blank" rel="noreferrer">
                    memo {short(b.memoSig, 5)} ↗
                  </a>
                ) : (
                  <span className="dim">waiting for the memo</span>
                )}
              </dd>
            </div>
            <div>
              <dt>Signed</dt>
              <dd className="mono">{new Date(b.receipt.signedAt).toISOString().replace("T", " ").slice(0, 16)} UTC</dd>
            </div>
            <div>
              <dt>Creator key</dt>
              <dd className="mono dim">{short(b.fingerprint, 6)}</dd>
            </div>
          </dl>
        )}
        <Link className="btn-ghost small" to={`/verify?ca=${coin.mint}`}>
          Verify in your browser →
        </Link>
      </div>

      <div className="cpq-col">
        <h3 className="fig">Vault</h3>
        {!v ? (
          <p className="muted">{vq.error ? "Couldn't read the vault right now." : "Reading the vault…"}</p>
        ) : !v.exists ? (
          <p className="muted">No vault for this coin.</p>
        ) : (
          <>
            <div className="cpq-bal">
              <b className="mono">{sol(v.availableSol, 4)}</b>
              <span className="dim">held quantum-safe</span>
            </div>
            <dl className="cpq-dl">
              <div>
                <dt>Scheme</dt>
                <dd>
                  <span className="pqchip mono">{PQ.vaultScheme}</span> <span className="pqchip mono ghost">{PQ.vaultHash}</span>
                </dd>
              </div>
              <div>
                <dt>Key</dt>
                <dd className="mono">
                  #{v.keyIndex} <span className="dim">one-time</span>
                </dd>
              </div>
              <div>
                <dt>Address</dt>
                <dd>
                  <a className="mono" href={solscan(v.vault)} target="_blank" rel="noreferrer">
                    {short(v.vault, 5)} ↗
                  </a>
                </dd>
              </div>
              <div>
                <dt>In LaunchLab</dt>
                <dd className="mono">
                  {sol(vq.data?.creatorFeesSol ?? 0, 4)} <span className="dim">creator fees to sweep</span>
                </dd>
              </div>
            </dl>
            {isCreator && (
              <div className="cpq-act">
                <button className="btn-primary small" disabled={!!busy || !((vq.data?.creatorFeesSol ?? 0) > 0)} onClick={sweep}>
                  {busy === "sweep" ? "Approve in your wallet…" : "Sweep fees into the vault"}
                </button>
                {pending ? (
                  <div className="cpq-pending">
                    <p className="hint small">
                      Key #{v.keyIndex} already signed a withdrawal of <b className="mono">{sol(Number(pending.lamports) / 1e9, 4)}</b> to{" "}
                      <span className="mono">{short(pending.recipient, 4)}</span>. A one-time key signs one message, so finish that one first.
                    </p>
                    <button className="btn-ghost small" disabled={!!busy} onClick={() => withdraw({ recipient: pending.recipient, lamports: pending.lamports })}>
                      {busy === "withdraw" ? "Signing…" : "Retry that withdrawal"}
                    </button>
                  </div>
                ) : (
                  <div className="cpq-wd">
                    <div className="input-wrap">
                      <input className="input mono" inputMode="decimal" placeholder="0.0" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} />
                      <span className="input-post">SOL</span>
                    </div>
                    <button className="btn-mini" onClick={() => setAmount(String(Math.floor(v.availableSol * 1e6) / 1e6))}>
                      Max
                    </button>
                    <input className="input mono" placeholder={`To ${short(publicKey!.toBase58(), 4)} (your wallet)`} value={to} onChange={(e) => setTo(e.target.value)} />
                    <button className="btn-ghost small" disabled={!!busy || !(Number(amount) > 0)} onClick={() => withdraw()}>
                      {busy === "withdraw" ? "Signing with key #" + v.keyIndex + "…" : "Withdraw"}
                    </button>
                    <p className="hint small">Signed in this tab with one-time key #{v.keyIndex}. The rest stays in the vault under key #{v.keyIndex + 1}.</p>
                  </div>
                )}
                {err && <p className="err">{err}</p>}
              </div>
            )}
            {!isCreator && <p className="hint small">Only the creator's one-time key can move SOL out. Anyone can add to it.</p>}
          </>
        )}
      </div>
    </section>
  );
}
