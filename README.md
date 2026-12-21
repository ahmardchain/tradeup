# Tradeup

Trade in 3–5 duplicate collectible cards for one rarer card you actually own on Solana. Up to 98% of opened cards on on-chain gacha platforms are sold back immediately, a figure Collector Crypt’s CEO gave Barron’s ([market report](https://crypticweb3.com/onchain-gacha-tokenized-collectibles-market-report/)). Tradeup replaces that instant dump with a provably fair on-chain trade-up.

MagicBlock tech used: **Ephemeral Rollups** delegation, commit, and undelegation; **ER-only live oracle pricing** from the MagicBlock SOL/USD feed; **MagicBlock VRF** for the card reveal inside a tier that the program has already locked.

## How to test in 90 seconds

1. `cd app && npm install && npm run dev`
2. Open `http://localhost:3000`. A burner wallet is created and funded. No login.
3. Click three Harbor Finch cards, read the odds, and click **Confirm trade-up**.
4. Open `/verify`, recompute the locked tier, and try the rejected-cheat buttons.

The starter binder is seeded on first load. Slotting happens on the MagicBlock Ephemeral Rollup. The finished binder and `TradeReceipt` commit back to Solana devnet.

## Verified devnet proof

Program ID: `GEbYRccRYLJfwkSwE84EjUTSDLMHQPXMBmYhexPo3aJ2`

- Deploy: [2WEM8wK1…Ak1DHk](https://explorer.solana.com/tx/2WEM8wK17LzQaDz5WPwbvbTcwMv5ycFUWrNQWGfdhai1EihyfXdybLvjmrp1UPS8JLY9fGL12tgxZZipfJAk1DHk?cluster=devnet)
- Initialize and seed binder: [5Aaxmv…sdtQA](https://explorer.solana.com/tx/5AaxmvsGeLRhadkfJ9fovi6JqvZAtabt2cQakA8QW4qr2cpNCrtTXJfPSMjdVTHfAZ22Gqxc7JhbbjSv3h4sdtQA?cluster=devnet)
- Delegate binder to MagicBlock ER: [MmeU6c…i6K](https://explorer.solana.com/tx/MmeU6cJgmcKCBgcACP3xrzWbjqkLbLVVMaWeBRZRRb58SiQPHPMpQjDEcYUGHqAzAEnLYpTksfFiiSXSvS3Wi6K?cluster=devnet)
- ER confirm, oracle snapshot, VRF request: `2R4pDAquL2gTq4ZBp6EYQ3WMAxv9ebgwdzExkJm29VxnUAV9w1fmWGY6ySy5phUHpuxz8RW4x1vHPyJHPsihfKTF`
- VRF callback, burn duplicates, mint Slate Heron #013: `QPA9MokdgGLYoHrmAGyJ9S5qyU9TzAiDcvyVnT3YJZjeqzGE8piT47SSc8QeAQTNZK83sGQJUsv5St4ComJCpPn`
- Commit and undelegate on L1: [3G4kH1…LJZvj](https://explorer.solana.com/tx/3G4kH1yf6DMk7rKQJe5WSy3gnKBhaFkcX8AEVnpD5F8gVMocGCQyZYddMERGZodHzn71bPaG8itbtSwqX1uLJZvj?cluster=devnet)
- Rejected duplicate slot on the ER, error 6001: `5NoiqjRAhdi2Rf2P66PLw1cb6sJwrSU3EhgGA2GRXejednxbEor2pZNCecjSP1bUwQWhcFrC7NG8QsmsxYbUQhH7`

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

Cards are devnet test collectibles on Solana devnet and MagicBlock Ephemeral Rollups. They are not physical graded cards. The local faucet can run out of devnet SOL, and public airdrops are rate-limited. Each browser session is a single player binder.

## What’s next

Mainnet compressed NFTs or Metaplex Core, partner gacha binders, and multi-card seasonal sets.

Devnet currently requires an sBPF v3 program binary. Build with Agave 4.3 `cargo-build-sbf --arch v3` before deploying. The live program ID above is already deployed.

## Program layout

- `programs/tradeup` — Anchor program
- `app` — Next.js trade-up screen and `/verify`
- `scripts/verify-devnet.ts` — real devnet + ER lifecycle
- `JUDGES.md` — 90-second checklist
