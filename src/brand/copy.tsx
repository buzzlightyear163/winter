// Every text on the site. The shape and the limits are in src/lib/copy-types.ts.
// No number by hand: the Live components keep the text true when the curve, the fees or the SOL price change.

import { Link } from "react-router-dom";
import type { Copy } from "../lib/copy-types";
import { CreatorFee, GradSol, OpenSol, TotalFee } from "../components/Live";
import { PQ } from "../../shared/brand";

const prog = PQ.vaultProgram;
const solscan = (a: string) => `https://solscan.io/account/${a}`;

export const COPY: Copy = {
  hero: {
    eyebrow: "Live on Raydium LaunchLab",
    title: [
      "Every launch,",
      <>
        <em>quantum-safe</em>.
      </>,
    ],
    lead: (
      <>
        Every coin's launch receipt is signed with <b>ML-DSA-44</b> and grows its own frost crystal. Its creator fees collect in a hash-based{" "}
        <b>Winternitz vault</b>. The coin and the money, ready for Q-day.
      </>
    ),
    primary: "Launch a coin",
    secondary: "Verify a coin",
    secondaryTo: "/verify",
    curveStrip: false,
    facts: [
      { k: "Receipt", v: "ML-DSA-44" },
      { k: "Vault", v: "Winternitz" },
      { k: "Creator fee", v: <CreatorFee /> },
    ],
  },
  token: { label: "WINTER's own coin" },
  strip: { label: "Signed and vaulted on WINTER", empty: "No coins yet. The first crystal is yours." },
  ledger: {
    title: (
      <>
        Others stamp the coin. <em>WINTER</em> also guards the money.
      </>
    ),
    left: "Today",
    right: "On WINTER",
    rows: [
      {
        bad: "A coin's identity is one Ed25519 signature.",
        good: "Every launch receipt is also signed with ML-DSA-44, the scheme Solana's developers target for mainnet in February 2027.",
        tag: "Signed post-quantum",
      },
      {
        bad: "Inscriptions guard the image, not the money.",
        good: "Creator fees sweep into the coin's Winternitz vault: hash-based keys that Shor's algorithm can't recover.",
        tag: "Fees in a PQ vault",
      },
      {
        bad: "Reusing a one-time key leaks it.",
        good: "Every withdrawal retires the vault key and moves the rest under a fresh one, in the same transaction.",
        tag: "One key, one use",
      },
      {
        bad: "Old Winternitz code skipped the checksum.",
        good: "WINTER runs its own copy of the vault on solana-winternitz 0.3, the target-sum fix. Never 0.1.",
        tag: "The fixed version",
      },
      {
        bad: "Proof you have to ask the platform for.",
        good: "Verify any coin in your browser. The ML-DSA-44 check and the crystal run locally, against the chain.",
        tag: "Check it yourself",
      },
      {
        bad: "Keys kept on someone's server.",
        good: "Keys are derived in your tab from one wallet signature. Nothing is stored and nothing is sent.",
        tag: "Zero custody",
      },
    ],
  },
  features: {
    title: (
      <>
        How a coin is born <em>post-quantum</em>.
      </>
    ),
    lead: "Four steps, one approval in your wallet for the launch. The rest runs in your browser.",
    items: [
      { title: "Launch on LaunchLab", text: "Name, ticker, image. One approval creates the coin, its Raydium curve, its vault and its receipt." },
      { title: "Sign the receipt", text: "CA, supply, creator, fee recipient and time, signed with ML-DSA-44 by a key derived in your tab." },
      { title: "Grow the crystal", text: "The receipt's hash grows a six-fold frost crystal. Same receipt, same crystal. Anyone can regrow it." },
      { title: "Sweep fees to the vault", text: "Creator fees move from LaunchLab into the coin's Winternitz vault in one approval. Its balance is live." },
    ],
  },
  end: {
    title: (
      <>
        Launch something <em>built for Q-day</em>.
      </>
    ),
    lead: "Name, ticker, image. The signed receipt, the crystal and the vault come with every coin.",
    button: "Launch a coin",
  },

  launch: {
    title: (
      <>
        Launch it <em>quantum-safe</em>.
      </>
    ),
    lead: (
      <>
        Name, ticker, image. Your coin trades on a standard Raydium LaunchLab curve from <OpenSol /> to <GradSol />. WINTER adds the signed receipt, the crystal
        and the vault.
      </>
    ),
    curveNote: "Your wallet signs one message first. It derives your ML-DSA-44 key and your vault keys in this tab. Nothing is stored or sent.",
    done: "Live, signed and vaulted.",
    tickerPlaceholder: "WINTER",
  },
  explore: {
    title: (
      <>
        Every coin, <em>signed</em>.
      </>
    ),
    lead: "Every coin launched on WINTER, with its crystal, its receipt check and the live balance of its Winternitz vault.",
  },
  rewards: {
    title: (
      <>
        The treasury, <em>in the open</em>.
      </>
    ),
    lead: "WINTER's platform fee goes to the treasury wallet. Every claim is a public transaction, listed below.",
    steps: [
      { title: "Every trade", text: <>A trade on a WINTER coin pays <TotalFee /> in total. LaunchLab keeps its share, the rest is split between the creator and WINTER.</> },
      { title: "Creator fees", text: "The creator's share sweeps into the coin's own Winternitz vault, never into the treasury." },
      { title: "Platform fees", text: "WINTER's share is claimed from LaunchLab to the treasury with a public transaction." },
    ],
  },
  coin: {
    ours: "Launched on WINTER",
    tokenNote: (
      <>
        <b>WINTER's own coin.</b> It trades on Raydium LaunchLab and carries a signed receipt and a vault like every coin here.
      </>
    ),
    proofNote: (
      <>
        <b>Proof launch.</b> The first coin launched on WINTER's platform, kept live to show the receipt, the crystal and the vault working. It is not the $WINTER coin.
      </>
    ),
    notOurs: "This coin is on LaunchLab but was not launched on WINTER, so it has no signed receipt, no crystal and no vault.",
  },
  docs: {
    title: (
      <>
        How <em>WINTER</em> works.
      </>
    ),
    lead: "The receipt, the crystal and the vault, with every byte and every check. All of it can be rebuilt from public data.",
    curve: {
      title: "A standard LaunchLab curve.",
      body: (
        <p>
          Every coin trades on Raydium LaunchLab's standard curve: it opens at <OpenSol /> and graduates at <GradSol /> into a Raydium pool. WINTER does not change
          the curve. It adds a post-quantum layer to the coin's identity and to its creator fees.
        </p>
      ),
    },
    extra: [
      {
        id: "keys",
        title: "Your keys, derived in the tab",
        body: (
          <>
            <p>
              When you launch, your wallet signs one fixed message, "WINTER key derivation v1" with your address. It is not a transaction. Ed25519 signatures are
              deterministic, so the same wallet always gives the same 64 bytes. This tab hashes them with HKDF-SHA256 into two kinds of keys: one {PQ.receiptScheme} key
              for receipts, and one Winternitz key per vault step.
            </p>
            <p>
              The signature never leaves the tab and nothing is stored. A quantum computer that recovers your wallet's signing scalar from its public key still can't
              recompute these bytes: the signature's nonce comes from the hidden half of your wallet seed (RFC 8032), and the signature itself is never published.
            </p>
            <p>
              On your first launch the tab asks for the same signature twice and compares them, so a wallet that signs differently each time can't lock you out of a
              vault. Later launches compare against the key fingerprint of your earlier receipts.
            </p>
          </>
        ),
      },
      {
        id: "receipt",
        title: "The signed launch receipt",
        body: (
          <>
            <p>
              Every launch has a receipt: the CA, name, ticker, supply, creator, fee recipient (the coin's vault), WINTER's platform, the vault program and the time, as
              JSON in a fixed key order. It is signed with {PQ.receiptScheme} ({PQ.receiptStandard}) under the context <code>winter/receipt/v1</code>, using{" "}
              <code>@noble/post-quantum</code>. The public key is 1,312 bytes and the signature 2,420.
            </p>
            <p>
              SHA-256 of the receipt, the public key and the signature is written on Solana as the memo <code>winter1:&lt;hash&gt;</code>, in the same approval as the
              launch. The full receipt is kept in WINTER's register for lookup. The memo is what makes it tamper-evident: change one byte and the hash no longer matches
              what Solana recorded.
            </p>
            <p>
              {PQ.receiptScheme} is the scheme Solana's core developers plan to bring to mainnet signatures first, targeted for February 2027. WINTER is independent of
              that work. It only uses the same NIST standard today.
            </p>
          </>
        ),
      },
      {
        id: "crystal",
        title: "The frost crystal",
        body: (
          <p>
            The receipt's hash grows the coin's crystal. Bytes set the size of the center plate, the arm width, how many side branches each arm has, where they sit,
            how long they are and their angles, the twigs and the tips. The arm is drawn once and repeated six times, mirrored. The same receipt always grows the same
            crystal, on every page and every device. Verify regrows it from the hash in your browser.
          </p>
        ),
      },
      {
        id: "vault",
        title: "The Winternitz vault",
        body: (
          <>
            <p>
              Every coin gets a vault: an account of WINTER's own vault program at the address derived from <code>["winter-vault", mint, creator]</code>. It holds the
              coin's swept creator fees under a one-time hash-based key: DKKW25 target-sum Winternitz over Keccak-256, from <code>solana-winternitz</code> 0.3.0. That is
              the fixed version. Version 0.1 had no checksum, so one signature could be reworked into another. WINTER never uses it.
            </p>
            <p>
              A withdrawal signs the program, the vault, the key number, the recipient, the amount and the next key. The program verifies the 849-byte signature on chain
              (about 35,600 compute units), pays the recipient and moves the vault to the next key in the same instruction. A key never signs twice, and the address never
              changes, so fees can't land in an old vault. Salts are derived from the key and the message, so a retry of the same withdrawal gives the same signature.
            </p>
            <p>
              The program is open source in WINTER's repository. It follows the design of the open-source Winternitz vault example and is built on the fixed crate.
              {prog && (
                <>
                  {" "}
                  Program id:{" "}
                  <a className="mono" href={solscan(prog)} target="_blank" rel="noreferrer">
                    {prog}
                  </a>
                  .
                </>
              )}
            </p>
          </>
        ),
      },
      {
        id: "fees",
        title: "Creator fees and sweeping",
        body: (
          <>
            <p>
              Every trade pays <CreatorFee /> to the coin's creator. LaunchLab collects it in the creator's fee account. On the coin page the creator presses Sweep: one
              transaction claims the fees from LaunchLab and deposits them in the coin's vault. From then on, only the vault's one-time key can move them.
            </p>
            <p>
              LaunchLab keeps one fee account per creator, so a sweep moves the fees of all that creator's LaunchLab coins into the vault they sweep from. Fees that are
              not swept yet are protected by the creator's wallet key, like on any LaunchLab coin. Anyone can send SOL to a vault.
            </p>
          </>
        ),
      },
      {
        id: "limits",
        title: "What is and isn't quantum-safe",
        body: (
          <ul>
            <li>Quantum-safe: the receipt's signature, its commitment on Solana and SOL inside a vault.</li>
            <li>Not yet: the coin's token accounts and the curve, which Solana still secures with Ed25519 until its own post-quantum upgrade.</li>
            <li>Not yet: fees waiting in LaunchLab before a sweep, and every wallet that pays a transaction fee.</li>
            <li>solana-winternitz 0.3 and WINTER's vault program have not had an external audit.</li>
          </ul>
        ),
      },
    ],
    faq: [
      {
        q: "Who is behind WINTER?",
        a: "WINTER is an independent launchpad. It is not affiliated with or endorsed by the Solana Foundation, Anza, Squads, Blueshift or Raydium. It uses Raydium LaunchLab for the curve, the open-source solana-winternitz crate for the vault and NIST's ML-DSA standard for receipts.",
      },
      {
        q: "Do I need a new wallet or seed phrase?",
        a: "No. Your wallet signs one message and the keys are derived from that signature in your browser. Sign the same message again and you get the same keys.",
      },
      {
        q: "What happens to fees that are not swept yet?",
        a: "They wait in LaunchLab under your wallet key, like on any LaunchLab coin. Sweeping moves them into the vault, where only the one-time key can move them.",
      },
      {
        q: "Why does the vault key change on every withdrawal?",
        a: "A Winternitz key may sign exactly one message. So every withdrawal names the next key, and the program moves the remaining balance under it.",
      },
      {
        q: "How do I check a coin myself?",
        a: (
          <>
            Open <Link to="/verify">Verify</Link> and paste the CA. Your browser fetches the receipt, checks the ML-DSA-44 signature, compares its hash with the
            commitment on Solana and regrows the crystal.
          </>
        ),
      },
    ],
  },
  og: {
    lead: (
      <>
        Receipts signed with ML-DSA-44. Fees in Winternitz vaults.
        <br />
        <b>The coin and the money, ready for Q-day.</b>
      </>
    ),
    chips: [
      <>
        <i>ML-DSA-44</i> FIPS 204
      </>,
      <>
        <i>Winternitz</i> vault
      </>,
    ],
  },
};
