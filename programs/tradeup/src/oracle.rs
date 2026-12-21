use anchor_lang::prelude::*;

use crate::errors::TradeupError;

pub const PRICE_ORACLE_PROGRAM_ID: Pubkey =
    pubkey!("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");
pub const SOL_USD_FEED: Pubkey = pubkey!("ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu");
pub const MAX_PRICE_AGE_SECONDS: i64 = 120;

/// Decode the MagicBlock ER SOL/USD feed. Layout matches the live 144-byte account:
/// disc(8) | write_authority(32) | verification(1) | feed_id(32) | price i64 | conf u64 |
/// exponent i32 | publish_time i64 | ... | posted_slot u64 at offset 125.
/// The stored exponent is +8 on every feed and is ignored; SOL/USD uses -8 from the feed list.
pub fn read_sol_usd(price_feed: &AccountInfo, now: i64) -> Result<i64> {
    require_keys_eq!(*price_feed.key, SOL_USD_FEED, TradeupError::WrongFeed);
    require_keys_eq!(
        *price_feed.owner,
        PRICE_ORACLE_PROGRAM_ID,
        TradeupError::WrongFeed
    );

    let data = price_feed.try_borrow_data()?;
    require!(data.len() >= 133, TradeupError::WrongFeed);

    let feed_id = &data[41..73];
    require!(
        feed_id == SOL_USD_FEED.as_ref(),
        TradeupError::WrongFeed
    );

    let price = i64::from_le_bytes(data[73..81].try_into().unwrap());
    let publish_time = i64::from_le_bytes(data[93..101].try_into().unwrap());
    let posted_slot = u64::from_le_bytes(data[125..133].try_into().unwrap());

    require!(price > 0, TradeupError::InvalidPrice);
    require!(posted_slot > 0, TradeupError::UnpostedFeed);
    require!(publish_time > 0, TradeupError::StalePrice);
    let age = now.saturating_sub(publish_time);
    require!(age <= MAX_PRICE_AGE_SECONDS, TradeupError::StalePrice);
    // Reject timestamps far in the future.
    require!(publish_time <= now.saturating_add(30), TradeupError::StalePrice);

    Ok(price)
}
