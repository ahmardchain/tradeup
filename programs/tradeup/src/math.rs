use crate::catalog::{RARITY_COMMON, RARITY_EPIC, RARITY_MYTHIC, RARITY_RARE, RARITY_UNCOMMON};
use crate::errors::TradeupError;

/// Reference SOL/USD price with exponent -8: $50.00.
pub const REF_PRICE_E8: i64 = 5_000_000_000;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct TierQuote {
    pub input_rarity: u8,
    pub output_tier: u8,
    pub sum_micro_usd: u64,
    pub upgrade_threshold: u64,
    pub shift_threshold: u64,
    /// 0 = locked to the next tier, 1 = shifted one extra tier.
    pub shifted: u8,
}

/// Live card value: base_micro_usd * price / REF_PRICE, checked.
pub fn live_value_micro_usd(base_micro_usd: u64, price_e8: i64) -> Result<u64, TradeupError> {
    if price_e8 <= 0 {
        return Err(TradeupError::InvalidPrice);
    }
    let numer = (base_micro_usd as u128)
        .checked_mul(price_e8 as u128)
        .ok_or(TradeupError::MathOverflow)?;
    let value = numer
        .checked_div(REF_PRICE_E8 as u128)
        .ok_or(TradeupError::MathOverflow)?;
    u64::try_from(value).map_err(|_| TradeupError::MathOverflow)
}

fn thresholds(input_rarity: u8) -> Result<(u8, u64, u64), TradeupError> {
    // (next tier, minimum sum to upgrade, sum that shifts one extra tier)
    match input_rarity {
        RARITY_COMMON => Ok((RARITY_UNCOMMON, 3_000_000, 5_200_000)),
        RARITY_UNCOMMON => Ok((RARITY_RARE, 6_400_000, 11_000_000)),
        RARITY_RARE => Ok((RARITY_EPIC, 16_000_000, 28_000_000)),
        RARITY_EPIC => Ok((RARITY_MYTHIC, 36_000_000, 36_000_000)),
        RARITY_MYTHIC => Err(TradeupError::MaxRarity),
        _ => Err(TradeupError::NotDuplicates),
    }
}

/// Deterministic tier lock. VRF never chooses the tier.
pub fn compute_tradeup_tier(input_rarity: u8, live_values: &[u64]) -> Result<TierQuote, TradeupError> {
    let count = live_values.len();
    if count < 3 || count > 5 {
        return Err(TradeupError::InvalidCardCount);
    }
    let (next_tier, upgrade_threshold, shift_threshold) = thresholds(input_rarity)?;
    let mut sum = 0u64;
    for value in live_values {
        sum = sum.checked_add(*value).ok_or(TradeupError::MathOverflow)?;
    }
    if sum < upgrade_threshold {
        return Err(TradeupError::BelowThreshold);
    }
    let shifted = if next_tier < RARITY_MYTHIC && sum >= shift_threshold {
        1
    } else {
        0
    };
    let output_tier = next_tier.saturating_add(shifted).min(RARITY_MYTHIC);
    Ok(TierQuote {
        input_rarity,
        output_tier,
        sum_micro_usd: sum,
        upgrade_threshold,
        shift_threshold,
        shifted,
    })
}

/// Equal odds across the catalog pool of the locked tier, in basis points.
pub fn odds_bps(pool_len: usize) -> Result<u16, TradeupError> {
    if pool_len == 0 {
        return Err(TradeupError::NotDuplicates);
    }
    Ok((10_000 / pool_len as u16) as u16)
}

pub fn pick_from_pool(pool: &[u8], randomness: &[u8; 32]) -> Result<u8, TradeupError> {
    if pool.is_empty() {
        return Err(TradeupError::NotDuplicates);
    }
    if randomness.iter().all(|b| *b == 0) {
        return Err(TradeupError::EmptyRandomness);
    }
    let mut acc = 0u64;
    for chunk in randomness.chunks(8) {
        let mut buf = [0u8; 8];
        buf[..chunk.len()].copy_from_slice(chunk);
        acc ^= u64::from_le_bytes(buf);
    }
    let idx = (acc as usize) % pool.len();
    Ok(pool[idx])
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::catalog::catalog_entry;

    #[test]
    fn live_value_scales_with_oracle() {
        let base = 1_100_000;
        let at_ref = live_value_micro_usd(base, REF_PRICE_E8).unwrap();
        assert_eq!(at_ref, base);
        let higher = live_value_micro_usd(base, 5_785_000_000).unwrap();
        assert!(higher > base);
        let expected = (base as u128 * 5_785_000_000u128 / REF_PRICE_E8 as u128) as u64;
        assert_eq!(higher, expected);
    }

    #[test]
    fn three_commons_lock_uncommon_at_reference() {
        let v = live_value_micro_usd(1_100_000, REF_PRICE_E8).unwrap();
        let quote = compute_tradeup_tier(RARITY_COMMON, &[v, v, v]).unwrap();
        assert_eq!(quote.output_tier, RARITY_UNCOMMON);
        assert_eq!(quote.shifted, 0);
        assert_eq!(quote.sum_micro_usd, v * 3);
    }

    #[test]
    fn five_commons_can_shift_to_rare() {
        let v = live_value_micro_usd(1_100_000, REF_PRICE_E8).unwrap();
        let quote = compute_tradeup_tier(RARITY_COMMON, &[v, v, v, v, v]).unwrap();
        assert_eq!(quote.output_tier, RARITY_RARE);
        assert_eq!(quote.shifted, 1);
    }

    #[test]
    fn oracle_tick_can_shift_a_borderline_bundle() {
        let base = 1_100_000;
        let low = live_value_micro_usd(base, REF_PRICE_E8).unwrap();
        let high = live_value_micro_usd(base, 8_000_000_000).unwrap(); // $80
        let before = compute_tradeup_tier(RARITY_COMMON, &[low, low, low, low]).unwrap();
        let after = compute_tradeup_tier(RARITY_COMMON, &[high, high, high, high]).unwrap();
        assert_eq!(before.output_tier, RARITY_UNCOMMON);
        assert_eq!(after.output_tier, RARITY_RARE);
    }

    #[test]
    fn rejects_count_and_mythic_and_threshold() {
        let v = 1_100_000;
        assert_eq!(
            compute_tradeup_tier(RARITY_COMMON, &[v, v]).unwrap_err(),
            TradeupError::InvalidCardCount
        );
        assert_eq!(
            compute_tradeup_tier(RARITY_COMMON, &[v, v, v, v, v, v]).unwrap_err(),
            TradeupError::InvalidCardCount
        );
        assert_eq!(
            compute_tradeup_tier(RARITY_MYTHIC, &[v, v, v]).unwrap_err(),
            TradeupError::MaxRarity
        );
        assert_eq!(
            compute_tradeup_tier(RARITY_COMMON, &[100, 100, 100]).unwrap_err(),
            TradeupError::BelowThreshold
        );
    }

    #[test]
    fn rejects_non_positive_price_and_overflow() {
        assert_eq!(
            live_value_micro_usd(1_100_000, 0).unwrap_err(),
            TradeupError::InvalidPrice
        );
        assert_eq!(
            live_value_micro_usd(u64::MAX, i64::MAX).unwrap_err(),
            TradeupError::MathOverflow
        );
    }

    #[test]
    fn quote_is_reproducible() {
        let values = [1_200_000, 1_200_000, 1_200_000, 1_200_000];
        let a = compute_tradeup_tier(RARITY_COMMON, &values).unwrap();
        let b = compute_tradeup_tier(RARITY_COMMON, &values).unwrap();
        assert_eq!(a, b);
    }

    #[test]
    fn fuzz_1000_deterministic_inputs() {
        let mut state: u64 = 0xC0FFEE_u64;
        let mut seen = 0u32;
        for _ in 0..1000 {
            state = state.wrapping_mul(6364136223846793005).wrapping_add(1);
            let rarity = (state % 4) as u8; // common..epic
            let count = 3 + ((state >> 8) % 3) as usize;
            let price = 2_000_000_000 + ((state >> 16) % 8_000_000_000) as i64;
            let mut values = [0u64; 5];
            for i in 0..count {
                let base = 1_000_000 + ((state >> (i * 5)) % 3_000_000);
                values[i] = live_value_micro_usd(base, price).unwrap();
            }
            let first = compute_tradeup_tier(rarity, &values[..count]);
            let second = compute_tradeup_tier(rarity, &values[..count]);
            assert_eq!(first, second);
            if let Ok(quote) = first {
                assert!(quote.output_tier > rarity);
                assert!(quote.output_tier <= RARITY_MYTHIC);
                assert_eq!(quote.sum_micro_usd, values[..count].iter().sum::<u64>());
                seen += 1;
            }
        }
        assert!(seen > 100, "fuzz produced too few successful quotes: {seen}");
    }

    #[test]
    fn boundary_shift_threshold_is_inclusive() {
        let quote = compute_tradeup_tier(RARITY_COMMON, &[1_800_000, 1_700_000, 1_700_000]).unwrap();
        assert_eq!(quote.sum_micro_usd, 5_200_000);
        assert_eq!(quote.output_tier, RARITY_RARE);
        let just_under = compute_tradeup_tier(RARITY_COMMON, &[1_800_000, 1_700_000, 1_699_999]).unwrap();
        assert_eq!(just_under.output_tier, RARITY_UNCOMMON);
    }

    #[test]
    fn catalog_bases_are_positive() {
        for id in 1..=12 {
            let entry = catalog_entry(id).unwrap();
            assert!(entry.base_micro_usd > 0);
        }
    }

    #[test]
    fn pick_from_pool_is_stable() {
        let pool = [3u8, 4, 5, 12];
        let mut rnd = [7u8; 32];
        rnd[0] = 42;
        let a = pick_from_pool(&pool, &rnd).unwrap();
        let b = pick_from_pool(&pool, &rnd).unwrap();
        assert_eq!(a, b);
        assert!(pool.contains(&a));
    }
}
