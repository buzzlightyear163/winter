// WINTER's own home sections (LAYOUT.sections "brand"): the receipt's anatomy, the vault's key rotation, and where each part lives.
import { Link } from "react-router-dom";
import { Crystal } from "../components/Crystal";
import { useShared } from "../lib/hooks";
import { sol } from "../lib/format";
import { PQ } from "../../shared/brand";
import type { Board } from "../lib/api";

function Head({ n, k, title, lead }: { n: string; k: string; title: React.ReactNode; lead: React.ReactNode }) {
  return (
    <div className="sec-head fig-head">
      <span className="fig">
        {n} <i>·</i> {k}
      </span>
      <h2 className="h2">{title}</h2>
      <p className="muted">{lead}</p>
    </div>
  );
}

const RECEIPT_LINES: [string, string, string][] = [
  ["v", "1", "format version"],
  ["kind", '"winter-launch"', ""],
  ["mint", '"7Kq…wNt"', "the CA"],
  ["name", '"Frost"', ""],
  ["symbol", '"FROST"', ""],
  ["supply", '"1000000000000000"', "raw units, 6 decimals"],
  ["creator", '"9fZ…3aV"', "the wallet that launched"],
  ["feeRecipient", '"4Hc…eQ2"', "the coin's Winternitz vault"],
  ["platform", '"WINTER platform"', "LaunchLab platform config"],
  ["vaultProgram", '"BUt…uN"', "WINTER's vault program"],
  ["signedAt", '"2026-12-21T10:42:07Z"', ""],
];

function Anatomy() {
  return (
    <section className="wrap brand-sec">
      <Head
        n="02"
        k="Anatomy"
        title={
          <>
            Every launch, <em>accounted for</em>.
          </>
        }
        lead="The receipt is plain JSON in a fixed key order. The creator signs it with ML-DSA-44 before the launch goes out, and its hash goes on Solana with the launch."
      />
      <div className="anat">
        <div className="anat-code">
          <div className="anat-bar mono">
            <span>receipt.json</span>
            <span className="dim">FIG. 02</span>
          </div>
          <pre className="mono">
            {"{\n"}
            {RECEIPT_LINES.map(([k, v, note]) => (
              <span key={k} className="anat-l">
                {"  "}
                <span className="jk">"{k}"</span>: <span className="jv">{v}</span>,{note && <span className="jc"> // {note}</span>}
                {"\n"}
              </span>
            ))}
            {"}"}
          </pre>
        </div>
        <div className="anat-side">
          <div className="anat-step">
            <span className="fig">Sign</span>
            <p>
              The creator's wallet signs one message. This tab turns that signature into an {PQ.receiptScheme} key and signs the receipt under the context{" "}
              <code className="mono">winter/receipt/v1</code>.
            </p>
            <div className="chips">
              <span className="pqchip mono">{PQ.receiptScheme}</span>
              <span className="pqchip mono ghost">{PQ.receiptStandard}</span>
              <span className="pqchip mono ghost">NIST category 2</span>
            </div>
          </div>
          <div className="anat-step">
            <span className="fig">Commit</span>
            <p>
              SHA-256 of the receipt, the public key and the signature goes on Solana as <code className="mono">winter1:&lt;hash&gt;</code>, in the transaction that opens
              the vault.
            </p>
          </div>
          <div className="anat-step">
            <span className="fig">Grow</span>
            <p>The same hash grows the crystal. Six arms, mirrored, every branch read from the bytes. Change one byte and a different crystal grows.</p>
          </div>
          <table className="sizes mono">
            <tbody>
              <tr>
                <td>{PQ.receiptScheme} public key</td>
                <td>1,312 B</td>
              </tr>
              <tr>
                <td>{PQ.receiptScheme} signature</td>
                <td>2,420 B</td>
              </tr>
              <tr>
                <td>Winternitz key</td>
                <td>41 B</td>
              </tr>
              <tr>
                <td>Winternitz signature</td>
                <td>849 B</td>
              </tr>
              <tr>
                <td>Memo on Solana</td>
                <td>72 B</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function VaultFlow() {
  const { data } = useShared<Board>("/api/coins", 15_000);
  const total = (data?.coins ?? []).reduce((s, c) => s + (c.pq?.vaultSol ?? 0), 0);
  const steps = [
    { k: "Open", t: "Key #0", d: "The launch opens the coin's vault with its first one-time key." },
    { k: "Sweep", t: "Fees in", d: "Creator fees move from LaunchLab into the vault in one approval. Anyone can add to it." },
    { k: "Withdraw", t: "Key #0 signs", d: "One signature names the amount, the recipient and the next key. Then key #0 is retired." },
    { k: "Rotate", t: "Key #1", d: "The rest stays put under key #1, at the same address, in the same instruction." },
  ];
  return (
    <section className="wrap brand-sec">
      <Head
        n="03"
        k="The vault"
        title={
          <>
            One key, <em>one use</em>. Every time.
          </>
        }
        lead="A Winternitz key is a set of hash chains. Signing reveals points on them, so a key must sign exactly one message. WINTER's vault program makes that the rule."
      />
      <div className="flow">
        {steps.map((s, i) => (
          <div className="flow-step" key={s.k}>
            <span className="fig">
              {String(i + 1).padStart(2, "0")} <i>·</i> {s.k}
            </span>
            <b>{s.t}</b>
            <p>{s.d}</p>
          </div>
        ))}
      </div>
      <div className="flow-foot">
        <div>
          <span className="fig">Program</span>
          <span className="mono">winter-vault · solana-winternitz 0.3.0</span>
          <span className="dim small">DKKW25 target-sum Winternitz over Keccak-256. Not 0.1, which has no checksum.</span>
        </div>
        <div>
          <span className="fig">Cost</span>
          <span className="mono">≈ 35,600 CU per withdrawal</span>
          <span className="dim small">One signature fits in a normal Solana transaction.</span>
        </div>
        <div>
          <span className="fig">Live</span>
          <span className="mono">{sol(total, 3)}</span>
          <span className="dim small">in WINTER vaults right now</span>
        </div>
      </div>
    </section>
  );
}

function WhereItLives() {
  const rows = [
    { where: "Solana mainnet", what: "The coin, its curve, its vault, the receipt's commitment", chips: ["SPL token", "memo", "winter-vault"] },
    { where: "Raydium LaunchLab", what: "The bonding curve, then a Raydium pool at graduation", chips: ["LaunchLab", "CPMM"] },
    { where: "Your browser", what: "Key derivation, ML-DSA-44 and Winternitz signing, every verification", chips: ["@noble/post-quantum", "Keccak-256"] },
    { where: "WINTER's register", what: "A copy of each signed receipt, for lookup. Never a key.", chips: ["public", "re-checkable"] },
  ];
  return (
    <section className="wrap brand-sec">
      <Head
        n="04"
        k="Where it lives"
        title={
          <>
            Nothing to <em>trust</em>, everything to check.
          </>
        }
        lead="Every part of a WINTER coin sits somewhere you can read it yourself."
      />
      <div className="lives">
        {rows.map((r, i) => (
          <div className="lives-r" key={r.where}>
            <span className="mono dim">{String.fromCharCode(65 + i)}</span>
            <b>{r.where}</b>
            <span className="muted">{r.what}</span>
            <span className="chips">
              {r.chips.map((c) => (
                <span key={c} className="pqchip mono ghost">
                  {c}
                </span>
              ))}
            </span>
          </div>
        ))}
        <div className="lives-cta">
          <Crystal seed="WINTER" size={64} />
          <span>Pick any coin and check it from scratch.</span>
          <Link to="/verify" className="btn-ghost small">
            Verify a coin →
          </Link>
        </div>
      </div>
    </section>
  );
}

export function BrandSections() {
  return (
    <>
      <Anatomy />
      <VaultFlow />
      <WhereItLives />
    </>
  );
}
