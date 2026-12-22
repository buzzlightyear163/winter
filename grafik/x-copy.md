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
CA: 9gddSaLV4v5kmLqUynVncBAuWQKXarbiUhs7USX1sdP2

The only $WINTER CA. Check it on launchwinter.xyz
```

## Efter launch 1 – första timmarna
```text
CA: 9gddSaLV4v5kmLqUynVncBAuWQKXarbiUhs7USX1sdP2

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


## Pre-launch (ingen länk, ingen domän, ingen CA – fyll i [tid], t.ex. "Today, 20:00 CET")

### Pre 1 – 2–3 timmar före launch · bild: grafik/pre-1-reveal.png
```text
Your wallet is one Ed25519 key, and your address is the public half of it. That's exactly where a big enough quantum computer starts.

We built a launchpad that doesn't wait for that day.

WINTER. Every launch, quantum-safe.

[tid].
```

### Pre 2 – ca 1 timme före · bild: grafik/pre-2-crystal.png
```text
Every coin launched on WINTER gets a receipt: CA, supply, creator and fee recipient, signed with ML-DSA-44 and written on Solana in the launch.

The receipt's hash grows a frost crystal. Same receipt, same crystal. Change one byte and a different one grows.

No badge to trust. A signature to check.
```

### Pre 3 – 15–30 min före · bild: grafik/pre-3-vault.png
```text
Signing the coin is half the job.

On WINTER, every coin's creator fees sit in their own Winternitz vault, locked by a one-time hash key. Every withdrawal retires the key and moves the rest to a fresh one.

Identity and money, both quantum-safe.

[tid].
```
