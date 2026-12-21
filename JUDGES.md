# Tradeup judge checklist

Play one trade-up in under 90 seconds. No login. No wallet popup.

## Start

1. Open the app. A burner wallet is created and funded on Solana devnet automatically.
2. Wait until **Your binder** shows 12 cards, including three Harbor Finch and three Copper Moth.
3. Confirm the header pill says Solana Devnet + MagicBlock ER, and the SOL/USD price is a live number from the Ephemeral Rollup oracle.

## Play

4. Click three Harbor Finch cards. They move into the trade-up tray.
5. Read the live value meter and the odds table before confirming. The tier is computed from the same formula as the program. VRF does not choose the tier.
6. Click **Confirm trade-up**.
7. Watch the steps: delegated on ER, oracle snapshot locked, VRF requested, VRF fulfilled, committed to Solana L1.
8. The revealed card is the one now owned in the binder. Open the Solana Explorer links for the base-layer steps.

## Verify

9. Open `/verify`.
10. Select the pre-verified receipt and click **Recompute tier**. The formula must lock Uncommon from oracle snapshot `5777439635`.
11. Click **Submit the same slot twice**. The program must reject it with `DuplicateSlot` / `6001`.
12. Click **Spoof the VRF callback**. The program must reject a signer that is not `DkwcmLBswbKbfAA9tUpbSDJLC3JuJyHF5o7Kv4yAAuhn`.

## What this is

Devnet test collectibles on Solana devnet and MagicBlock Ephemeral Rollups. Not physical graded cards.
