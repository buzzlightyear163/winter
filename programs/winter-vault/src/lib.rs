//! WINTER's Winternitz vault.
//!
//! One vault per coin and creator, a program-owned account at the address derived from
//! `["winter-vault", mint, creator]`. It holds the coin's swept creator fees under a one-time
//! hash-based key (DKKW25 target-sum Winternitz over Keccak-256, `solana-winternitz` 0.3.0).
//!
//! Anyone can send SOL to a vault. Only a valid one-time signature can move SOL out, and every
//! withdrawal names the next key: the program verifies the signature, pays the recipient and
//! re-keys the vault in the same instruction, so no key ever signs twice and the address never changes.
//! The creator's Ed25519 wallet is only used once, to open the vault and pay its rent.
//!
//! Account layout (111 bytes): version (1) · bump (1) · key index (u32 LE) · mint (32) · creator (32) · key (41).
//!
//! Instructions:
//!   0 Open      [creator: signer, writable] [vault: writable] [system program]
//!               data: 0 · bump · mint (32) · first key (41)
//!   1 Withdraw  [vault: writable] [recipient: writable]
//!               data: 1 · lamports (u64 LE) · next key (41) · signature (849)
//!               signs Keccak-256("winter-vault/withdraw/v1" ‖ program ‖ vault ‖ key index ‖ recipient ‖ lamports ‖ next key)

#![no_std]

use pinocchio::{
    cpi::{Seed, Signer},
    default_allocator, nostd_panic_handler, program_entrypoint,
    error::ProgramError,
    sysvars::{rent::Rent, Sysvar},
    AccountView, Address, ProgramResult,
};
use pinocchio_system::instructions::{Allocate, Assign, CreateAccount, Transfer};
use solana_winternitz::{Signature, VerifyingKey, PUBLIC_KEY_LEN, SIGNATURE_LEN};

program_entrypoint!(process_instruction);
default_allocator!();
nostd_panic_handler!();

pub const VAULT_SEED: &[u8] = b"winter-vault";
pub const VAULT_LEN: usize = 1 + 1 + 4 + 32 + 32 + PUBLIC_KEY_LEN;
const VERSION: u8 = 1;
const KEY_AT: usize = 70;
const WITHDRAW_DOMAIN: &[u8] = b"winter-vault/withdraw/v1";

pub mod error {
    pub const BAD_SIGNATURE: u32 = 1;
    pub const NOT_ENOUGH: u32 = 2;
    pub const WRONG_VAULT: u32 = 3;
    pub const KEYS_EXHAUSTED: u32 = 4;
}

fn process_instruction(program_id: &Address, accounts: &mut [AccountView], data: &[u8]) -> ProgramResult {
    let (&tag, rest) = data.split_first().ok_or(ProgramError::InvalidInstructionData)?;
    match tag {
        0 => open(program_id, accounts, rest),
        1 => withdraw(program_id, accounts, rest),
        _ => Err(ProgramError::InvalidInstructionData),
    }
}

#[inline(never)]
fn open(program_id: &Address, accounts: &mut [AccountView], data: &[u8]) -> ProgramResult {
    let [creator, vault, _system, ..] = accounts else {
        return Err(ProgramError::NotEnoughAccountKeys);
    };
    if data.len() != 1 + 32 + PUBLIC_KEY_LEN {
        return Err(ProgramError::InvalidInstructionData);
    }
    if !creator.is_signer() {
        return Err(ProgramError::MissingRequiredSignature);
    }
    if !vault.is_writable() {
        return Err(ProgramError::InvalidAccountData);
    }
    let bump = [data[0]];
    let mint = &data[1..33];
    let key = &data[33..];
    VerifyingKey::try_from(key).map_err(|_| ProgramError::InvalidInstructionData)?;

    let expected = Address::create_program_address(&[VAULT_SEED, mint, creator.address().as_ref(), &bump], program_id)
        .map_err(|_| ProgramError::InvalidSeeds)?;
    if vault.address() != &expected {
        return Err(ProgramError::Custom(error::WRONG_VAULT));
    }
    if vault.owned_by(program_id) {
        return Err(ProgramError::AccountAlreadyInitialized);
    }

    let seeds = [Seed::from(VAULT_SEED), Seed::from(mint), Seed::from(creator.address().as_ref()), Seed::from(&bump)];
    let signer = Signer::from(&seeds);
    let rent = Rent::get()?.try_minimum_balance(VAULT_LEN)?;
    if vault.lamports() == 0 {
        CreateAccount { from: creator, to: vault, lamports: rent, space: VAULT_LEN as u64, owner: program_id }.invoke_signed(&[signer])?;
    } else {
        // Someone sent SOL to the address first: top up the rent, then allocate and assign it ourselves.
        let have = vault.lamports();
        if have < rent {
            Transfer { from: creator, to: vault, lamports: rent - have }.invoke()?;
        }
        Allocate { account: vault, space: VAULT_LEN as u64 }.invoke_signed(&[signer.clone()])?;
        Assign { account: vault, owner: program_id }.invoke_signed(&[signer])?;
    }

    let mut d = vault.try_borrow_mut()?;
    d[0] = VERSION;
    d[1] = bump[0];
    d[2..6].copy_from_slice(&0u32.to_le_bytes());
    d[6..38].copy_from_slice(mint);
    d[38..70].copy_from_slice(creator.address().as_ref());
    d[KEY_AT..].copy_from_slice(key);
    Ok(())
}

#[inline(never)]
fn withdraw(program_id: &Address, accounts: &mut [AccountView], data: &[u8]) -> ProgramResult {
    let [vault, recipient, ..] = accounts else {
        return Err(ProgramError::NotEnoughAccountKeys);
    };
    if data.len() != 8 + PUBLIC_KEY_LEN + SIGNATURE_LEN {
        return Err(ProgramError::InvalidInstructionData);
    }
    if !vault.owned_by(program_id) || vault.data_len() != VAULT_LEN || !vault.is_writable() || !recipient.is_writable() {
        return Err(ProgramError::InvalidAccountData);
    }
    if vault.address() == recipient.address() {
        return Err(ProgramError::InvalidArgument);
    }
    let lamports = u64::from_le_bytes(data[..8].try_into().unwrap());
    let next_key = &data[8..8 + PUBLIC_KEY_LEN];
    let signature = &data[8 + PUBLIC_KEY_LEN..];
    VerifyingKey::try_from(next_key).map_err(|_| ProgramError::InvalidInstructionData)?;

    let (index, key) = {
        let d = vault.try_borrow()?;
        if d[0] != VERSION {
            return Err(ProgramError::InvalidAccountData);
        }
        let mut key = [0u8; PUBLIC_KEY_LEN];
        key.copy_from_slice(&d[KEY_AT..]);
        (u32::from_le_bytes(d[2..6].try_into().unwrap()), key)
    };
    if next_key == key.as_slice() {
        return Err(ProgramError::InvalidArgument); // a key is never reused
    }

    let digest = keccak(&[
        WITHDRAW_DOMAIN,
        program_id.as_ref(),
        vault.address().as_ref(),
        &index.to_le_bytes(),
        recipient.address().as_ref(),
        &lamports.to_le_bytes(),
        next_key,
    ]);
    let sig = Signature::ref_from_bytes(signature).map_err(|_| ProgramError::InvalidInstructionData)?;
    VerifyingKey::try_from(key.as_slice())
        .map_err(|_| ProgramError::InvalidAccountData)?
        .verify(&digest, sig)
        .map_err(|_| ProgramError::Custom(error::BAD_SIGNATURE))?;

    let rent = Rent::get()?.try_minimum_balance(VAULT_LEN)?;
    let available = vault.lamports().saturating_sub(rent);
    if lamports > available {
        return Err(ProgramError::Custom(error::NOT_ENOUGH));
    }
    let next_index = index.checked_add(1).ok_or(ProgramError::Custom(error::KEYS_EXHAUSTED))?;
    {
        let mut d = vault.try_borrow_mut()?;
        d[2..6].copy_from_slice(&next_index.to_le_bytes());
        d[KEY_AT..].copy_from_slice(next_key);
    }
    if lamports > 0 {
        let v = vault.lamports();
        vault.set_lamports(v - lamports);
        let r = recipient.lamports().checked_add(lamports).ok_or(ProgramError::ArithmeticOverflow)?;
        recipient.set_lamports(r);
    }
    Ok(())
}

#[cfg(target_os = "solana")]
fn keccak(parts: &[&[u8]]) -> [u8; 32] {
    let mut out = [0u8; 32];
    // SAFETY: the syscall reads `parts.len()` (pointer, length) pairs, which is the layout of `&[&[u8]]`
    // on this target, and writes exactly 32 bytes into `out`.
    unsafe {
        pinocchio::syscalls::sol_keccak256(parts as *const _ as *const u8, parts.len() as u64, out.as_mut_ptr());
    }
    out
}

#[cfg(not(target_os = "solana"))]
fn keccak(_parts: &[&[u8]]) -> [u8; 32] {
    unimplemented!("on-chain only")
}
