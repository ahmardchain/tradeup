import { PublicKey } from "@solana/web3.js";

export const PROGRAM_ID = new PublicKey("GEbYRccRYLJfwkSwE84EjUTSDLMHQPXMBmYhexPo3aJ2");
export const BASE_RPC = "https://api.devnet.solana.com";
export const ROUTER_RPC = "https://devnet-router.magicblock.app/";
export const ER_FALLBACK = "https://devnet-eu.magicblock.app/";
export const ER_VALIDATOR = new PublicKey("MEUGGrYPxKk17hCr7wpT6s8dtNokZj5U2L57vjYMS8e");
export const SOL_USD_FEED = new PublicKey("ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu");
export const EPHEMERAL_QUEUE = new PublicKey("5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc");
export const DELEGATION_PROGRAM_ID = new PublicKey("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh");
export const VRF_IDENTITY = new PublicKey("DkwcmLBswbKbfAA9tUpbSDJLC3JuJyHF5o7Kv4yAAuhn");

export const REF_PRICE_E8 = 5_000_000_000n;
export const BURNER_STORAGE_KEY = "tradeup.burner.v1";
export const RECEIPTS_STORAGE_KEY = "tradeup.receipts.v1";

export function explorerTx(signature: string) {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}

export function explorerAddress(address: string) {
  return `https://explorer.solana.com/address/${address}?cluster=devnet`;
}
