use anchor_lang::prelude::*;

#[error_code]
#[derive(PartialEq, Eq)]
pub enum TradeupError {
    #[msg("Trade-up requires 3 to 5 cards")]
    InvalidCardCount,
    #[msg("The same binder slot cannot be submitted twice")]
    DuplicateSlot,
    #[msg("Card slot is empty or not owned by this binder")]
    CardNotOwned,
    #[msg("Trade-up inputs must be duplicate cards of the same catalog id")]
    NotDuplicates,
    #[msg("Mythic cards cannot be traded up")]
    MaxRarity,
    #[msg("Bundle value is below the upgrade threshold")]
    BelowThreshold,
    #[msg("Binder has no free slot for the new card")]
    BinderFull,
    #[msg("Trade session is not idle")]
    SessionBusy,
    #[msg("Trade session is not awaiting VRF")]
    SessionNotPending,
    #[msg("Unexpected price feed account")]
    WrongFeed,
    #[msg("Oracle price must be greater than zero")]
    InvalidPrice,
    #[msg("Oracle price is stale")]
    StalePrice,
    #[msg("Oracle posted slot is missing")]
    UnpostedFeed,
    #[msg("Math overflow")]
    MathOverflow,
    #[msg("Receipt nonce does not match the session")]
    BadReceiptNonce,
    #[msg("Player does not own this binder")]
    WrongPlayer,
    #[msg("VRF callback randomness is empty")]
    EmptyRandomness,
    #[msg("Unauthorized VRF callback signer")]
    UnauthorizedCallback,
}
