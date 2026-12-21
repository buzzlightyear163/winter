// The shape of src/brand/copy.tsx: every text on the site. Engine file.
// Rules: English with normal capitalization, short sentences, no hype words, no emojis, status always live.
// No number by hand: use the components in src/components/Live.tsx so the text follows the curve, the fees and the SOL price.
// One word per headline in <em> (it gets the theme's gradient).

import type { ReactNode } from "react";

export type Copy = {
  hero: {
    eyebrow?: ReactNode; // small line above the headline (optional)
    title: [ReactNode, ReactNode]; // exactly two lines, at most 13 characters each (11 with the wide fonts)
    lead: ReactNode; // at most 220 characters
    primary: string; // main button to /launch, at most 18 characters
    secondary?: string; // second button to /docs, at most 18 characters
    secondaryTo?: string; // where the second button goes (default /docs)
    facts?: { k: ReactNode; v: ReactNode }[]; // up to 3 key facts in the row under the lead, in place of the curve numbers
    stat?: { value: ReactNode; label: ReactNode }; // a big number under the lead, e.g. <BundleTimes f={0.25} />
    curveStrip?: boolean; // show "opens at → graduates at" under the lead (default true)
    legend?: { tone: "brand" | "light" | "down" | "ok"; label: string }[]; // a small legend under the hero visual
  };
  token: { label: ReactNode }; // next to $TICKER in the pill for the project's own coin
  strip: { label: string; empty: string }; // the row of launched coins under the hero
  ledger?: {
    title: ReactNode;
    left: string; // column head for the problem
    right: string; // column head for the answer
    rows: { bad: string; good: ReactNode; tag: string }[]; // 4–7 rows. bad ≤45, good ≤120, tag ≤22 characters
  };
  features?: { title: ReactNode; lead?: ReactNode; items: { title: string; text: ReactNode }[] }; // 3, 4 or 6 cards. title ≤28, text ≤110
  bundle?: { title: ReactNode; lead: ReactNode }; // the bundle cost comparison (custom curves only)
  streaks?: { title: ReactNode; lead: ReactNode }; // the hold streak tiers (airdrops only)
  end: { title: ReactNode; lead: ReactNode; button: string };

  launch: {
    title: ReactNode; // ≤32 characters
    lead: ReactNode;
    curveNote?: ReactNode; // under the curve facts on /launch
    done: string; // shown when the launch confirms, e.g. "Your coin is live."
    tickerPlaceholder?: string;
  };
  explore: { title: ReactNode; lead: ReactNode }; // title ≤32 characters
  rewards: {
    title: ReactNode; // ≤32 characters
    lead: ReactNode;
    steps?: { title: string; text: ReactNode }[]; // three steps; defaults explain the treasury
  };
  coin: {
    ours: string; // pill on coins launched here, e.g. "Launched on MOAT"
    tokenNote: ReactNode; // banner on the project's own coin page
    proofNote: ReactNode; // banner on the proof launch's page
    notOurs: ReactNode; // banner on a LaunchLab coin that was not launched here
  };
  docs: {
    title: ReactNode; // ≤32 characters
    lead: ReactNode;
    curve?: { title?: string; body?: ReactNode }; // replaces the opening of the curve section
    faq: { q: string; a: ReactNode }[]; // 3–6 questions
    extra?: { id: string; title: string; body: ReactNode }[]; // sections for a twist the template doesn't have
  };
  og?: { lead?: ReactNode; chips?: ReactNode[] }; // the og card: a line under the headline and up to three chips
};
