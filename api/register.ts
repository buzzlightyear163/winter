import { HttpError, body, handle, pk } from "./_lib/solana";
import { putFile } from "./_lib/store";
import { loadCoins } from "./_lib/coins";
import { BRAND } from "../shared/brand";

// Adds a launch to the list once it is on chain, on this platform and curve.
export default handle(async (req) => {
  const b = body(req);
  const mint = pk(b.mint, "mint").toBase58();
  let row = null;
  for (let i = 0; i < 4 && !row; i++) {
    [row] = await loadCoins([mint]);
    if (!row) await new Promise((r) => setTimeout(r, 1500));
  }
  if (!row) throw new HttpError(404, "The launch is not on chain yet. Try again in a few seconds.");
  if (!row.isOurs) throw new HttpError(400, `This coin was not launched on ${BRAND.name}.`);
  await putFile(`launches/${mint}.json`, JSON.stringify({ mint, at: Date.now() }), "application/json");
  return { ok: true, mint };
});
