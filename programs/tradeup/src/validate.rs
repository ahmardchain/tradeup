use crate::catalog::catalog_entry;
use crate::errors::TradeupError;
use crate::state::{CardSlot, EMPTY_SLOT, MAX_CARDS};

/// Validate a 3–5 card trade-up selection against a binder.
/// Returns the shared catalog id and rarity.
pub fn validate_selection(
    cards: &[CardSlot; MAX_CARDS],
    slots: &[u8],
) -> Result<(u8, u8), TradeupError> {
    let count = slots.len();
    if count < 3 || count > 5 {
        return Err(TradeupError::InvalidCardCount);
    }

    for i in 0..count {
        if slots[i] == EMPTY_SLOT || (slots[i] as usize) >= MAX_CARDS {
            return Err(TradeupError::CardNotOwned);
        }
        for j in (i + 1)..count {
            if slots[i] == slots[j] {
                return Err(TradeupError::DuplicateSlot);
            }
        }
    }

    let first_idx = slots[0] as usize;
    let first = cards[first_idx];
    if !first.occupied {
        return Err(TradeupError::CardNotOwned);
    }
    let catalog_id = first.catalog_id;
    let rarity = first.rarity;

    for slot in slots.iter().skip(1) {
        let card = cards[*slot as usize];
        if !card.occupied {
            return Err(TradeupError::CardNotOwned);
        }
        if card.catalog_id != catalog_id || card.rarity != rarity {
            return Err(TradeupError::NotDuplicates);
        }
    }

    let entry = catalog_entry(catalog_id).ok_or(TradeupError::CardNotOwned)?;
    if entry.rarity != rarity {
        return Err(TradeupError::NotDuplicates);
    }

    Ok((catalog_id, rarity))
}

pub fn first_free_slot(cards: &[CardSlot; MAX_CARDS]) -> Result<usize, TradeupError> {
    cards
        .iter()
        .position(|card| !card.occupied)
        .ok_or(TradeupError::BinderFull)
}

/// Host-side stand-in for the VRF identity check used by rejected-cheat tests.
pub fn authorize_callback_signer(expected: &[u8; 32], actual: &[u8; 32], is_signer: bool) -> Result<(), TradeupError> {
    if !is_signer || expected != actual {
        return Err(TradeupError::UnauthorizedCallback);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::catalog::{RARITY_COMMON, STARTER};

    fn starter_cards() -> [CardSlot; MAX_CARDS] {
        let mut cards = [CardSlot::default(); MAX_CARDS];
        for (i, (catalog_id, serial)) in STARTER.iter().enumerate() {
            let entry = catalog_entry(*catalog_id).unwrap();
            cards[i] = CardSlot {
                occupied: true,
                catalog_id: *catalog_id,
                serial: *serial,
                rarity: entry.rarity,
            };
        }
        cards
    }

    #[test]
    fn accepts_three_harbor_finches() {
        let cards = starter_cards();
        let (id, rarity) = validate_selection(&cards, &[0, 1, 2]).unwrap();
        assert_eq!(id, 1);
        assert_eq!(rarity, RARITY_COMMON);
    }

    #[test]
    fn rejects_duplicate_slot() {
        let cards = starter_cards();
        assert_eq!(
            validate_selection(&cards, &[0, 1, 0]).unwrap_err(),
            TradeupError::DuplicateSlot
        );
    }

    #[test]
    fn rejects_short_and_long_bundles() {
        let cards = starter_cards();
        assert_eq!(
            validate_selection(&cards, &[0, 1]).unwrap_err(),
            TradeupError::InvalidCardCount
        );
        assert_eq!(
            validate_selection(&cards, &[0, 1, 2, 3, 4, 5]).unwrap_err(),
            TradeupError::InvalidCardCount
        );
    }

    #[test]
    fn rejects_unowned_slot() {
        let cards = starter_cards();
        assert_eq!(
            validate_selection(&cards, &[0, 1, 15]).unwrap_err(),
            TradeupError::CardNotOwned
        );
    }

    #[test]
    fn rejects_mixed_catalog() {
        let cards = starter_cards();
        assert_eq!(
            validate_selection(&cards, &[0, 1, 3]).unwrap_err(),
            TradeupError::NotDuplicates
        );
    }

    #[test]
    fn rejects_unauthorized_callback_signer() {
        let expected = [1u8; 32];
        let spoof = [2u8; 32];
        assert_eq!(
            authorize_callback_signer(&expected, &spoof, true).unwrap_err(),
            TradeupError::UnauthorizedCallback
        );
        assert_eq!(
            authorize_callback_signer(&expected, &expected, false).unwrap_err(),
            TradeupError::UnauthorizedCallback
        );
        authorize_callback_signer(&expected, &expected, true).unwrap();
    }
}
