//! Minimal SEP-40 client for the Reflector price oracle.
//!
//! Only the read functions CallProof needs are declared. The type names and
//! shapes must match Reflector's own contract types so values decode correctly.
use soroban_sdk::{contractclient, contracttype, Address, Env, Symbol};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Asset {
    Stellar(Address),
    Other(Symbol),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PriceData {
    pub price: i128,
    pub timestamp: u64,
}

#[allow(dead_code)]
#[contractclient(name = "OracleClient")]
pub trait Oracle {
    /// Most recent price for an asset.
    fn lastprice(env: Env, asset: Asset) -> Option<PriceData>;
    /// Price recorded for an asset at a given (resolution-aligned) timestamp.
    fn price(env: Env, asset: Asset, timestamp: u64) -> Option<PriceData>;
    /// Seconds between oracle price updates.
    fn resolution(env: Env) -> u32;
    /// Number of decimals in returned prices.
    fn decimals(env: Env) -> u32;
}
