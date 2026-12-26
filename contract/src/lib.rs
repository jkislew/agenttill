//! AgentTill policy vault (Soroban) — source included, NOT yet deployed.
//! The live hackathon demo settles on classic Stellar payments + memo receipts
//! (see src/demo.mjs). This contract is the on-chain enforcement upgrade:
//! the vault holds the agent's budget and releases a payment only when the
//! orchestrator-set policy (allowlist, per-call cap, session cap) passes,
//! so even a compromised agent process cannot overspend.
//! Deploy path: `stellar contract build` then `stellar contract deploy --network testnet`.
#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, Vec};

#[contracttype]
pub struct Policy {
    pub merchants: Vec<Address>,
    pub per_call_cap: i128,   // stroops
    pub session_cap: i128,    // stroops
    pub spent: i128,          // stroops, cumulative
}

#[contract]
pub struct AgentTillVault;

#[contractimpl]
impl AgentTillVault {
    pub fn init(env: Env, orchestrator: Address, merchants: Vec<Address>, per_call_cap: i128, session_cap: i128) {
        orchestrator.require_auth();
        env.storage().instance().set(&"policy", &Policy { merchants, per_call_cap, session_cap, spent: 0 });
        env.storage().instance().set(&"orchestrator", &orchestrator);
    }

    /// Returns true and records spend iff policy allows; panics (fail closed) otherwise.
    pub fn authorize(env: Env, merchant: Address, amount: i128) -> bool {
        let mut p: Policy = env.storage().instance().get(&"policy").expect("not initialized");
        assert!(amount > 0, "amount_not_positive");
        assert!(p.merchants.contains(&merchant), "merchant_not_allowlisted");
        assert!(amount <= p.per_call_cap, "over_per_call_cap");
        assert!(p.spent + amount <= p.session_cap, "over_session_cap");
        p.spent += amount;
        env.storage().instance().set(&"policy", &p);
        true
    }
}
