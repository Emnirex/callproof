//! # CallProof
//!
//! Traders post price calls ("BTC long, judged in 4h") on-chain. Anyone can
//! settle the call after expiry. Both the entry and the exit come from the
//! Reflector oracle: the entry is the first oracle price published *after* the
//! call was opened (so nobody can front-run a lagging oracle), and the exit is
//! the first oracle price published after expiry. Calls can never be edited or deleted, a caller cannot hedge by holding
//! both sides of the same asset, and every result rolls into a public track
//! record. Receipts, not screenshots.
#![no_std]

mod oracle;
mod types;

#[cfg(test)]
mod test;

use oracle::{Asset, OracleClient};
use soroban_sdk::{
    contract, contractevent, contractimpl, panic_with_error, Address, Env, String, Symbol, Vec,
};
pub use types::{Call, CallerStats, Config, DataKey, Direction, Error, Stats, Status};

/// Max length of a thesis, in bytes.
pub const MAX_THESIS: u32 = 140;
/// Max number of items returned by list views.
pub const MAX_PAGE: u32 = 50;
/// How many oracle buckets after expiry we look at when settling.
const SETTLE_BUCKETS: u64 = 3;

const DAY_LEDGERS: u32 = 17_280; // ~5s ledgers
const TTL_THRESHOLD: u32 = 30 * DAY_LEDGERS;
const TTL_EXTEND: u32 = 120 * DAY_LEDGERS;

#[contractevent(topics = ["opened"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CallOpened {
    #[topic]
    pub caller: Address,
    pub id: u64,
    pub asset: Symbol,
    pub direction: Direction,
    pub entry_price: i128,
    pub expiry: u64,
}

#[contractevent(topics = ["settled"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CallSettled {
    #[topic]
    pub caller: Address,
    pub id: u64,
    pub status: Status,
    pub exit_price: i128,
    pub pnl_bps: i64,
}

#[contract]
pub struct CallProof;

#[contractimpl]
impl CallProof {
    /// Deploy-time setup. There is no admin: once deployed the rules cannot change.
    pub fn __constructor(
        env: Env,
        oracle: Address,
        min_duration: u64,
        max_duration: u64,
        max_staleness: u64,
        void_after: u64,
        max_open: u32,
    ) {
        if min_duration == 0 || max_duration < min_duration || max_open == 0 || void_after == 0 {
            panic_with_error!(&env, Error::InvalidConfig);
        }
        let cfg = Config {
            oracle,
            min_duration,
            max_duration,
            max_staleness,
            void_after,
            max_open,
        };
        env.storage().instance().set(&DataKey::Config, &cfg);
        env.storage().instance().set(&DataKey::Count, &0u64);
        bump_instance(&env);
    }

    /// Open a call. Entry price comes from the oracle, not from the caller.
    pub fn open_call(
        env: Env,
        caller: Address,
        asset: Symbol,
        direction: Direction,
        duration: u64,
        thesis: String,
    ) -> u64 {
        caller.require_auth();
        let cfg = config(&env);
        if duration < cfg.min_duration || duration > cfg.max_duration {
            panic_with_error!(&env, Error::BadDuration);
        }
        if thesis.len() > MAX_THESIS {
            panic_with_error!(&env, Error::ThesisTooLong);
        }
        let open_key = DataKey::OpenOn(caller.clone(), asset.clone());
        if env.storage().persistent().has(&open_key) {
            panic_with_error!(&env, Error::AlreadyOpenOnAsset);
        }
        let mut stats = stats_of(&env, &caller);
        if stats.open >= cfg.max_open {
            panic_with_error!(&env, Error::TooManyOpen);
        }

        let oracle = OracleClient::new(&env, &cfg.oracle);
        let now = env.ledger().timestamp();
        let lp = match oracle.lastprice(&Asset::Other(asset.clone())) {
            Some(p) => p,
            None => panic_with_error!(&env, Error::UnknownAsset),
        };
        if lp.price <= 0 {
            panic_with_error!(&env, Error::BadPrice);
        }
        if now > lp.timestamp && now - lp.timestamp > cfg.max_staleness {
            panic_with_error!(&env, Error::StalePrice);
        }

        let id: u64 = env.storage().instance().get(&DataKey::Count).unwrap_or(0) + 1;
        let call = Call {
            id,
            caller: caller.clone(),
            asset: asset.clone(),
            direction,
            entry_price: lp.price,
            entry_time: lp.timestamp,
            opened_at: now,
            expiry: now + duration,
            thesis,
            status: Status::Open,
            exit_price: 0,
            exit_time: 0,
            pnl_bps: 0,
        };
        env.storage().instance().set(&DataKey::Count, &id);
        put_persistent(&env, &DataKey::Call(id), &call);
        put_persistent(&env, &open_key, &id);

        if stats.calls == 0 {
            let mut callers: Vec<Address> = env
                .storage()
                .persistent()
                .get(&DataKey::Callers)
                .unwrap_or(Vec::new(&env));
            callers.push_back(caller.clone());
            put_persistent(&env, &DataKey::Callers, &callers);
        }
        let mut mine: Vec<u64> = env
            .storage()
            .persistent()
            .get(&DataKey::CallerCalls(caller.clone()))
            .unwrap_or(Vec::new(&env));
        mine.push_back(id);
        put_persistent(&env, &DataKey::CallerCalls(caller.clone()), &mine);

        stats.calls += 1;
        stats.open += 1;
        put_persistent(&env, &DataKey::Stats(caller.clone()), &stats);
        bump_instance(&env);

        CallOpened {
            caller,
            id,
            asset,
            direction,
            entry_price: lp.price,
            expiry: call.expiry,
        }
        .publish(&env);
        id
    }

    /// Settle an expired call against the oracle price recorded right after expiry.
    /// Anyone can call this (keepers, the caller, or a judge).
    pub fn settle(env: Env, id: u64) -> Call {
        let cfg = config(&env);
        let mut call = get_call_or_panic(&env, id);
        if call.status != Status::Open {
            panic_with_error!(&env, Error::AlreadySettled);
        }
        let now = env.ledger().timestamp();
        if now < call.expiry {
            panic_with_error!(&env, Error::NotExpired);
        }

        let oracle = OracleClient::new(&env, &cfg.oracle);
        let res = oracle.resolution() as u64;
        let asset = Asset::Other(call.asset.clone());
        // Official entry: first oracle bucket at or after the moment the call was opened.
        let entry = find_price(
            &oracle,
            &asset,
            call.opened_at.div_ceil(res) * res,
            res,
            now,
        );
        // Official exit: first oracle bucket at or after expiry, strictly after the entry bucket.
        let exit = entry.as_ref().and_then(|e| {
            let start = core::cmp::max(call.expiry.div_ceil(res) * res, e.timestamp + res);
            find_price(&oracle, &asset, start, res, now)
        });

        let mut stats = stats_of(&env, &call.caller);
        match (entry, exit) {
            (Some(e), Some(p)) if p.price > 0 && e.price > 0 => {
                call.entry_price = e.price;
                call.entry_time = e.timestamp;
                let raw = (p.price - call.entry_price) * 10_000 / call.entry_price;
                let signed = match call.direction {
                    Direction::Long => raw,
                    Direction::Short => -raw,
                };
                let bps = signed.clamp(i64::MIN as i128, i64::MAX as i128) as i64;
                call.exit_price = p.price;
                call.exit_time = p.timestamp;
                call.pnl_bps = bps;
                call.status = if bps > 0 { Status::Won } else { Status::Lost };
                record_result(&mut stats, call.status, bps);
            }
            _ => {
                if now < call.expiry + cfg.void_after {
                    panic_with_error!(&env, Error::PriceNotReady);
                }
                call.status = Status::Void;
                stats.voids += 1;
            }
        }
        stats.open = stats.open.saturating_sub(1);

        env.storage()
            .persistent()
            .remove(&DataKey::OpenOn(call.caller.clone(), call.asset.clone()));
        put_persistent(&env, &DataKey::Call(id), &call);
        put_persistent(&env, &DataKey::Stats(call.caller.clone()), &stats);
        bump_instance(&env);

        CallSettled {
            caller: call.caller.clone(),
            id,
            status: call.status,
            exit_price: call.exit_price,
            pnl_bps: call.pnl_bps,
        }
        .publish(&env);
        call
    }

    // ---------- views ----------

    pub fn config(env: Env) -> Config {
        config(&env)
    }

    pub fn call_count(env: Env) -> u64 {
        env.storage().instance().get(&DataKey::Count).unwrap_or(0)
    }

    pub fn get_call(env: Env, id: u64) -> Call {
        get_call_or_panic(&env, id)
    }

    /// Newest calls first.
    pub fn recent_calls(env: Env, limit: u32) -> Vec<Call> {
        let count: u64 = env.storage().instance().get(&DataKey::Count).unwrap_or(0);
        let limit = limit.min(MAX_PAGE) as u64;
        let mut out = Vec::new(&env);
        let mut id = count;
        while id > 0 && (out.len() as u64) < limit {
            if let Some(c) = env
                .storage()
                .persistent()
                .get::<_, Call>(&DataKey::Call(id))
            {
                out.push_back(c);
            }
            id -= 1;
        }
        out
    }

    /// A caller's calls, newest first.
    pub fn calls_of(env: Env, caller: Address, limit: u32) -> Vec<Call> {
        let ids: Vec<u64> = env
            .storage()
            .persistent()
            .get(&DataKey::CallerCalls(caller))
            .unwrap_or(Vec::new(&env));
        let limit = limit.min(MAX_PAGE);
        let mut out = Vec::new(&env);
        let mut i = ids.len();
        while i > 0 && out.len() < limit {
            i -= 1;
            if let Some(c) = env
                .storage()
                .persistent()
                .get::<_, Call>(&DataKey::Call(ids.get_unchecked(i)))
            {
                out.push_back(c);
            }
        }
        out
    }

    pub fn stats(env: Env, caller: Address) -> Stats {
        stats_of(&env, &caller)
    }

    /// Every caller with their stats (first `limit` callers by join order).
    pub fn board(env: Env, limit: u32) -> Vec<CallerStats> {
        let callers: Vec<Address> = env
            .storage()
            .persistent()
            .get(&DataKey::Callers)
            .unwrap_or(Vec::new(&env));
        let limit = limit.min(MAX_PAGE);
        let mut out = Vec::new(&env);
        for caller in callers.iter() {
            if out.len() >= limit {
                break;
            }
            let stats = stats_of(&env, &caller);
            out.push_back(CallerStats { caller, stats });
        }
        out
    }
}

// ---------- helpers ----------

fn config(env: &Env) -> Config {
    env.storage().instance().get(&DataKey::Config).unwrap()
}

fn stats_of(env: &Env, caller: &Address) -> Stats {
    env.storage()
        .persistent()
        .get(&DataKey::Stats(caller.clone()))
        .unwrap_or_default()
}

fn get_call_or_panic(env: &Env, id: u64) -> Call {
    match env.storage().persistent().get(&DataKey::Call(id)) {
        Some(c) => c,
        None => panic_with_error!(env, Error::CallNotFound),
    }
}

/// First oracle price among `SETTLE_BUCKETS` consecutive buckets starting at `start`
/// that is already in the past.
fn find_price(
    oracle: &OracleClient,
    asset: &Asset,
    start: u64,
    res: u64,
    now: u64,
) -> Option<oracle::PriceData> {
    let mut i = 0;
    while i < SETTLE_BUCKETS {
        let ts = start + i * res;
        if ts > now {
            return None;
        }
        if let Some(p) = oracle.price(asset, &ts) {
            return Some(p);
        }
        i += 1;
    }
    None
}

fn record_result(stats: &mut Stats, status: Status, bps: i64) {
    let first = stats.wins + stats.losses == 0;
    stats.total_bps = stats.total_bps.saturating_add(bps);
    if first || bps > stats.best_bps {
        stats.best_bps = bps;
    }
    if first || bps < stats.worst_bps {
        stats.worst_bps = bps;
    }
    if status == Status::Won {
        stats.wins += 1;
        stats.streak = if stats.streak > 0 {
            stats.streak + 1
        } else {
            1
        };
        if stats.streak as u32 > stats.best_streak {
            stats.best_streak = stats.streak as u32;
        }
    } else {
        stats.losses += 1;
        stats.streak = if stats.streak < 0 {
            stats.streak - 1
        } else {
            -1
        };
    }
}

fn put_persistent<V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(
    env: &Env,
    key: &DataKey,
    val: &V,
) {
    env.storage().persistent().set(key, val);
    env.storage()
        .persistent()
        .extend_ttl(key, TTL_THRESHOLD, TTL_EXTEND);
}

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND);
}
