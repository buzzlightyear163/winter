# WINTER

Every launch, quantum-safe. A post-quantum launchpad on Raydium LaunchLab, built on the launchpad template (from MOAT).

- **Signed receipt.** Every launch's receipt (CA, supply, creator, fee recipient, platform, time) is signed with ML-DSA-44 (FIPS 204) in the browser, with a key derived from one wallet signature and never stored. Its SHA-256 goes on Solana as the memo `winter1:<hash>`.
- **Frost crystal.** The receipt's hash grows a six-fold crystal (`shared/crystal.ts`). Same receipt, same crystal.
- **Winternitz vault.** Each coin's creator fees sweep into its own vault (`programs/winter-vault`, solana-winternitz 0.3.0). Every withdrawal signs the amount, the recipient and the next one-time key; the program re-keys the vault in the same instruction.
- **Verify.** `/verify` re-checks a coin from scratch in the browser against any RPC.

## Layout

| Path | What |
| --- | --- |
| `shared/pq.ts` | key derivation, receipts, ML-DSA-44, the Winternitz signer (byte for byte solana-winternitz 0.3.0) |
| `shared/bytes.ts` | dependency-free helpers and sizes the API can load |
| `shared/vaultIx.ts` | vault program instructions and the memo |
| `shared/crystal.ts` | the crystal |
| `api/pq.ts`, `api/_lib/pq.ts` | receipts, vault reads, open, sweep, withdraw, lock |
| `api/_lib/pq-vendor.cjs` | `shared/pq.ts` bundled to CommonJS. Rebuild with `node scripts/build_pq_vendor.mjs` after changing it |
| `programs/winter-vault` | the on-chain vault (pinocchio). `tests/local.mts` runs against a local validator |
| `src/brand/*` | theme (frost), copy, mark, hero plate, home sections, coin-page panel, og card |
| `src/pages/Verify.tsx` | the in-browser verifier |

## Deploy

Vercel (framework Vite) with a Blob store. Environment: `RPC_URL` (Helius), `PLATFORM_ADMIN`, `TOKEN_CA`, and optionally `VAULT_PROGRAM` to point at another deployment of the vault program.

WINTER is independent. It is not affiliated with or endorsed by the Solana Foundation, Anza, Squads, Blueshift or Raydium.
