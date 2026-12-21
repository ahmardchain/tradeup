#![allow(unexpected_cfgs, ambiguous_glob_reexports)]

use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral, vrf, vrf_callback};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::ephem::MagicIntentBundleBuilder;
use ephemeral_rollups_sdk::vrf::{
    self,
    consts::program_identity_pubkey,
    instructions::{create_request_randomness_ix_const, RequestRandomnessParams},
    types::SerializableAccountMeta,
};

pub mod catalog;
pub mod errors;
pub mod math;
pub mod oracle;
pub mod state;
pub mod validate;

use catalog::{catalog_entry, pool_for_tier, STARTER};
use errors::TradeupError;
use math::{compute_tradeup_tier, live_value_micro_usd, pick_from_pool};
use oracle::read_sol_usd;
use state::*;
use validate::{first_free_slot, validate_selection};

declare_id!("GEbYRccRYLJfwkSwE84EjUTSDLMHQPXMBmYhexPo3aJ2");

pub const BINDER_SEED: &[u8] = b"binder";
pub const SESSION_SEED: &[u8] = b"session";
pub const RECEIPT_SEED: &[u8] = b"receipt";

const PROGRAM_IDENTITY: Pubkey = program_identity_pubkey(&crate::ID);

#[ephemeral]
#[program]
pub mod tradeup {
    use super::*;

    pub fn initialize_player(ctx: Context<InitializePlayer>) -> Result<()> {
        let binder = &mut ctx.accounts.binder;
        binder.player = ctx.accounts.player.key();
        binder.bump = ctx.bumps.binder;
        binder.next_serial = 13;
        binder.cards = [CardSlot::default(); MAX_CARDS];
        for (i, (catalog_id, serial)) in STARTER.iter().enumerate() {
            let entry = catalog_entry(*catalog_id).ok_or(TradeupError::CardNotOwned)?;
            binder.cards[i] = CardSlot {
                occupied: true,
                catalog_id: *catalog_id,
                serial: *serial,
                rarity: entry.rarity,
            };
        }

        let session = &mut ctx.accounts.session;
        session.player = ctx.accounts.player.key();
        session.bump = ctx.bumps.session;
        session.slots = [EMPTY_SLOT; 5];
        session.slot_count = 0;
        session.status = STATUS_IDLE;
        session.trade_count = 0;
        session.caller_seed = [0u8; 32];
        Ok(())
    }

    pub fn prepare_receipt(ctx: Context<PrepareReceipt>) -> Result<()> {
        require_keys_eq!(
            ctx.accounts.binder.player,
            ctx.accounts.player.key(),
            TradeupError::WrongPlayer
        );
        require!(
            ctx.accounts.session.status != STATUS_PENDING,
            TradeupError::SessionBusy
        );
        let receipt = &mut ctx.accounts.receipt;
        receipt.player = ctx.accounts.player.key();
        receipt.bump = ctx.bumps.receipt;
        receipt.nonce = ctx.accounts.session.trade_count;
        receipt.input_card_ids = [0; 5];
        receipt.input_count = 0;
        receipt.oracle_price_snapshot = 0;
        receipt.computed_tier = 0;
        receipt.vrf_seed = [0; 32];
        receipt.output_card_id = 0;
        receipt.output_catalog_id = 0;
        receipt.timestamp = 0;
        Ok(())
    }

    pub fn delegate_binder(ctx: Context<DelegateBinder>) -> Result<()> {
        ctx.accounts.delegate_binder(
            &ctx.accounts.payer,
            &[BINDER_SEED, ctx.accounts.payer.key().as_ref()],
            DelegateConfig {
                validator: ctx.remaining_accounts.first().map(|acc| acc.key()),
                ..Default::default()
            },
        )?;
        Ok(())
    }

    pub fn delegate_session(ctx: Context<DelegateSession>) -> Result<()> {
        ctx.accounts.delegate_session(
            &ctx.accounts.payer,
            &[SESSION_SEED, ctx.accounts.payer.key().as_ref()],
            DelegateConfig {
                validator: ctx.remaining_accounts.first().map(|acc| acc.key()),
                ..Default::default()
            },
        )?;
        Ok(())
    }

    pub fn delegate_receipt(ctx: Context<DelegateReceipt>, nonce: u64) -> Result<()> {
        let nonce_bytes = nonce.to_le_bytes();
        ctx.accounts.delegate_receipt(
            &ctx.accounts.payer,
            &[RECEIPT_SEED, ctx.accounts.payer.key().as_ref(), &nonce_bytes],
            DelegateConfig {
                validator: ctx.remaining_accounts.first().map(|acc| acc.key()),
                ..Default::default()
            },
        )?;
        Ok(())
    }

    pub fn slot_card(ctx: Context<MutateTray>, binder_index: u8) -> Result<()> {
        let session = &mut ctx.accounts.session;
        require!(session.status == STATUS_IDLE, TradeupError::SessionBusy);
        require!(session.slot_count < 5, TradeupError::InvalidCardCount);
        require!(
            (binder_index as usize) < MAX_CARDS,
            TradeupError::CardNotOwned
        );
        require!(
            ctx.accounts.binder.cards[binder_index as usize].occupied,
            TradeupError::CardNotOwned
        );
        for i in 0..session.slot_count {
            require!(
                session.slots[i as usize] != binder_index,
                TradeupError::DuplicateSlot
            );
        }
        let idx = session.slot_count as usize;
        session.slots[idx] = binder_index;
        session.slot_count += 1;
        Ok(())
    }

    pub fn unslot_card(ctx: Context<MutateTray>, tray_index: u8) -> Result<()> {
        let session = &mut ctx.accounts.session;
        require!(session.status == STATUS_IDLE, TradeupError::SessionBusy);
        require!(
            tray_index < session.slot_count,
            TradeupError::InvalidCardCount
        );
        let last = session.slot_count - 1;
        session.slots[tray_index as usize] = session.slots[last as usize];
        session.slots[last as usize] = EMPTY_SLOT;
        session.slot_count = last;
        Ok(())
    }

    pub fn clear_tray(ctx: Context<MutateTray>) -> Result<()> {
        let session = &mut ctx.accounts.session;
        require!(session.status != STATUS_PENDING, TradeupError::SessionBusy);
        session.slots = [EMPTY_SLOT; 5];
        session.slot_count = 0;
        if session.status == STATUS_FULFILLED {
            session.status = STATUS_IDLE;
        }
        Ok(())
    }

    pub fn confirm_tradeup(ctx: Context<ConfirmTradeup>, client_seed: [u8; 32]) -> Result<()> {
        require!(
            ctx.accounts.session.status == STATUS_IDLE,
            TradeupError::SessionBusy
        );
        require_keys_eq!(
            ctx.accounts.receipt.player,
            ctx.accounts.player.key(),
            TradeupError::WrongPlayer
        );
        require!(
            ctx.accounts.receipt.nonce == ctx.accounts.session.trade_count,
            TradeupError::BadReceiptNonce
        );

        let count = ctx.accounts.session.slot_count as usize;
        let slots = &ctx.accounts.session.slots[..count];
        let (catalog_id, rarity) = validate_selection(&ctx.accounts.binder.cards, slots)?;

        let now = Clock::get()?.unix_timestamp;
        let price = read_sol_usd(&ctx.accounts.price_feed, now)?;
        let entry = catalog_entry(catalog_id).ok_or(TradeupError::CardNotOwned)?;
        let unit = live_value_micro_usd(entry.base_micro_usd, price)?;
        let values = vec![unit; count];
        let quote = compute_tradeup_tier(rarity, &values)?;

        let session = &mut ctx.accounts.session;
        session.status = STATUS_PENDING;
        session.input_rarity = rarity;
        session.input_catalog_id = catalog_id;
        session.input_count = count as u8;
        session.input_serials = [0; 5];
        for i in 0..count {
            let slot = session.slots[i] as usize;
            session.input_serials[i] = ctx.accounts.binder.cards[slot].serial;
        }
        session.locked_sum = quote.sum_micro_usd;
        session.locked_price = price;
        session.locked_tier = quote.output_tier;
        session.caller_seed = client_seed;

        let nonce_bytes = session.trade_count.to_le_bytes();
        let _ = session;

        let params = RequestRandomnessParams {
            payer: ctx.accounts.player.key(),
            oracle_queue: ctx.accounts.oracle_queue.key(),
            callback_program_id: ID,
            callback_discriminator: instruction::CallbackTradeup::DISCRIMINATOR.to_vec(),
            caller_seed: client_seed,
            accounts_metas: Some(vec![
                SerializableAccountMeta {
                    pubkey: ctx.accounts.player.key(),
                    is_signer: false,
                    is_writable: false,
                },
                SerializableAccountMeta {
                    pubkey: ctx.accounts.binder.key(),
                    is_signer: false,
                    is_writable: true,
                },
                SerializableAccountMeta {
                    pubkey: ctx.accounts.session.key(),
                    is_signer: false,
                    is_writable: true,
                },
                SerializableAccountMeta {
                    pubkey: ctx.accounts.receipt.key(),
                    is_signer: false,
                    is_writable: true,
                },
            ]),
            callback_args: Some(nonce_bytes.to_vec()),
            ..Default::default()
        };
        let ix = create_request_randomness_ix_const(params, PROGRAM_IDENTITY);
        ctx.accounts
            .invoke_signed_vrf(&ctx.accounts.player.to_account_info(), &ix)?;
        msg!(
            "tradeup locked tier={} sum={} price={}",
            quote.output_tier,
            quote.sum_micro_usd,
            price
        );
        Ok(())
    }

    pub fn callback_tradeup(
        ctx: Context<CallbackTradeup>,
        randomness: [u8; 32],
        nonce: u64,
    ) -> Result<()> {
        require!(
            ctx.accounts.session.status == STATUS_PENDING,
            TradeupError::SessionNotPending
        );
        require!(
            nonce == ctx.accounts.session.trade_count,
            TradeupError::BadReceiptNonce
        );
        require!(
            ctx.accounts.receipt.nonce == nonce,
            TradeupError::BadReceiptNonce
        );

        let pool = pool_for_tier(ctx.accounts.session.locked_tier);
        let output_catalog_id = pick_from_pool(pool, &randomness)?;
        let output_entry = catalog_entry(output_catalog_id).ok_or(TradeupError::CardNotOwned)?;

        let count = ctx.accounts.session.input_count as usize;
        let binder = &mut ctx.accounts.binder;
        for i in 0..count {
            let slot = ctx.accounts.session.slots[i] as usize;
            require!(binder.cards[slot].occupied, TradeupError::CardNotOwned);
            require!(
                binder.cards[slot].serial == ctx.accounts.session.input_serials[i],
                TradeupError::CardNotOwned
            );
            binder.cards[slot] = CardSlot::default();
        }
        let free = first_free_slot(&binder.cards)?;
        let serial = binder.next_serial;
        binder.next_serial = binder.next_serial.saturating_add(1);
        binder.cards[free] = CardSlot {
            occupied: true,
            catalog_id: output_catalog_id,
            serial,
            rarity: output_entry.rarity,
        };

        let receipt = &mut ctx.accounts.receipt;
        receipt.player = ctx.accounts.player.key();
        receipt.input_card_ids = ctx.accounts.session.input_serials;
        receipt.input_count = ctx.accounts.session.input_count;
        receipt.oracle_price_snapshot = ctx.accounts.session.locked_price;
        receipt.computed_tier = ctx.accounts.session.locked_tier;
        receipt.vrf_seed = randomness;
        receipt.output_card_id = serial;
        receipt.output_catalog_id = output_catalog_id;
        receipt.timestamp = Clock::get()?.unix_timestamp;

        let session = &mut ctx.accounts.session;
        session.status = STATUS_FULFILLED;
        session.trade_count = session.trade_count.saturating_add(1);
        session.slots = [EMPTY_SLOT; 5];
        session.slot_count = 0;

        msg!(
            "tradeup fulfilled catalog={} serial={} tier={}",
            output_catalog_id,
            serial,
            receipt.computed_tier
        );
        Ok(())
    }

    pub fn commit_and_undelegate(ctx: Context<CommitAndUndelegate>, nonce: u64) -> Result<()> {
        require!(
            ctx.accounts.receipt.nonce == nonce,
            TradeupError::BadReceiptNonce
        );
        ctx.accounts.binder.exit(&crate::ID)?;
        ctx.accounts.session.exit(&crate::ID)?;
        ctx.accounts.receipt.exit(&crate::ID)?;
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[
            ctx.accounts.binder.to_account_info(),
            ctx.accounts.session.to_account_info(),
            ctx.accounts.receipt.to_account_info(),
        ])
        .build_and_invoke()?;
        Ok(())
    }
}

#[derive(Accounts)]
pub struct InitializePlayer<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(
        init,
        payer = player,
        space = 8 + Binder::INIT_SPACE,
        seeds = [BINDER_SEED, player.key().as_ref()],
        bump
    )]
    pub binder: Account<'info, Binder>,
    #[account(
        init,
        payer = player,
        space = 8 + TradeSession::INIT_SPACE,
        seeds = [SESSION_SEED, player.key().as_ref()],
        bump
    )]
    pub session: Account<'info, TradeSession>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct PrepareReceipt<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(seeds = [BINDER_SEED, player.key().as_ref()], bump = binder.bump)]
    pub binder: Account<'info, Binder>,
    #[account(seeds = [SESSION_SEED, player.key().as_ref()], bump = session.bump)]
    pub session: Account<'info, TradeSession>,
    #[account(
        init,
        payer = player,
        space = 8 + TradeReceipt::INIT_SPACE,
        seeds = [RECEIPT_SEED, player.key().as_ref(), &session.trade_count.to_le_bytes()],
        bump
    )]
    pub receipt: Account<'info, TradeReceipt>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateBinder<'info> {
    pub payer: Signer<'info>,
    /// CHECK: binder PDA
    #[account(mut, del, seeds = [BINDER_SEED, payer.key().as_ref()], bump)]
    pub binder: UncheckedAccount<'info>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateSession<'info> {
    pub payer: Signer<'info>,
    /// CHECK: session PDA
    #[account(mut, del, seeds = [SESSION_SEED, payer.key().as_ref()], bump)]
    pub session: UncheckedAccount<'info>,
}

#[delegate]
#[derive(Accounts)]
#[instruction(nonce: u64)]
pub struct DelegateReceipt<'info> {
    pub payer: Signer<'info>,
    /// CHECK: receipt PDA
    #[account(mut, del, seeds = [RECEIPT_SEED, payer.key().as_ref(), &nonce.to_le_bytes()], bump)]
    pub receipt: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct MutateTray<'info> {
    pub player: Signer<'info>,
    #[account(
        seeds = [BINDER_SEED, player.key().as_ref()],
        bump = binder.bump,
        has_one = player
    )]
    pub binder: Account<'info, Binder>,
    #[account(
        mut,
        seeds = [SESSION_SEED, player.key().as_ref()],
        bump = session.bump,
        has_one = player
    )]
    pub session: Account<'info, TradeSession>,
}

#[vrf]
#[derive(Accounts)]
pub struct ConfirmTradeup<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(
        seeds = [BINDER_SEED, player.key().as_ref()],
        bump = binder.bump,
        has_one = player
    )]
    pub binder: Account<'info, Binder>,
    #[account(
        mut,
        seeds = [SESSION_SEED, player.key().as_ref()],
        bump = session.bump,
        has_one = player
    )]
    pub session: Account<'info, TradeSession>,
    #[account(
        mut,
        seeds = [RECEIPT_SEED, player.key().as_ref(), &session.trade_count.to_le_bytes()],
        bump = receipt.bump
    )]
    pub receipt: Account<'info, TradeReceipt>,
    /// CHECK: MagicBlock SOL/USD feed, verified in read_sol_usd
    pub price_feed: UncheckedAccount<'info>,
    /// CHECK: VRF queue
    #[account(
        mut,
        constraint =
            oracle_queue.key() == vrf::consts::DEFAULT_QUEUE
            || oracle_queue.key() == vrf::consts::DEFAULT_EPHEMERAL_QUEUE
            || oracle_queue.key() == vrf::consts::DEFAULT_TEST_QUEUE
            || oracle_queue.key() == vrf::consts::DEFAULT_EPHEMERAL_TEST_QUEUE
    )]
    pub oracle_queue: UncheckedAccount<'info>,
}

#[vrf_callback]
#[derive(Accounts)]
pub struct CallbackTradeup<'info> {
    /// CHECK: player pubkey recorded on the receipt; not required to sign the oracle callback
    pub player: UncheckedAccount<'info>,
    #[account(
        mut,
        seeds = [BINDER_SEED, player.key().as_ref()],
        bump = binder.bump
    )]
    pub binder: Account<'info, Binder>,
    #[account(
        mut,
        seeds = [SESSION_SEED, player.key().as_ref()],
        bump = session.bump
    )]
    pub session: Account<'info, TradeSession>,
    #[account(
        mut,
        seeds = [RECEIPT_SEED, player.key().as_ref(), &session.trade_count.to_le_bytes()],
        bump = receipt.bump
    )]
    pub receipt: Account<'info, TradeReceipt>,
}

#[commit]
#[derive(Accounts)]
#[instruction(nonce: u64)]
pub struct CommitAndUndelegate<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
        seeds = [BINDER_SEED, payer.key().as_ref()],
        bump = binder.bump
    )]
    pub binder: Account<'info, Binder>,
    #[account(
        mut,
        seeds = [SESSION_SEED, payer.key().as_ref()],
        bump = session.bump
    )]
    pub session: Account<'info, TradeSession>,
    #[account(
        mut,
        seeds = [RECEIPT_SEED, payer.key().as_ref(), &nonce.to_le_bytes()],
        bump = receipt.bump
    )]
    pub receipt: Account<'info, TradeReceipt>,
}
