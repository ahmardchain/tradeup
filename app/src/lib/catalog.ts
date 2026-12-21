export type Rarity = 0 | 1 | 2 | 3 | 4;

export type CatalogCard = {
  id: number;
  name: string;
  rarity: Rarity;
  baseMicroUsd: number;
  emblem: "finch" | "moth" | "heron" | "fox" | "crane" | "lynx" | "kite" | "owl" | "orchid" | "stag" | "glass" | "koi";
};

export const RARITY_LABEL: Record<Rarity, string> = {
  0: "Common",
  1: "Uncommon",
  2: "Rare",
  3: "Epic",
  4: "Legendary",
};

export const RARITY_SYMBOL: Record<Rarity, string> = {
  0: "◆",
  1: "◆◆",
  2: "★",
  3: "★★",
  4: "♛",
};

export const RARITY_PALETTE: Record<
  Rarity,
  { frame: string; art: string; badge: string; badgeText: string; accent: string }
> = {
  0: { frame: "#475569", art: "#E2E8F0", badge: "#475569", badgeText: "#FFFFFF", accent: "#64748B" },
  1: { frame: "#0F9D58", art: "#D1FAE5", badge: "#0F9D58", badgeText: "#FFFFFF", accent: "#0F9D58" },
  2: { frame: "#1D4ED8", art: "#DBEAFE", badge: "#1D4ED8", badgeText: "#FFFFFF", accent: "#2563EB" },
  3: { frame: "#6D28D9", art: "#EDE9FE", badge: "#6D28D9", badgeText: "#FFFFFF", accent: "#7C3AED" },
  4: { frame: "#D4AF37", art: "#111315", badge: "#D4AF37", badgeText: "#111315", accent: "#F1D77A" },
};

export const RARITY_ACCENT: Record<Rarity, string> = {
  0: RARITY_PALETTE[0].frame,
  1: RARITY_PALETTE[1].frame,
  2: RARITY_PALETTE[2].frame,
  3: RARITY_PALETTE[3].frame,
  4: RARITY_PALETTE[4].frame,
};

export const CATALOG: CatalogCard[] = [
  { id: 1, name: "Harbor Finch", rarity: 0, baseMicroUsd: 1_100_000, emblem: "finch" },
  { id: 2, name: "Copper Moth", rarity: 0, baseMicroUsd: 1_150_000, emblem: "moth" },
  { id: 3, name: "Slate Heron", rarity: 1, baseMicroUsd: 2_400_000, emblem: "heron" },
  { id: 4, name: "Sage Fox", rarity: 1, baseMicroUsd: 2_550_000, emblem: "fox" },
  { id: 5, name: "Ink Crane", rarity: 1, baseMicroUsd: 2_700_000, emblem: "crane" },
  { id: 6, name: "Cobalt Lynx", rarity: 2, baseMicroUsd: 6_200_000, emblem: "lynx" },
  { id: 7, name: "Amber Kite", rarity: 2, baseMicroUsd: 6_800_000, emblem: "kite" },
  { id: 8, name: "Plum Owl", rarity: 3, baseMicroUsd: 14_000_000, emblem: "owl" },
  { id: 9, name: "Night Orchid", rarity: 3, baseMicroUsd: 15_500_000, emblem: "orchid" },
  { id: 10, name: "Gold Stag", rarity: 4, baseMicroUsd: 40_000_000, emblem: "stag" },
  { id: 11, name: "Glass Moth", rarity: 0, baseMicroUsd: 1_050_000, emblem: "glass" },
  { id: 12, name: "Paper Koi", rarity: 1, baseMicroUsd: 2_350_000, emblem: "koi" },
];

export const POOLS: Record<number, number[]> = {
  1: [3, 4, 5, 12],
  2: [6, 7],
  3: [8, 9],
  4: [10],
};

export function catalogById(id: number): CatalogCard | undefined {
  return CATALOG.find((card) => card.id === id);
}

export function formatSerial(serial: number) {
  return `#${String(serial).padStart(3, "0")}`;
}

export function formatUsd(microUsd: number) {
  return `$${(microUsd / 1_000_000).toFixed(2)}`;
}
