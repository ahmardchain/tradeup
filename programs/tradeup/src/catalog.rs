/// On-chain catalog. Names live in the client; the program stores ids, rarity, and base value.
/// Base values are micro-USD at the $50.00 SOL reference price.

pub const RARITY_COMMON: u8 = 0;
pub const RARITY_UNCOMMON: u8 = 1;
pub const RARITY_RARE: u8 = 2;
pub const RARITY_EPIC: u8 = 3;
pub const RARITY_MYTHIC: u8 = 4;

pub const CATALOG_LEN: u8 = 12;

#[derive(Clone, Copy)]
pub struct CatalogEntry {
    pub id: u8,
    pub rarity: u8,
    /// Base value in micro-USD at the reference SOL price.
    pub base_micro_usd: u64,
}

/// 1 Harbor Finch, 2 Copper Moth, 3 Slate Heron, 4 Sage Fox, 5 Ink Crane,
/// 6 Cobalt Lynx, 7 Amber Kite, 8 Plum Owl, 9 Night Orchid, 10 Gold Stag,
/// 11 Glass Moth, 12 Paper Koi.
pub const CATALOG: [CatalogEntry; 12] = [
    CatalogEntry { id: 1, rarity: RARITY_COMMON, base_micro_usd: 1_100_000 },
    CatalogEntry { id: 2, rarity: RARITY_COMMON, base_micro_usd: 1_150_000 },
    CatalogEntry { id: 3, rarity: RARITY_UNCOMMON, base_micro_usd: 2_400_000 },
    CatalogEntry { id: 4, rarity: RARITY_UNCOMMON, base_micro_usd: 2_550_000 },
    CatalogEntry { id: 5, rarity: RARITY_UNCOMMON, base_micro_usd: 2_700_000 },
    CatalogEntry { id: 6, rarity: RARITY_RARE, base_micro_usd: 6_200_000 },
    CatalogEntry { id: 7, rarity: RARITY_RARE, base_micro_usd: 6_800_000 },
    CatalogEntry { id: 8, rarity: RARITY_EPIC, base_micro_usd: 14_000_000 },
    CatalogEntry { id: 9, rarity: RARITY_EPIC, base_micro_usd: 15_500_000 },
    CatalogEntry { id: 10, rarity: RARITY_MYTHIC, base_micro_usd: 40_000_000 },
    CatalogEntry { id: 11, rarity: RARITY_COMMON, base_micro_usd: 1_050_000 },
    CatalogEntry { id: 12, rarity: RARITY_UNCOMMON, base_micro_usd: 2_350_000 },
];

/// Starter binder: obvious duplicates ready for the first trade-up.
/// Three Harbor Finches, three Copper Moths, two Slate Herons, then one of each higher card.
pub const STARTER: [(u8, u16); 12] = [
    (1, 1),
    (1, 2),
    (1, 3),
    (2, 4),
    (2, 5),
    (2, 6),
    (3, 7),
    (3, 8),
    (4, 9),
    (6, 10),
    (8, 11),
    (10, 12),
];

pub fn catalog_entry(id: u8) -> Option<CatalogEntry> {
    CATALOG.iter().copied().find(|entry| entry.id == id)
}

pub fn pool_for_tier(tier: u8) -> &'static [u8] {
    match tier {
        RARITY_UNCOMMON => &[3, 4, 5, 12],
        RARITY_RARE => &[6, 7],
        RARITY_EPIC => &[8, 9],
        RARITY_MYTHIC => &[10],
        _ => &[],
    }
}
