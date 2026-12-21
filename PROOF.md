# Tradeup devnet proof

Program ID: `GEbYRccRYLJfwkSwE84EjUTSDLMHQPXMBmYhexPo3aJ2`

Program data: `FLMHxFephyMtdKiYuKYxZJinVvDZ9MyXqYg2ZvAYZjoB`

Cluster: Solana devnet, with MagicBlock Ephemeral Rollup `https://devnet-eu.magicblock.app/` and validator `MEUGGrYPxKk17hCr7wpT6s8dtNokZj5U2L57vjYMS8e`.

These signatures were produced by a real lifecycle. Base-layer links use Solana Explorer with `cluster=devnet`. Ephemeral Rollup signatures are real MagicBlock ER transactions.

## Deploy

- [Deploy Tradeup](https://explorer.solana.com/tx/2WEM8wK17LzQaDz5WPwbvbTcwMv5ycFUWrNQWGfdhai1EihyfXdybLvjmrp1UPS8JLY9fGL12tgxZZipfJAk1DHk?cluster=devnet)
- Signature: `2WEM8wK17LzQaDz5WPwbvbTcwMv5ycFUWrNQWGfdhai1EihyfXdybLvjmrp1UPS8JLY9fGL12tgxZZipfJAk1DHk`

## Verified trade-up lifecycle

Player: `EcFAiGwARyDT333wzZjvfWpCzapb5yeo65v7pY1XftzQ`

Binder: `3qmr3tECmrDFaXRpUdNvwuiuXqanrUDxCLbT2hftDkyb`

1. Initialize and seed starter binder
   - [Explorer](https://explorer.solana.com/tx/5AaxmvsGeLRhadkfJ9fovi6JqvZAtabt2cQakA8QW4qr2cpNCrtTXJfPSMjdVTHfAZ22Gqxc7JhbbjSv3h4sdtQA?cluster=devnet)
   - `5AaxmvsGeLRhadkfJ9fovi6JqvZAtabt2cQakA8QW4qr2cpNCrtTXJfPSMjdVTHfAZ22Gqxc7JhbbjSv3h4sdtQA`
2. Prepare receipt PDA
   - [Explorer](https://explorer.solana.com/tx/5MSTTfLmMWuvrJYbTfyGUB2k8sNkj4qHWZPxHxDQ6J3ycqwGcvZkyrNrPKxf1PdPDEXCXQg2qwcZGJYhLG1qxfJ2?cluster=devnet)
   - `5MSTTfLmMWuvrJYbTfyGUB2k8sNkj4qHWZPxHxDQ6J3ycqwGcvZkyrNrPKxf1PdPDEXCXQg2qwcZGJYhLG1qxfJ2`
3. Delegate binder, session, and receipt to MagicBlock ER
   - Binder: [Explorer](https://explorer.solana.com/tx/MmeU6cJgmcKCBgcACP3xrzWbjqkLbLVVMaWeBRZRRb58SiQPHPMpQjDEcYUGHqAzAEnLYpTksfFiiSXSvS3Wi6K?cluster=devnet) `MmeU6cJgmcKCBgcACP3xrzWbjqkLbLVVMaWeBRZRRb58SiQPHPMpQjDEcYUGHqAzAEnLYpTksfFiiSXSvS3Wi6K`
   - Session: [Explorer](https://explorer.solana.com/tx/2c8qZPHUwxDzwq9shkBuFyT9hb23HTrdByTSVGbFNaMRmCPynbzLpNwiza7q1AL2yJ7vHLEtNHgDM97VXo2Fun3T?cluster=devnet) `2c8qZPHUwxDzwq9shkBuFyT9hb23HTrdByTSVGbFNaMRmCPynbzLpNwiza7q1AL2yJ7vHLEtNHgDM97VXo2Fun3T`
   - Receipt: [Explorer](https://explorer.solana.com/tx/3whyoYzu7dGRWJegNxkxLNbhJz4AVd5jK7ndSgXXnniBa7w19dmn1h4uB1dWsei9227diaE4ZGCHSQ2KBzF5Tsjf?cluster=devnet) `3whyoYzu7dGRWJegNxkxLNbhJz4AVd5jK7ndSgXXnniBa7w19dmn1h4uB1dWsei9227diaE4ZGCHSQ2KBzF5Tsjf`
4. Rejected cheat on the ER: duplicate slot
   - Signature: `5NoiqjRAhdi2Rf2P66PLw1cb6sJwrSU3EhgGA2GRXejednxbEor2pZNCecjSP1bUwQWhcFrC7NG8QsmsxYbUQhH7`
   - Result: `DuplicateSlot` error `6001`, "The same binder slot cannot be submitted twice"
5. Slot three Harbor Finch cards on the ER
   - `pG8dFDvanT9LY2WEZ8ZqBLmgFZx2F6b9vEd1V38KTe3k3EBhCJTxxfYy3p1cr21bsC1mrkh3jbV4zsQGE9EZump`
   - `DQ9izStwkogBvvNdhQrw6jtLsMGHxmQRELXV9VN7CCYepzWWNrqWa6iS2r89Be1NGhXB25hVYLjZEVWquCpaWE3`
   - `3R4f8HvqAyKENu7YvdeBVAXNb523YgpJygA4RdBfAf5gEoxYwikNWzuxqni8VcpwxdWNLYV7QJKdhAoSf96KFvEy`
6. Confirm trade-up on the ER: live SOL/USD snapshot and MagicBlock VRF request
   - `2R4pDAquL2gTq4ZBp6EYQ3WMAxv9ebgwdzExkJm29VxnUAV9w1fmWGY6ySy5phUHpuxz8RW4x1vHPyJHPsihfKTF`
   - Oracle snapshot: `5777439635` (SOL/USD with exponent -8)
   - Locked tier: Uncommon (`1`)
7. VRF callback fulfillment
   - `QPA9MokdgGLYoHrmAGyJ9S5qyU9TzAiDcvyVnT3YJZjeqzGE8piT47SSc8QeAQTNZK83sGQJUsv5St4ComJCpPn`
   - Burned input serials `1, 2, 3` and minted Slate Heron serial `13`
8. Commit and undelegate
   - ER signature: `3d3zyyWFgyqntxUJgjLkZ5sxCAUmffBqBAtyxukqBAq7nbWD4ASwxdr8nht32v6p55QExm7rbTDagsX4NHHXztxW`
   - L1 commit: [Explorer](https://explorer.solana.com/tx/3G4kH1yf6DMk7rKQJe5WSy3gnKBhaFkcX8AEVnpD5F8gVMocGCQyZYddMERGZodHzn71bPaG8itbtSwqX1uLJZvj?cluster=devnet)
   - `3G4kH1yf6DMk7rKQJe5WSy3gnKBhaFkcX8AEVnpD5F8gVMocGCQyZYddMERGZodHzn71bPaG8itbtSwqX1uLJZvj`

After undelegation the binder owner on L1 was the Tradeup program, and the receipt was readable on Solana devnet.

## Unauthorized VRF callback

A `callback_tradeup` call signed by a random key was rejected in simulation with Anchor `ConstraintAddress` `2012`. The required signer is the scoped VRF identity PDA `DkwcmLBswbKbfAA9tUpbSDJLC3JuJyHF5o7Kv4yAAuhn`.

## Live oracle

SOL/USD feed `ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu`, owned by MagicBlock price oracle `PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd`. The feed updates inside the Ephemeral Rollup. The base-layer copy is delegated and is not the price Tradeup reads.

Raw proof JSON: `proof/devnet-proof.json`.
