# Tradeup

**Live app:** [https://tradeup-blitz.vercel.app](https://tradeup-blitz.vercel.app) · **Verify page:** [https://tradeup-blitz.vercel.app/verify](https://tradeup-blitz.vercel.app/verify) · **Program ID:** `GEbYRccRYLJfwkSwE84EjUTSDLMHQPXMBmYhexPo3aJ2`

Up to **98% of opened cards** on crypto gacha apps get sold back right away, a figure Collector Crypt’s CEO gave Barron’s ([market report](https://crypticweb3.com/onchain-gacha-tokenized-collectibles-market-report/)). Collectors rip a pack, pull low-tier duplicates, and immediately dump them. **Tradeup** replaces that instant buyback dump with a live, provably fair on-chain card trade-up machine on Solana: drop 3–5 duplicate cards in, watch live oracle-indexed values lock your upgrade tier, and mint one rarer card you actually own.

**MagicBlock tech used:**
- **MagicBlock Ephemeral Rollups (ER):** Zero-fee card slotting, delegation, commit, and undelegation back to Solana L1.
- **MagicBlock ER-only Live Oracle:** Real-time SOL/USD pricing from feed `ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu` inside the rollup so card values and tier thresholds move with the live market.
- **MagicBlock VRF:** Verifiable random selection of the output card inside the tier already locked by deterministic on-chain math.

## For judges (90-second no-wallet path)

No wallet extension, no login, and no faucet hunting required:

1. Open **[https://tradeup-blitz.vercel.app](https://tradeup-blitz.vercel.app)**. A browser burner wallet is created and auto-funded on Solana devnet via our funded server faucet, and your 12-card starter binder is seeded automatically.
2. Click **three Harbor Finch** cards to slot them into the Trade-Up Machine. Watch the live ER oracle meter climb and lock the **Uncommon** tier with transparent 25% odds per card.
3. Click **Confirm trade-up**. The binder runs on MagicBlock ER, snapshots the live oracle, triggers MagicBlock VRF, burns the duplicates, mints your new card, and commits back to Solana L1 in seconds.
4. Click **Verify this trade-up** (or open **[/verify](https://tradeup-blitz.vercel.app/verify)**), click **Recompute tier** to independently verify the deterministic formula, and test the **Try to break it** rejected-cheat buttons.

To run locally instead:

```bash
cd app && npm install && npm run dev
```

## Verified devnet proof

Program ID: `GEbYRccRYLJfwkSwE84EjUTSDLMHQPXMBmYhexPo3aJ2`

- Deploy: [2WEM8wK1…Ak1DHk](https://explorer.solana.com/tx/2WEM8wK17LzQaDz5WPwbvbTcwMv5ycFUWrNQWGfdhai1EihyfXdybLvjmrp1UPS8JLY9fGL12tgxZZipfJAk1DHk?cluster=devnet)
- Initialize and seed binder: [5Aaxmv…sdtQA](https://explorer.solana.com/tx/5AaxmvsGeLRhadkfJ9fovi6JqvZAtabt2cQakA8QW4qr2cpNCrtTXJfPSMjdVTHfAZ22Gqxc7JhbbjSv3h4sdtQA?cluster=devnet)
- Delegate binder to MagicBlock ER: [MmeU6c…i6K](https://explorer.solana.com/tx/MmeU6cJgmcKCBgcACP3xrzWbjqkLbLVVMaWeBRZRRb58SiQPHPMpQjDEcYUGHqAzAEnLYpTksfFiiSXSv3Wi6K?cluster=devnet)
- ER confirm, oracle snapshot, VRF request: `2R4pDAquL2gTq4ZBp6EYQ3WMAxv9ebgwdzExkJm29VxnUAV9w1fmWGY6ySy5phUHpuxz8RW4x1vHPyJHPsihfKTF`
- VRF callback, burn duplicates, mint Slate Heron #013: `QPA9MokdgGLYoHrmAGyJ9S5qyU9TzAiDcvyVnT3YJZjeqzGE8piT47SSc8QeAQTNZK83sGQJUsv5St4ComJCpPn`
- Commit and undelegate on L1: [3G4kH1…LJZvj](https://explorer.solana.com/tx/3G4kH1yf6DMk7rKQJe5WSy3gnKBhaFkcX8AEVnpD5F8gVMocGCQyZYddMERGZodHzn71bPaG8itbtSwqX1uLJZvj?cluster=devnet)
- Rejected duplicate slot on the ER, error 6001: `5NoiqjRAhdi2Rf2P66PLw1cb6sJwrSU3EhgGA2GRXejednxbEor2pZNCecjSP1bUwQWhcFrC7NG8QsmsxYbUQhH7`
- Live Vercel E2E trade-up commit (Ink Crane #013): [4JtpVv…xuiut](https://explorer.solana.com/tx/4JtpVviUaxcDoQCHXuEwFHBxBJwe75XXgdTvunbpduMmZM9vVCwjLESNdK4ccV3YY7xykN1F8Bb2kZHmpXwxuiut?cluster=devnet)

Full signatures: [PROOF.md](PROOF.md). Machine-readable copy: `proof/devnet-proof.json` and `app/src/lib/proof-data.ts`.

Replay the lifecycle with a funded deployer at `.keys/deployer.json` (not committed):

```bash
cd app && npx tsx ../scripts/verify-devnet.ts
```

## Deterministic math and security

`compute_tradeup_tier` locks the output tier from the sum of live oracle-indexed card values. VRF only picks which catalog card inside that locked tier is minted.

`cargo test -p tradeup` covers:

- 1,000 randomized tier quotes, exact reproducibility, boundary shift thresholds, and overflow rejection
- Rejected cheats: the same slot twice, fewer than 3 or more than 5 cards, a card the binder does not own, and an unauthorized VRF callback signer

The VRF callback instruction requires the MagicBlock scoped identity PDA `DkwcmLBswbKbfAA9tUpbSDJLC3JuJyHF5o7Kv4yAAuhn` as a signer.

Live pricing reads SOL/USD feed `ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu` on the Ephemeral Rollup. Card values scale from a $50.00 reference price. A market tick can push a borderline 3–5 card bundle across the tier-shift threshold.

## Honest limits

Cards are devnet test collectibles on Solana devnet and MagicBlock Ephemeral Rollups. They are not physical graded cards. The server faucet is funded on devnet and falls back to MagicBlock/devnet airdrops, which can still be rate-limited under heavy traffic. Each browser session is a single-player binder.

## What’s next

Mainnet compressed NFTs or Metaplex Core, partner gacha binders, and multi-card seasonal sets.

Devnet currently requires an sBPF v3 program binary. Build with Agave 4.3 `cargo-build-sbf --arch v3` before deploying. The live program ID above is already deployed.

## Program layout

- `programs/tradeup` — Anchor program
- `app` — Next.js trade-up screen and `/verify`
- `scripts/verify-devnet.ts` — real devnet + ER lifecycle
- `JUDGES.md` — 90-second checklist
