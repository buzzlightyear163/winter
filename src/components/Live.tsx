// Numbers for the copy. Use these instead of writing a number by hand, so the text follows the curve, the fees and the SOL price.
//   <OpenSol /> 200 SOL · <OpenSol usd /> $48K · <GradSol /> · <Run /> 2× · <StdRun /> 14.7× · <StdOpen /> 28 SOL · <Raise /> 165.7 SOL
//   <BundleTimes f={0.25} /> 6.3× · <Fee /> 1% · <CreatorFee /> 0% · <TotalFee /> 1.25% · <MaxMult /> 3× · <MaxDev /> 21.3 SOL
//   <Ticker /> $MOAT · <Name /> MOAT · <ProtocolFee /> 0.25%

import { BRAND, ECON } from "../../shared/brand";
import { FEE_RATE, LL, MAX_DEV_BUY_SOL, MAX_MULT, OUR_CURVE, STANDARD_CURVE, bundleCompare } from "../../shared/curve";
import { useSite } from "../lib/site";
import { sol, usd as fmtUsd } from "../lib/format";

export function pctText(v: number) {
  return `${Number((v * 100).toFixed(2))}%`;
}
export function times(v: number) {
  if (!isFinite(v)) return "∞×";
  const r = Math.round(v * 10) / 10;
  return `${Number.isInteger(r) ? r : r.toFixed(1)}×`;
}

function Money({ s, usd, digits = 0 }: { s: number; usd?: boolean; digits?: number }) {
  const { solUsd } = useSite();
  return <>{usd && solUsd > 0 ? fmtUsd(s * solUsd) : sol(s, digits)}</>;
}

export const OpenSol = ({ usd }: { usd?: boolean }) => <Money s={OUR_CURVE.openMcSol} usd={usd} />;
export const GradSol = ({ usd }: { usd?: boolean }) => <Money s={OUR_CURVE.gradMcSol} usd={usd} />;
export const StdOpen = ({ usd }: { usd?: boolean }) => <Money s={STANDARD_CURVE.openMcSol} usd={usd} />;
export const Raise = ({ usd }: { usd?: boolean }) => <Money s={OUR_CURVE.raiseSol} usd={usd} digits={1} />;
export const MaxDev = () => <>{sol(MAX_DEV_BUY_SOL, 1)}</>;
export const Run = () => <>{times(OUR_CURVE.run)}</>;
export const StdRun = () => <>{times(STANDARD_CURVE.run)}</>;
export const BundleTimes = ({ f }: { f: number }) => <>{times(bundleCompare(f).times)}</>;
export const Fee = () => <>{pctText(ECON.platformFee)}</>;
export const CreatorFee = () => <>{pctText(ECON.creatorFee)}</>;
export const ProtocolFee = () => <>{pctText(LL.protocolFee)}</>;
export const TotalFee = () => <>{pctText(FEE_RATE)}</>;
export const MaxMult = () => <>{times(MAX_MULT)}</>;
export const Ticker = () => <>${BRAND.ticker}</>;
export const Name = () => <>{BRAND.name}</>;
