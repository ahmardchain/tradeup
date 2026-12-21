import { RECEIPTS_STORAGE_KEY } from "./constants";

export type SessionReceipt = {
  player: string;
  inputCatalogId: number;
  inputSerials: number[];
  inputCount: number;
  oraclePriceSnapshot: string;
  computedTier: number;
  outputCardId: number;
  outputCatalogId: number;
  timestamp: string;
  steps: { label: string; signature: string; explorer?: string }[];
};

export function loadSessionReceipts(): SessionReceipt[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECEIPTS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SessionReceipt[]) : [];
  } catch {
    return [];
  }
}

export function saveSessionReceipt(receipt: SessionReceipt) {
  const current = loadSessionReceipts();
  current.unshift(receipt);
  window.localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(current.slice(0, 20)));
}
