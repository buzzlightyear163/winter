import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { getJSON, postJSON } from "../lib/api";
import { useSendTx, useSite } from "../lib/site";
import { ConnectButton } from "../components/Chrome";
import { Panel } from "../components/Bits";
import { short, sol } from "../lib/format";
import { BRAND } from "../../shared/brand";
import { ENFORCE } from "../../shared/curve";

type Status = {
  wallet: string;
  isExpectedWallet: boolean;
  expectedWallet: string | null;
  balanceSol: number | null;
  minSol: number;
  platformId: string;
  platformExists: boolean;
  ruleExists: boolean;
  enforced: boolean;
  done: boolean;
  unclaimedFeesSol: number;
};

function Check({ ok, wait, children }: { ok: boolean; wait?: boolean; children: React.ReactNode }) {
  return (
    <li className={`chk ${ok ? "ok" : wait ? "wait" : ""}`}>
      <span className="chk-i">{ok ? "✓" : ""}</span>
      <span>{children}</span>
    </li>
  );
}

// Admin page (Swedish, for the owner): one approval sets up the LaunchLab platform and, with CURVE.enforce, turns the curve rule on.
export default function Setup() {
  const { publicKey } = useWallet();
  const { config } = useSite();
  const sendTx = useSendTx();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<null | "all" | "claim">(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const expected = config?.platformAdmin ?? null;

  const refresh = useCallback(async () => {
    if (!publicKey) return setStatus(null);
    try {
      setStatus(await getJSON<Status>(`/api/setup?owner=${publicKey.toBase58()}`));
    } catch (e: any) {
      setMsg({ tone: "err", text: String(e?.message || e) });
    }
  }, [publicKey]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 10_000);
    return () => clearInterval(t);
  }, [refresh]);

  async function run(step: "all" | "claim") {
    if (!publicKey) return;
    setBusy(step);
    setMsg(null);
    try {
      const b = await postJSON<{ tx: string }>("/api/setup", {
        owner: publicKey.toBase58(),
        step,
        web: window.location.origin,
        img: `${window.location.origin}/mark-512.png`,
      });
      await sendTx(b.tx);
      setMsg({
        tone: "ok",
        text: step === "all" ? `Klart! ${BRAND.name}-plattformen är skapad${ENFORCE ? " och regeln är på" : ""}.` : "Avgifterna är flyttade till din plånbok.",
      });
      await refresh();
    } catch (e: any) {
      const t = String(e?.message || e);
      setMsg({ tone: "err", text: /user rejected|rejected the request|user cancel|declined/i.test(t) ? "Phantom stoppade godkännandet. Tryck på knappen igen när du är redo." : t });
    } finally {
      setBusy(null);
    }
  }

  const right = !!status && (!expected || status.wallet === expected);
  const enoughSol = !!status && (status.done || (status.balanceSol ?? 0) >= status.minSol);

  return (
    <main className="page">
      <div className="wrap setup">
        <h1 className="h-page">
          Sätt upp <em>{BRAND.name}</em>
        </h1>
        <p className="lead">
          Ett godkännande i Phantom skapar din LaunchLab-plattform{ENFORCE ? ` och slår på ${BRAND.name}-regeln för kurvan` : ""}. Avgifterna från varje trade går sedan
          till din treasury-plånbok.
        </p>

        <Panel title="Din treasury-plånbok">
          {expected ? (
            <p className="hint">
              Sajten väntar på plånboken <b className="mono">{short(expected, 6)}</b>. Koppla den i Phantom.
            </p>
          ) : (
            <p className="hint">Koppla plånboken som ska vara treasury.</p>
          )}

          {!publicKey ? (
            <div className="setup-connect">
              <ConnectButton className="big" />
            </div>
          ) : (
            <ul className="checks">
              <Check ok={right}>
                {right ? (
                  <>
                    Rätt plånbok kopplad: <span className="mono">{short(publicKey.toBase58(), 6)}</span>
                  </>
                ) : status ? (
                  <>
                    Fel plånbok kopplad (<span className="mono">{short(publicKey.toBase58(), 4)}</span>). Öppna Phantom, byt konto till{" "}
                    <span className="mono">{short(expected || "", 4)}</span> och ladda om sidan.
                  </>
                ) : (
                  "Läser plånboken…"
                )}
              </Check>
              <Check ok={enoughSol} wait={!status}>
                {status ? (
                  enoughSol ? (
                    <>SOL i plånboken: {status.done ? "klart" : sol(status.balanceSol ?? 0, 3)}</>
                  ) : (
                    <>
                      Plånboken har {sol(status.balanceSol ?? 0, 3)}. Skicka minst {sol(status.minSol, 2)} dit (0,1 SOL ger marginal). Sidan uppdateras själv.
                    </>
                  )
                ) : (
                  "Läser saldo…"
                )}
              </Check>
              <Check ok={!!status?.platformExists}>Plattformen skapad</Check>
              {ENFORCE && <Check ok={!!status?.ruleExists && !!status?.enforced}>{BRAND.name}-regeln är på</Check>}
            </ul>
          )}

          {status && !status.done && (
            <button className="btn-primary wide" disabled={!right || !enoughSol || !!busy} onClick={() => run("all")}>
              {busy === "all" ? "Godkänn i Phantom…" : `Sätt upp ${BRAND.name}`}
            </button>
          )}
          {status?.done && (
            <div className="setup-done">
              Klart. {BRAND.name}-plattformen är live{ENFORCE ? " och regeln är på" : ""}. Du kan launcha nu.
            </div>
          )}
          {msg && <p className={msg.tone === "ok" ? "setup-ok" : "err"}>{msg.text}</p>}
        </Panel>

        <VaultProgramPanel />

        {status?.platformExists && right && (
          <Panel title="Avgifter">
            <p className="hint">
              Väntar i LaunchLab: <b className="mono">{sol(status.unclaimedFeesSol, 3)}</b>. Tryck för att flytta dem till din plånbok.
            </p>
            <button className="btn-ghost" disabled={!!busy || !(status.unclaimedFeesSol > 0)} onClick={() => run("claim")}>
              {busy === "claim" ? "Godkänn i Phantom…" : "Hämta avgifter"}
            </button>
          </Panel>
        )}
      </div>
    </main>
  );
}

type ProgramStatus = { program: string | null; deployed: boolean; locked: boolean; authority: string | null };

// WINTER's vault program: is it live, who can upgrade it, and the button that locks it for good.
function VaultProgramPanel() {
  const { publicKey } = useWallet();
  const sendTx = useSendTx();
  const [st, setSt] = useState<ProgramStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const load = useCallback(() => getJSON<ProgramStatus>("/api/pq?op=program").then(setSt).catch(() => {}), []);
  useEffect(() => {
    load();
  }, [load]);
  const isAuth = !!publicKey && st?.authority === publicKey.toBase58();
  async function lock() {
    if (!publicKey) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await postJSON<{ tx: string }>("/api/pq", { op: "lock", owner: publicKey.toBase58() });
      await sendTx(r.tx);
      setMsg("Låst. Valvprogrammet kan aldrig ändras igen.");
      load();
    } catch (e: any) {
      setMsg(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title="Valvprogrammet (Winternitz)">
      {!st ? (
        <p className="hint">Läser programmet…</p>
      ) : (
        <ul className="checks">
          <Check ok={st.deployed}>
            Programmet är live på mainnet{st.program && <span className="mono dim"> · {short(st.program, 5)}</span>}
          </Check>
          <Check ok={st.locked}>
            {st.locked ? "Låst för alltid, ingen kan ändra det" : <>Går att uppgradera{st.authority && <span className="mono dim"> · nyckel {short(st.authority, 4)}</span>}</>}
          </Check>
        </ul>
      )}
      {st?.deployed && !st.locked && (
        <>
          <p className="hint">
            Lås programmet när första riktiga coinen har gått igenom hela flödet (launch, sweep och uttag). Då kan ingen byta ut koden, inte ens med din nyckel. Det går
            inte att ångra.
          </p>
          {isAuth ? (
            <>
              <label className="setup-sure">
                <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} /> Jag förstår att det inte går att ångra
              </label>
              <button className="btn-ghost" disabled={busy || !sure} onClick={lock}>
                {busy ? "Godkänn i Phantom…" : "Lås valvprogrammet för alltid"}
              </button>
            </>
          ) : (
            <p className="hint small">Koppla plånboken som äger programmet för att låsa det.</p>
          )}
        </>
      )}
      {msg && <p className="hint">{msg}</p>}
    </Panel>
  );
}
