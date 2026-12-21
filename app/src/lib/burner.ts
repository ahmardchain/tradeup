import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { BURNER_STORAGE_KEY } from "./constants";

export function loadOrCreateBurner(): Keypair {
  const existing = window.localStorage.getItem(BURNER_STORAGE_KEY);
  if (existing) {
    try {
      return Keypair.fromSecretKey(bs58.decode(existing));
    } catch {
      window.localStorage.removeItem(BURNER_STORAGE_KEY);
    }
  }
  const created = Keypair.generate();
  window.localStorage.setItem(BURNER_STORAGE_KEY, bs58.encode(created.secretKey));
  return created;
}

export function resetBurner(): Keypair {
  window.localStorage.removeItem(BURNER_STORAGE_KEY);
  return loadOrCreateBurner();
}
