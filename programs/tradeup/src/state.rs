use anchor_lang::prelude::*;

pub const MAX_CARDS: usize = 16;
pub const EMPTY_SLOT: u8 = 255;
pub const STATUS_IDLE: u8 = 0;
pub const STATUS_PENDING: u8 = 1;
pub const STATUS_FULFILLED: u8 = 2;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace)]
pub struct CardSlot {
    pub occupied: bool,
    pub catalog_id: u8,
    pub serial: u16,
    pub rarity: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Binder {
    pub player: Pubkey,
    pub bump: u8,
    pub next_serial: u16,
    pub cards: [CardSlot; MAX_CARDS],
}

#[account]
#[derive(InitSpace)]
pub struct TradeSession {
    pub player: Pubkey,
    pub bump: u8,
    pub slots: [u8; 5],
    pub slot_count: u8,
    pub status: u8,
    pub input_rarity: u8,
    pub input_catalog_id: u8,
    pub input_serials: [u16; 5],
    pub input_count: u8,
    pub locked_sum: u64,
    pub locked_price: i64,
    pub locked_tier: u8,
    pub trade_count: u64,
    pub caller_seed: [u8; 32],
}

#[account]
#[derive(InitSpace)]
pub struct TradeReceipt {
    pub player: Pubkey,
    pub bump: u8,
    pub nonce: u64,
    pub input_card_ids: [u16; 5],
    pub input_count: u8,
    pub oracle_price_snapshot: i64,
    pub computed_tier: u8,
    pub vrf_seed: [u8; 32],
    pub output_card_id: u16,
    pub output_catalog_id: u8,
    pub timestamp: i64,
}
