#![cfg(test)]
extern crate std;

use super::*;
use crate::oracle::{Asset, PriceData};
use soroban_sdk::{
    contract, contractimpl, symbol_short,
    testutils::{Address as _, Ledger},
    Address, Env, String, Symbol,
};

// ---------- mock Reflector oracle ----------

#[contract]
pub struct MockOracle;

#[contractimpl]
impl MockOracle {
    pub fn set(env: Env, asset: Asset, timestamp: u64, price: i128) {
        let p = PriceData { price, timestamp };
        env.storage()
            .persistent()
            .set(&(asset.clone(), timestamp), &p);
        env.storage().persistent().set(&asset, &p);
    }
    pub fn lastprice(env: Env, asset: Asset) -> Option<PriceData> {
        env.storage().persistent().get(&asset)
    }
    pub fn price(env: Env, asset: Asset, timestamp: u64) -> Option<PriceData> {
        env.storage().persistent().get(&(asset, timestamp))
    }
    pub fn resolution(_env: Env) -> u32 {
        300
    }
    pub fn decimals(_env: Env) -> u32 {
        14
    }
}

const T0: u64 = 1_800_000_000; // aligned to 300
const BTC: Symbol = symbol_short!("BTC");
const ETH: Symbol = symbol_short!("ETH");

struct Setup<'a> {
    env: Env,
    oracle: MockOracleClient<'a>,
    cp: CallProofClient<'a>,
}

fn setup() -> Setup<'static> {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(T0);
    let oracle_id = env.register(MockOracle, ());
    let oracle = MockOracleClient::new(&env, &oracle_id);
    let cp_id = env.register(
        CallProof,
        (
            oracle_id.clone(),
            300u64,
            82_800u64,
            900u64,
            86_400u64,
            5u32,
        ),
    );
    let cp = CallProofClient::new(&env, &cp_id);
    oracle.set(&Asset::Other(BTC), &T0, &100_000);
    oracle.set(&Asset::Other(ETH), &T0, &4_000);
    Setup { env, oracle, cp }
}

fn thesis(env: &Env, s: &str) -> String {
    String::from_str(env, s)
}

#[test]
fn long_call_wins_and_updates_stats() {
    let s = setup();
    let alice = Address::generate(&s.env);
    let id = s.cp.open_call(
        &alice,
        &BTC,
        &Direction::Long,
        &3600,
        &thesis(&s.env, "breakout"),
    );
    assert_eq!(id, 1);
    let c = s.cp.get_call(&id);
    assert_eq!(c.entry_price, 100_000);
    assert_eq!(c.expiry, T0 + 3600);
    assert_eq!(s.cp.stats(&alice).open, 1);

    s.env.ledger().set_timestamp(T0 + 3700);
    s.oracle.set(&Asset::Other(BTC), &(T0 + 3600), &102_500);
    let settled = s.cp.settle(&id);
    assert_eq!(settled.status, Status::Won);
    assert_eq!(settled.pnl_bps, 250);
    let st = s.cp.stats(&alice);
    assert_eq!((st.calls, st.open, st.wins, st.losses), (1, 0, 1, 0));
    assert_eq!(st.total_bps, 250);
    assert_eq!(st.streak, 1);
    assert_eq!(st.best_streak, 1);
}

#[test]
fn short_call_profits_when_price_falls() {
    let s = setup();
    let bob = Address::generate(&s.env);
    let id =
        s.cp.open_call(&bob, &ETH, &Direction::Short, &600, &thesis(&s.env, ""));
    s.env.ledger().set_timestamp(T0 + 600);
    s.oracle.set(&Asset::Other(ETH), &(T0 + 600), &3_800);
    let c = s.cp.settle(&id);
    assert_eq!(c.status, Status::Won);
    assert_eq!(c.pnl_bps, 500);
}

#[test]
fn losing_call_is_recorded_and_streaks_flip() {
    let s = setup();
    let a = Address::generate(&s.env);
    let id1 =
        s.cp.open_call(&a, &BTC, &Direction::Long, &300, &thesis(&s.env, ""));
    s.env.ledger().set_timestamp(T0 + 300);
    s.oracle.set(&Asset::Other(BTC), &(T0 + 300), &99_000);
    assert_eq!(s.cp.settle(&id1).status, Status::Lost);
    let id2 =
        s.cp.open_call(&a, &BTC, &Direction::Short, &300, &thesis(&s.env, ""));
    s.env.ledger().set_timestamp(T0 + 600);
    s.oracle.set(&Asset::Other(BTC), &(T0 + 600), &99_000);
    // flat = loss
    assert_eq!(s.cp.settle(&id2).status, Status::Lost);
    let st = s.cp.stats(&a);
    assert_eq!(st.losses, 2);
    assert_eq!(st.streak, -2);
    assert_eq!(st.worst_bps, -100);
    assert_eq!(st.best_bps, 0);
}

#[test]
fn cannot_hedge_both_sides_of_same_asset() {
    let s = setup();
    let a = Address::generate(&s.env);
    s.cp.open_call(&a, &BTC, &Direction::Long, &300, &thesis(&s.env, ""));
    let r =
        s.cp.try_open_call(&a, &BTC, &Direction::Short, &300, &thesis(&s.env, ""));
    assert_eq!(r, Err(Ok(err(Error::AlreadyOpenOnAsset))));
    // a different asset is fine
    s.cp.open_call(&a, &ETH, &Direction::Short, &300, &thesis(&s.env, ""));
}

#[test]
fn cannot_settle_early_or_twice() {
    let s = setup();
    let a = Address::generate(&s.env);
    let id =
        s.cp.open_call(&a, &BTC, &Direction::Long, &900, &thesis(&s.env, ""));
    assert_eq!(s.cp.try_settle(&id), Err(Ok(err(Error::NotExpired))));
    s.env.ledger().set_timestamp(T0 + 900);
    // oracle has not published the bucket yet
    assert_eq!(s.cp.try_settle(&id), Err(Ok(err(Error::PriceNotReady))));
    s.oracle.set(&Asset::Other(BTC), &(T0 + 900), &100_100);
    s.cp.settle(&id);
    assert_eq!(s.cp.try_settle(&id), Err(Ok(err(Error::AlreadySettled))));
}

#[test]
fn settles_on_next_bucket_when_one_is_missing() {
    let s = setup();
    let a = Address::generate(&s.env);
    let id =
        s.cp.open_call(&a, &BTC, &Direction::Long, &300, &thesis(&s.env, ""));
    s.env.ledger().set_timestamp(T0 + 700);
    s.oracle.set(&Asset::Other(BTC), &(T0 + 600), &101_000);
    let c = s.cp.settle(&id);
    assert_eq!(c.exit_time, T0 + 600);
    assert_eq!(c.pnl_bps, 100);
}

#[test]
fn void_when_oracle_never_publishes() {
    let s = setup();
    let a = Address::generate(&s.env);
    let id =
        s.cp.open_call(&a, &BTC, &Direction::Long, &300, &thesis(&s.env, ""));
    s.env.ledger().set_timestamp(T0 + 300 + 86_400);
    let c = s.cp.settle(&id);
    assert_eq!(c.status, Status::Void);
    let st = s.cp.stats(&a);
    assert_eq!((st.voids, st.open, st.wins, st.losses), (1, 0, 0, 0));
    // asset unlocked again
    s.oracle.set(&Asset::Other(BTC), &(T0 + 86_700), &100_000);
    s.cp.open_call(&a, &BTC, &Direction::Long, &300, &thesis(&s.env, ""));
}

#[test]
fn entry_is_first_oracle_price_after_open_so_lag_cannot_be_front_run() {
    let s = setup();
    let a = Address::generate(&s.env);
    // Oracle last published at T0 (100_000). The market already pumped; caller tries to long the stale price.
    s.env.ledger().set_timestamp(T0 + 100);
    let id = s.cp.open_call(
        &a,
        &BTC,
        &Direction::Long,
        &300,
        &thesis(&s.env, "free money?"),
    );
    assert_eq!(s.cp.get_call(&id).entry_price, 100_000); // indicative only
    s.oracle.set(&Asset::Other(BTC), &(T0 + 300), &105_000); // first bucket after open
    s.oracle.set(&Asset::Other(BTC), &(T0 + 600), &105_000); // exit bucket
    s.env.ledger().set_timestamp(T0 + 700);
    let c = s.cp.settle(&id);
    assert_eq!(c.entry_price, 105_000);
    assert_eq!(c.entry_time, T0 + 300);
    assert_eq!(c.exit_time, T0 + 600);
    assert_eq!(c.pnl_bps, 0);
    assert_eq!(c.status, Status::Lost);
}

#[test]
fn rejects_bad_inputs() {
    let s = setup();
    let a = Address::generate(&s.env);
    let t = thesis(&s.env, "");
    assert_eq!(
        s.cp.try_open_call(&a, &BTC, &Direction::Long, &60, &t),
        Err(Ok(err(Error::BadDuration)))
    );
    assert_eq!(
        s.cp.try_open_call(&a, &BTC, &Direction::Long, &90_000, &t),
        Err(Ok(err(Error::BadDuration)))
    );
    let long = thesis(&s.env, &"x".repeat(141));
    assert_eq!(
        s.cp.try_open_call(&a, &BTC, &Direction::Long, &300, &long),
        Err(Ok(err(Error::ThesisTooLong)))
    );
    assert_eq!(
        s.cp.try_open_call(&a, &symbol_short!("DOGE"), &Direction::Long, &300, &t),
        Err(Ok(err(Error::UnknownAsset)))
    );
    s.env.ledger().set_timestamp(T0 + 1000);
    assert_eq!(
        s.cp.try_open_call(&a, &BTC, &Direction::Long, &300, &t),
        Err(Ok(err(Error::StalePrice)))
    );
}

#[test]
fn max_open_calls_enforced() {
    let s = setup();
    let a = Address::generate(&s.env);
    let t = thesis(&s.env, "");
    for (i, sym) in ["A", "B", "C", "D", "E", "F"].iter().enumerate() {
        let asset = Symbol::new(&s.env, sym);
        s.oracle.set(&Asset::Other(asset.clone()), &T0, &1_000);
        let r = s.cp.try_open_call(&a, &asset, &Direction::Long, &300, &t);
        if i < 5 {
            assert!(r.is_ok());
        } else {
            assert_eq!(r, Err(Ok(err(Error::TooManyOpen))));
        }
    }
}

#[test]
fn open_call_requires_caller_auth() {
    let env = Env::default();
    env.ledger().set_timestamp(T0);
    let oracle_id = env.register(MockOracle, ());
    let oracle = MockOracleClient::new(&env, &oracle_id);
    oracle.set(&Asset::Other(BTC), &T0, &100_000);
    let cp_id = env.register(
        CallProof,
        (oracle_id, 300u64, 82_800u64, 900u64, 86_400u64, 5u32),
    );
    let cp = CallProofClient::new(&env, &cp_id);
    let a = Address::generate(&env);
    let r = cp.try_open_call(
        &a,
        &BTC,
        &Direction::Long,
        &300,
        &String::from_str(&env, ""),
    );
    assert!(r.is_err());
}

#[test]
fn views_list_newest_first_and_board() {
    let s = setup();
    let a = Address::generate(&s.env);
    let b = Address::generate(&s.env);
    s.cp.open_call(&a, &BTC, &Direction::Long, &300, &thesis(&s.env, "1"));
    s.cp.open_call(&b, &BTC, &Direction::Short, &300, &thesis(&s.env, "2"));
    s.cp.open_call(&a, &ETH, &Direction::Long, &300, &thesis(&s.env, "3"));
    assert_eq!(s.cp.call_count(), 3);
    let recent = s.cp.recent_calls(&2);
    assert_eq!(recent.len(), 2);
    assert_eq!(recent.get(0).unwrap().id, 3);
    let mine = s.cp.calls_of(&a, &10);
    assert_eq!(mine.len(), 2);
    assert_eq!(mine.get(0).unwrap().id, 3);
    let board = s.cp.board(&10);
    assert_eq!(board.len(), 2);
    assert_eq!(board.get(0).unwrap().stats.calls, 2);
}

fn err(e: Error) -> soroban_sdk::Error {
    soroban_sdk::Error::from_contract_error(e as u32)
}
