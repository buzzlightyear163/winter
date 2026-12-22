# WINTER – X-kit

Namn: WINTER ($WINTER) – Every launch, quantum-safe.
Pfp: grafik/pfp.png (helblå kristall på vit bakgrund) · Banner: grafik/banner.png
Handle: @Launchwinter · Visningsnamn: WINTER · Domän: launchwinter.xyz

Kärnmening: $WINTER is a Raydium LaunchLab launchpad where every launch gets an ML-DSA-44 signed receipt and every coin's creator fees sit in a Winternitz vault.

## Bio – Manifest
```text
Every coin, signed for Q-day. A launchpad on Raydium LaunchLab: launch receipts signed with ML-DSA-44, creator fees in Winternitz vaults.
```

## Bio – Överblick
```text
Quantum-safe launchpad on Raydium LaunchLab.
· Launch receipts signed with ML-DSA-44
· Creator fees in Winternitz vaults
· A frost crystal for every coin
```

Webbplats: launchwinter.xyz · Plats: Solana · below zero

## Launch-inlägget (fäst direkt, bifoga banner.png eller en skärmdump av heron)
```text
Every Solana wallet is one Ed25519 key. A big enough quantum computer can work that key out from the address.

WINTER is a Raydium LaunchLab launchpad where every launch is signed with ML-DSA-44 and every coin's fees sit in a Winternitz vault.

Launch one: launchwinter.xyz

Signing the coin is half the job. WINTER also guards its money.

→ Signed receipt: CA, supply, creator and fee recipient, signed with ML-DSA-44 (FIPS 204) and written on Solana in the launch
→ Frost crystal: grown from the receipt's hash. Same receipt, same crystal
→ Winternitz vault: the coin's creator fees, held under a one-time hash key. Every withdrawal retires the key and moves the rest to a fresh one
→ Verify: check any coin from scratch in your browser

The keys come from one wallet signature, derived in your browser and never stored.

Every launch, quantum-safe.
```

## Svar 1 – CA
```text
CA: B344rcsttsoEP1gVLD8TcCYKw7b6vocJPBXDfbdbLHXM

The only $WINTER CA. Check it on launchwinter.xyz
```

## Efter launch 1 – första timmarna
```text
CA: B344rcsttsoEP1gVLD8TcCYKw7b6vocJPBXDfbdbLHXM

WINTER: launch a coin on Raydium LaunchLab with an ML-DSA-44 signed receipt, its own frost crystal and a Winternitz vault for the creator fees.

launchwinter.xyz
```

## Efter launch 2 – dag 1–2, valvet (bifoga ett klipp av Withdraw på en coin-sida)
```text
A Winternitz key can sign exactly once. Sign twice and it starts to leak.

So on WINTER, every withdrawal from a coin's vault names the next key. The program checks the signature, pays you and re-keys the vault in the same instruction.

How it works:
→ Each coin gets its own vault for its creator fees
→ Sweep moves your LaunchLab fees in, one approval
→ A withdrawal signs the amount, the recipient and the next key
→ Key #0 retires, the rest stays put under key #1

Built on solana-winternitz 0.3. About 36K compute units per withdrawal, one normal transaction.

Try it: launch a coin, sweep your fees, withdraw, and watch the key number go up.

launchwinter.xyz
```

## Efter launch 3 – dag 2–3, verify + milstolpe (bifoga skärmdump av /verify)
```text
[X] coins signed on WINTER.

Don't trust a Q-safe badge. Check it.

Every WINTER coin carries a receipt signed with ML-DSA-44, written on Solana in the launch itself. Its crystal grows from that receipt's hash, so a fake can't borrow it.

Paste any CA on launchwinter.xyz/verify and your browser runs every check itself: signature, hash, on-chain memo, vault and crystal.

Nothing to trust. Everything to check.

Next on WINTER: the Q-day board, every SOL held quantum-safe across the pad.
```
