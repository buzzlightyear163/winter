// /verify: re-check a coin's post-quantum record from scratch in this browser, against an RPC the visitor picks.
import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Eyebrow } from "../components/Bits";
import { Crystal } from "../components/Crystal";
import { getJSON } from "../lib/api";
import { pqLib } from "../lib/pq";
import { short } from "../lib/format";
import { PQ } from "../../shared/brand";

type Bundle = {
  receipt: import("../../shared/pq").Receipt;
  publicKey: string;
  signature: string;
  hash: string;
  memoSig: string | null;
  verified: boolean;
};
type Check = { id: string; label: string; std?: string; state: "wait" | "run" | "ok" | "bad"; detail?: string };

const DEFAULT_RPC = "https://solana-rpc.publicnode.com"; // a public RPC that answers browsers (api.mainnet-beta refuses them)
const BASE: Check[] = [
  { id: "fetch", label: "Receipt found", state: "wait" },
  { id: "sig", label: "Creator's post-quantum signature", std: `${PQ.receiptScheme} · ${PQ.receiptStandard}`, state: "wait" },
  { id: "hash", label: "Receipt hash recomputed", std: "SHA-256", state: "wait" },
  { id: "memo", label: "Commitment written on Solana", std: "memo", state: "wait" },
  { id: "vault", label: "Fee recipient is the coin's vault", std: `${PQ.vaultScheme} · ${PQ.vaultHash}`, state: "wait" },
  { id: "crystal", label: "Crystal regrown from the hash", state: "wait" },
];

export default function Verify() {
  const [q, setQ] = useSearchParams();
  const [ca, setCa] = useState(q.get("ca") || "");
  const [rpc, setRpc] = useState(DEFAULT_RPC);
  const [checks, setChecks] = useState<Check[]>(BASE);
  const [hash, setHash] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [bundle, setBundle] = useState<Bundle | null>(null);

  const set = (id: string, p: Partial<Check>) => setChecks((cs) => cs.map((c) => (c.id === id ? { ...c, ...p } : c)));

  async function run(mint = ca.trim()) {
    if (!mint || running) return;
    setQ({ ca: mint });
    setRunning(true);
    setHash(null);
    setBundle(null);
    setChecks(BASE.map((c) => ({ ...c, state: "wait", detail: undefined })));
    const fail = (id: string, detail: string) => {
      set(id, { state: "bad", detail });
      throw new Error(detail);
    };
    try {
      set("fetch", { state: "run" });
      const b = await getJSON<Bundle>(`/api/pq?op=receipt&mint=${encodeURIComponent(mint)}`).catch((e) => fail("fetch", String(e?.message || e)));
      setBundle(b);
      set("fetch", { state: "ok", detail: `signed ${b.receipt.signedAt.slice(0, 16).replace("T", " ")} UTC by ${short(b.receipt.creator, 4)}` });

      const lib = await pqLib();
      set("sig", { state: "run" });
      const t0 = performance.now();
      const pk = lib.fromHex(b.publicKey);
      const sig = lib.fromHex(b.signature);
      const ok = lib.verifyReceipt(b.receipt, sig, pk);
      const ms = performance.now() - t0;
      if (!ok) fail("sig", "The signature does not verify against the receipt.");
      set("sig", { state: "ok", detail: `${pk.length}-byte key, ${sig.length}-byte signature, checked in ${ms.toFixed(1)} ms in this tab` });

      set("hash", { state: "run" });
      const h = lib.toHex(lib.receiptHash(b.receipt, pk, sig));
      if (h !== b.hash) fail("hash", "The stored hash does not match the receipt.");
      set("hash", { state: "ok", detail: short(h, 10) });

      const { Connection, PublicKey } = await import("@solana/web3.js");
      const { vaultPda, MEMO_PROGRAM } = await import("../../shared/vaultIx");
      const conn = new Connection(rpc.trim() || DEFAULT_RPC, "confirmed");

      set("memo", { state: "run" });
      if (!b.memoSig) fail("memo", "No memo transaction recorded yet.");
      const tx = await conn.getTransaction(b.memoSig!, { maxSupportedTransactionVersion: 0, commitment: "confirmed" }).catch((e) => fail("memo", `RPC error: ${String(e?.message || e).slice(0, 120)}`));
      if (!tx) fail("memo", "The memo transaction was not found on this RPC.");
      const keys = tx!.transaction.message.getAccountKeys({ accountKeysFromLookups: tx!.meta?.loadedAddresses });
      const want = lib.memoFor(lib.fromHex(h));
      const memoIdx = keys.staticAccountKeys.findIndex((k) => k.equals(MEMO_PROGRAM));
      const found = tx!.transaction.message.compiledInstructions.some((ix) => ix.programIdIndex === memoIdx && new TextDecoder().decode(ix.data) === want);
      if (!found) fail("memo", "That transaction does not carry this receipt's memo.");
      if (keys.staticAccountKeys[0].toBase58() !== b.receipt.creator) fail("memo", "The memo was not signed by the coin's creator.");
      if (tx!.meta?.err) fail("memo", "The memo transaction failed.");
      set("memo", { state: "ok", detail: `slot ${tx!.slot.toLocaleString()}, signed by the creator` });

      set("vault", { state: "run" });
      const program = new PublicKey(b.receipt.vaultProgram);
      const [vault] = vaultPda(program, new PublicKey(b.receipt.mint), new PublicKey(b.receipt.creator));
      if (vault.toBase58() !== b.receipt.feeRecipient) fail("vault", "The fee recipient is not the vault for this coin and creator.");
      const acc = await conn.getAccountInfo(vault).catch(() => null);
      const st = acc && acc.owner.equals(program) ? lib.parseVault(new Uint8Array(acc.data)) : null;
      if (!st) fail("vault", "The vault account is not on Solana.");
      if (new PublicKey(st!.mint).toBase58() !== b.receipt.mint || new PublicKey(st!.creator).toBase58() !== b.receipt.creator)
        fail("vault", "The vault on chain belongs to another coin.");
      set("vault", { state: "ok", detail: `${short(vault.toBase58(), 5)} holds ${((acc!.lamports - (await conn.getMinimumBalanceForRentExemption(lib.VAULT_LEN))) / 1e9).toFixed(4)} SOL on key #${st!.keyIndex}` });

      set("crystal", { state: "ok", detail: "same bytes, same crystal" });
      setHash(h);
    } catch {
      // the failed check carries the reason
    } finally {
      setRunning(false);
    }
  }

  useEffect(() => {
    if (q.get("ca")) run(q.get("ca")!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allOk = checks.every((c) => c.state === "ok");
  return (
    <main className="page">
      <div className="wrap verify">
        <div className="page-head">
          <Eyebrow>Verify</Eyebrow>
          <h1 className="h-page">
            Check it <em>from scratch</em>.
          </h1>
          <p className="lead">
            Paste a coin's CA. This tab fetches its receipt, checks the {PQ.receiptScheme} signature, recomputes the hash, finds the commitment on Solana and regrows the
            crystal. The chain reads go to the RPC below, not to WINTER.
          </p>
        </div>
        <form
          className="vf-form"
          onSubmit={(e) => {
            e.preventDefault();
            run();
          }}
        >
          <input className="input mono" placeholder="Coin CA" value={ca} onChange={(e) => setCa(e.target.value.trim())} />
          <button className="btn-primary" disabled={running || !ca}>
            {running ? "Checking…" : "Verify"}
          </button>
          <label className="vf-rpc">
            <span className="fig">RPC</span>
            <input className="input mono small" value={rpc} onChange={(e) => setRpc(e.target.value)} />
          </label>
        </form>

        <div className="vf-grid">
          <ol className="vf-checks">
            {checks.map((c, i) => (
              <li key={c.id} className={`vf-${c.state}`}>
                <span className="vf-i mono">{c.state === "ok" ? "✓" : c.state === "bad" ? "✕" : c.state === "run" ? "…" : String(i + 1).padStart(2, "0")}</span>
                <div>
                  <b>{c.label}</b> {c.std && <span className="pqchip mono ghost">{c.std}</span>}
                  {c.detail && <span className="vf-d mono">{c.detail}</span>}
                </div>
              </li>
            ))}
          </ol>
          <div className="vf-fig">
            <span className="fig">FIG. 01 · Regrown crystal</span>
            <div className="cpq-stage">{hash ? <Crystal seed={hash} size={220} grow title="Regrown crystal" /> : <span className="dim">Run a check to regrow the crystal.</span>}</div>
            {allOk && bundle && (
              <p className="vf-ok">
                <span className="qsafe">
                  <i /> Q-safe
                </span>{" "}
                <Link to={`/c/${bundle.receipt.mint}`}>${bundle.receipt.symbol} →</Link>
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
