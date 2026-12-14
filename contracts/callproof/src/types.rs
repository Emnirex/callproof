use soroban_sdk::{contracterror, contracttype, Address, String, Symbol};

/// Which way the caller expects price to move.
#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Direction {
    Long,
    Short,
}

/// Lifecycle of a call. Calls are never deleted, so losses stay on the record.
#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Status {
    Open,
    Won,
    Lost,
    /// The oracle had no price for the settlement window; the call does not count.
    Void,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Call {
    pub id: u64,
    pub caller: Address,
    pub asset: Symbol,
    pub direction: Direction,
    /// Entry price (oracle decimals). Indicative (latest oracle price) while open;
    /// replaced at settlement by the first oracle price published after `opened_at`.
    pub entry_price: i128,
    /// Oracle timestamp of the entry price (unix seconds).
    pub entry_time: u64,
    /// Ledger time when the call was opened (unix seconds).
    pub opened_at: u64,
    /// When the call is judged (unix seconds).
    pub expiry: u64,
    pub thesis: String,
    pub status: Status,
    /// Oracle price used to settle (0 while open).
    pub exit_price: i128,
    /// Oracle timestamp of the exit price (0 while open).
    pub exit_time: u64,
    /// Signed move in basis points from the caller's point of view.
    pub pnl_bps: i64,
}

/// Aggregated, tamper-proof track record of one caller.
#[contracttype]
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub struct Stats {
    pub calls: u32,
    pub open: u32,
    pub wins: u32,
    pub losses: u32,
    pub voids: u32,
    pub total_bps: i64,
    pub best_bps: i64,
    pub worst_bps: i64,
    /// Positive = current win streak, negative = current loss streak.
    pub streak: i32,
    pub best_streak: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CallerStats {
    pub caller: Address,
    pub stats: Stats,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub oracle: Address,
    /// Shortest allowed call, in seconds.
    pub min_duration: u64,
    /// Longest allowed call, in seconds. Must fit inside the oracle's history.
    pub max_duration: u64,
    /// Max age of the oracle price accepted as an entry, in seconds.
    pub max_staleness: u64,
    /// After this many seconds past expiry with no oracle price, a call can be voided.
    pub void_after: u64,
    /// Max simultaneous open calls per caller.
    pub max_open: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Config,
    Count,
    Call(u64),
    Stats(Address),
    CallerCalls(Address),
    Callers,
    OpenOn(Address, Symbol),
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    InvalidConfig = 1,
    BadDuration = 2,
    ThesisTooLong = 3,
    UnknownAsset = 4,
    StalePrice = 5,
    AlreadyOpenOnAsset = 6,
    TooManyOpen = 7,
    CallNotFound = 8,
    AlreadySettled = 9,
    NotExpired = 10,
    PriceNotReady = 11,
    BadPrice = 12,
}
