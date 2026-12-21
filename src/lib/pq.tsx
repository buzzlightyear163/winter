// The creator's post-quantum keys in the browser. Derived from one wallet signature, kept in memory for this tab only.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { VersionedTransaction } from "@solana/web3.js";
import { getJSON, postJSON } from "./api";

export type PqKeys = {
  wallet: string;
  walletSig: Uint8Array; // never leaves this tab
  mldsa: { publicKey: Uint8Array; secretKey: Uint8Array };
  fingerprint: string; // SHA-256 of the ML-DSA-44 public key, hex
};

type Lib = typeof import("../../shared/pq");
let libP: Promise<Lib> | null = null;
export const pqLib = () => (libP ??= import("../../shared/pq"));

type Ctx = { keys: PqKeys | null; derive: () => Promise<PqKeys> };
const C = createContext<Ctx>({ keys: null, derive: async () => Promise.reject(new Error("No wallet")) });
export const usePqKeys = () => useContext(C);

const FP_KEY = (w: string) => `winter:fp:${w}`;
const store = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};

export function PqProvider({ children }: { children: ReactNode }) {
  const { publicKey, signMessage } = useWallet();
  const [keys, setKeys] = useState<PqKeys | null>(null);
  const pending = useRef<Promise<PqKeys> | null>(null);
  const wallet = publicKey?.toBase58() ?? null;

  // Keys belong to one wallet: drop them when the wallet changes or disconnects.
  useEffect(() => {
    if (keys && keys.wallet !== wallet) {
      keys.walletSig.fill(0);
      keys.mldsa.secretKey.fill(0);
      setKeys(null);
    }
  }, [wallet, keys]);

  const derive = useCallback(async () => {
    if (keys && keys.wallet === wallet) return keys;
    if (pending.current) return pending.current;
    if (!wallet || !signMessage) throw new Error("Connect a wallet that can sign messages (Phantom, Solflare, Backpack).");
    const run = (async () => {
      const lib = await pqLib();
      const msg = new TextEncoder().encode(lib.deriveMessage(wallet));
      const sig = await signMessage(msg);
      const mldsa = lib.mldsaKeys(sig);
      const fingerprint = lib.toHex((await import("@noble/hashes/sha2.js")).sha256(mldsa.publicKey));
      // The keys must come out the same every time, or a vault could never be opened again.
      const known =
        (await getJSON<{ fingerprint: string | null }>(`/api/pq?op=creator&wallet=${wallet}`).then((r) => r.fingerprint).catch(() => null)) || store.get(FP_KEY(wallet));
      if (known && known !== fingerprint)
        throw new Error("This wallet gave a different signature than at your earlier launch, so it would derive different keys. Use the same wallet app you launched with.");
      if (!known) {
        const again = await signMessage(msg);
        if (lib.toHex(again) !== lib.toHex(sig))
          throw new Error("Your wallet gives a different signature each time, so WINTER can't derive stable keys with it. Try Phantom or Solflare.");
        store.set(FP_KEY(wallet), fingerprint);
      }
      const k: PqKeys = { wallet, walletSig: sig, mldsa, fingerprint };
      setKeys(k);
      return k;
    })();
    pending.current = run;
    try {
      return await run;
    } finally {
      pending.current = null;
    }
  }, [keys, wallet, signMessage]);

  return <C.Provider value={{ keys: keys && keys.wallet === wallet ? keys : null, derive }}>{children}</C.Provider>;
}

const b64ToTx = (b64: string) => VersionedTransaction.deserialize(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
const txToB64 = (tx: VersionedTransaction) => {
  let bin = "";
  tx.serialize().forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
};

async function confirm(sig: string) {
  const started = Date.now();
  while (Date.now() - started < 75_000) {
    await new Promise((r) => setTimeout(r, 1500));
    const st = await getJSON<{ confirmed: boolean; failed: boolean; err: unknown }>(`/api/status?sig=${sig}`).catch(() => null);
    if (st?.failed) throw new Error(`Transaction failed on chain: ${JSON.stringify(st.err)}`);
    if (st?.confirmed) return sig;
  }
  throw new Error(`Not confirmed yet. Check the transaction on Solscan: ${sig}`);
}

// Several server-built transactions, one approval in the wallet, sent and confirmed in order.
export function useSendTxs() {
  const { signAllTransactions, signTransaction, publicKey } = useWallet();
  return useCallback(
    async (b64s: string[], onStage?: (s: "sign" | "send" | "confirm") => void) => {
      if (!publicKey) throw new Error("Connect a wallet first.");
      const txs = b64s.map(b64ToTx);
      onStage?.("sign");
      let signed: VersionedTransaction[];
      if (signAllTransactions) signed = await signAllTransactions(txs);
      else if (signTransaction) {
        signed = [];
        for (const t of txs) signed.push(await signTransaction(t));
      } else throw new Error("This wallet can't sign transactions here.");
      const sigs: string[] = [];
      for (const t of signed) {
        onStage?.("send");
        const { sig } = await postJSON<{ sig: string }>("/api/send", { tx: txToB64(t) });
        onStage?.("confirm");
        sigs.push(await confirm(sig));
      }
      return sigs;
    },
    [signAllTransactions, signTransaction, publicKey],
  );
}
