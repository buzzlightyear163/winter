// Every text on the site. The shape and the limits are in src/lib/copy-types.ts.
// No number by hand: the Live components keep the text true when the curve, the fees or the SOL price change.

import { Link } from "react-router-dom";
import type { Copy } from "../lib/copy-types";
import { CreatorFee, GradSol, OpenSol, TotalFee } from "../components/Live";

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
        good: "Every launch receipt is also signed with ML-DSA-44, the scheme Solana's core developers target for mainnet in February 2027.",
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
    faq: [
      {
        q: "Is anything here backed by Solana or Raydium?",
        a: "No. WINTER is an independent launchpad. It uses Raydium LaunchLab for the curve, the open-source solana-winternitz crate for the vault and NIST's ML-DSA standard for receipts.",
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
