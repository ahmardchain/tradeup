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
  4: "Mythic",
};

export const RARITY_ACCENT: Record<Rarity, string> = {
  0: "#5C6B73",
  1: "#3F6F5B",
  2: "#2C4A7C",
  3: "#6B3A5D",
  4: "#8A7040",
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
