#![no_std]
use soroban_sdk::{contract, contractimpl, symbol_short, Env, Symbol};

#[contract]
pub struct CounterContract;

#[contractimpl]
impl CounterContract {
    /// Increments the counter and returns the new count.
    /// Emits an event with the format: ("COUNTER", "increment", new_count)
    pub fn increment(env: Env) -> u32 {
        let count_key = symbol_short!("COUNT");
        let mut count: u32 = env.storage().instance().get(&count_key).unwrap_or(0);
        
        count += 1;
        
        env.storage().instance().set(&count_key, &count);

        // Emit an event that the client-side can listen for in real-time
        let event_topic_1 = symbol_short!("COUNTER");
        let event_topic_2 = symbol_short!("increment");
        env.events().publish((event_topic_1, event_topic_2), count);

        count
    }

    /// Retrieves the current counter value.
    pub fn get_count(env: Env) -> u32 {
        let count_key = symbol_short!("COUNT");
        env.storage().instance().get(&count_key).unwrap_or(0)
    }
}
