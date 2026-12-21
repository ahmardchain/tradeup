import { catalogById, POOLS } from "./catalog";
import { REF_PRICE_E8 } from "./constants";

export type TierQuote = {
  inputRarity: number;
  outputTier: number;
  sumMicroUsd: number;
  upgradeThreshold: number;
  shiftThreshold: number;
  shifted: boolean;
};

export const THRESHOLDS: Record<number, { next: number; upgrade: number; shift: number }> = {
  0: { next: 1, upgrade: 3_000_000, shift: 5_200_000 },
  1: { next: 2, upgrade: 6_400_000, shift: 11_000_000 },
  2: { next: 3, upgrade: 16_000_000, shift: 28_000_000 },
  3: { next: 4, upgrade: 36_000_000, shift: 36_000_000 },
};

export function liveValueMicroUsd(baseMicroUsd: number, priceE8: bigint): number {
  if (priceE8 <= 0n) throw new Error("Invalid price");
  const value = (BigInt(baseMicroUsd) * priceE8) / REF_PRICE_E8;
  return Number(value);
}

export function computeTradeupTier(inputRarity: number, liveValues: number[]): TierQuote {
  const count = liveValues.length;
  if (count < 3 || count > 5) throw new Error("Trade-up requires 3 to 5 cards");
  const row = THRESHOLDS[inputRarity];
  if (!row) throw new Error("This rarity cannot be traded up");
  const sum = liveValues.reduce((acc, value) => acc + value, 0);
  if (sum < row.upgrade) throw new Error("Bundle value is below the upgrade threshold");
  const shifted = row.next < 4 && sum >= row.shift;
  const outputTier = Math.min(4, row.next + (shifted ? 1 : 0));
  return {
    inputRarity,
    outputTier,
    sumMicroUsd: sum,
    upgradeThreshold: row.upgrade,
    shiftThreshold: row.shift,
    shifted,
  };
}

export function oddsTable(outputTier: number) {
  const pool = POOLS[outputTier] ?? [];
  if (pool.length === 0) return [];
  const bps = Math.floor(10_000 / pool.length);
  return pool.map((id) => {
    const card = catalogById(id);
    return {
      id,
      name: card?.name ?? `Card ${id}`,
      bps,
      percent: bps / 100,
    };
  });
}

export function quoteBundle(catalogId: number, count: number, priceE8: bigint): TierQuote | null {
  const card = catalogById(catalogId);
  if (!card || count < 3) return null;
  try {
    const unit = liveValueMicroUsd(card.baseMicroUsd, priceE8);
    return computeTradeupTier(card.rarity, Array.from({ length: count }, () => unit));
  } catch {
    return null;
  }
}
