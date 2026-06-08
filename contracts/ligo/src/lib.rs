#![no_std]
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, Address, Env, String, Vec, token,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    Unauthorized = 3,
    InvalidAmount = 4,
    ProposalNotFound = 5,
    ProposalExpired = 6,
    AlreadyVoted = 7,
    NoShares = 8,
    InsufficientContractBalance = 9,
    AlreadyOperator = 10,
    NotOperator = 11,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Proposal {
    pub id: u32,
    pub creator: Address,
    pub title: String,
    pub description: String,
    pub yes_votes: i128,
    pub no_votes: i128,
    pub deadline: u64, // timestamp
    pub executed: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Stats {
    pub total_shares: i128,
    pub total_revenue: i128,
    pub total_expenses: i128,
    pub proposals_count: u32,
    pub accumulated_dividend_per_share: i128,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    TokenId,
    TotalShares,
    Shares(Address),
    AccumulatedDivPerShare,
    LastDivPerShare(Address),
    UnclaimedDiv(Address),
    TotalRevenue,
    TotalExpenses,
    ProposalsCount,
    Proposal(u32),
    Voted(u32, Address),
    /// Per-address flag: true if the address is an authorized Operator.
    Operator(Address),
    /// List of all current operator addresses (for enumeration).
    OperatorList,
}

const SCALE: i128 = 1_000_000_000_000; // 1e12 for precision

#[contract]
pub struct LigoContract;

#[contractimpl]
impl LigoContract {
    // -------------------------------------------------------------------------
    // Initialization
    // -------------------------------------------------------------------------

    /// Initialize contract. Sets admin and the token address used for shares/dividends.
    pub fn init(env: Env, admin: Address, token_id: Address) -> Result<(), Error> {
        if env.storage().instance().has(&DataKey::Admin) {
            return Err(Error::AlreadyInitialized);
        }
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::TokenId, &token_id);
        env.storage().instance().set(&DataKey::TotalShares, &0i128);
        env.storage().instance().set(&DataKey::AccumulatedDivPerShare, &0i128);
        env.storage().instance().set(&DataKey::TotalRevenue, &0i128);
        env.storage().instance().set(&DataKey::TotalExpenses, &0i128);
        env.storage().instance().set(&DataKey::ProposalsCount, &0u32);
        // Initialize empty operator list
        let empty: Vec<Address> = Vec::new(&env);
        env.storage().instance().set(&DataKey::OperatorList, &empty);

        env.storage().instance().extend_ttl(1000, 5000);
        Ok(())
    }

    // -------------------------------------------------------------------------
    // RBAC – Operator management (Admin-only)
    // -------------------------------------------------------------------------

    /// Add a new operator. Only the Admin may call this.
    pub fn add_operator(env: Env, admin: Address, operator: Address) -> Result<(), Error> {
        Self::require_admin(&env, &admin)?;
        admin.require_auth();

        if env.storage().instance().get::<_, bool>(&DataKey::Operator(operator.clone())).unwrap_or(false) {
            return Err(Error::AlreadyOperator);
        }

        env.storage().instance().set(&DataKey::Operator(operator.clone()), &true);

        // Append to operator list
        let mut list: Vec<Address> = env
            .storage()
            .instance()
            .get(&DataKey::OperatorList)
            .unwrap_or_else(|| Vec::new(&env));
        list.push_back(operator);
        env.storage().instance().set(&DataKey::OperatorList, &list);

        env.storage().instance().extend_ttl(1000, 5000);
        Ok(())
    }

    /// Remove an existing operator. Only the Admin may call this.
    pub fn remove_operator(env: Env, admin: Address, operator: Address) -> Result<(), Error> {
        Self::require_admin(&env, &admin)?;
        admin.require_auth();

        if !env.storage().instance().get::<_, bool>(&DataKey::Operator(operator.clone())).unwrap_or(false) {
            return Err(Error::NotOperator);
        }

        env.storage().instance().set(&DataKey::Operator(operator.clone()), &false);

        // Remove from operator list
        let list: Vec<Address> = env
            .storage()
            .instance()
            .get(&DataKey::OperatorList)
            .unwrap_or_else(|| Vec::new(&env));
        let mut new_list: Vec<Address> = Vec::new(&env);
        for addr in list.iter() {
            if addr != operator {
                new_list.push_back(addr);
            }
        }
        env.storage().instance().set(&DataKey::OperatorList, &new_list);

        env.storage().instance().extend_ttl(1000, 5000);
        Ok(())
    }

    /// Returns true if the given address is a registered Operator.
    pub fn is_operator(env: Env, address: Address) -> bool {
        env.storage()
            .instance()
            .get::<_, bool>(&DataKey::Operator(address))
            .unwrap_or(false)
    }

    /// Returns all current operator addresses.
    pub fn get_operators(env: Env) -> Vec<Address> {
        env.storage()
            .instance()
            .get(&DataKey::OperatorList)
            .unwrap_or_else(|| Vec::new(&env))
    }

    /// Returns the admin address.
    pub fn get_admin(env: Env) -> Result<Address, Error> {
        env.storage()
            .instance()
            .get(&DataKey::Admin)
            .ok_or(Error::NotInitialized)
    }

    // -------------------------------------------------------------------------
    // Share management (public – any user)
    // -------------------------------------------------------------------------

    /// Buy shares. Transfers `amount` of tokens from `buyer` to contract, credits `amount` shares.
    pub fn buy_shares(env: Env, buyer: Address, amount: i128) -> Result<i128, Error> {
        if !env.storage().instance().has(&DataKey::Admin) {
            return Err(Error::NotInitialized);
        }
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        buyer.require_auth();

        // 1. Calculate and update pending dividends before changing share balance
        Self::update_dividends_for(&env, &buyer)?;

        // 2. Transfer tokens to contract
        let token_id: Address = env.storage().instance().get(&DataKey::TokenId).unwrap();
        let token_client = token::Client::new(&env, &token_id);
        token_client.transfer(&buyer, &env.current_contract_address(), &amount);

        // 3. Update share balances
        let user_shares: i128 = env.storage().persistent().get(&DataKey::Shares(buyer.clone())).unwrap_or(0);
        let new_user_shares = user_shares + amount;
        env.storage().persistent().set(&DataKey::Shares(buyer.clone()), &new_user_shares);

        let total_shares: i128 = env.storage().instance().get(&DataKey::TotalShares).unwrap_or(0);
        let new_total_shares = total_shares + amount;
        env.storage().instance().set(&DataKey::TotalShares, &new_total_shares);

        // Extend TTL
        env.storage().persistent().extend_ttl(&DataKey::Shares(buyer.clone()), 1000, 5000);
        env.storage().instance().extend_ttl(1000, 5000);

        Ok(new_user_shares)
    }

    // -------------------------------------------------------------------------
    // Financial operations (Admin OR Operator)
    // -------------------------------------------------------------------------

    /// Record revenue. Only Admin or a registered Operator may call this.
    /// Transfers `amount` of tokens from `sender` to contract and distributes dividends.
    pub fn record_revenue(env: Env, sender: Address, amount: i128) -> Result<i128, Error> {
        if !env.storage().instance().has(&DataKey::Admin) {
            return Err(Error::NotInitialized);
        }
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        // RBAC check: sender must be Admin or Operator
        Self::require_admin_or_operator(&env, &sender)?;
        sender.require_auth();

        // Transfer tokens to contract
        let token_id: Address = env.storage().instance().get(&DataKey::TokenId).unwrap();
        let token_client = token::Client::new(&env, &token_id);
        token_client.transfer(&sender, &env.current_contract_address(), &amount);

        // Update revenue tracking
        let total_revenue: i128 = env.storage().instance().get(&DataKey::TotalRevenue).unwrap_or(0);
        let new_revenue = total_revenue + amount;
        env.storage().instance().set(&DataKey::TotalRevenue, &new_revenue);

        // Add to dividend accumulator
        let total_shares: i128 = env.storage().instance().get(&DataKey::TotalShares).unwrap_or(0);
        if total_shares > 0 {
            let acc_div: i128 = env.storage().instance().get(&DataKey::AccumulatedDivPerShare).unwrap_or(0);
            let added_div = (amount * SCALE) / total_shares;
            env.storage().instance().set(&DataKey::AccumulatedDivPerShare, &(acc_div + added_div));
        }

        env.storage().instance().extend_ttl(1000, 5000);
        Ok(new_revenue)
    }

    /// Record expenses (e.g. infrastructure maintenance). Admin-only. Transfers tokens out.
    pub fn record_expense(env: Env, admin: Address, recipient: Address, amount: i128) -> Result<i128, Error> {
        if !env.storage().instance().has(&DataKey::Admin) {
            return Err(Error::NotInitialized);
        }
        Self::require_admin(&env, &admin)?;
        admin.require_auth();

        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }

        // Transfer tokens out
        let token_id: Address = env.storage().instance().get(&DataKey::TokenId).unwrap();
        let token_client = token::Client::new(&env, &token_id);
        let contract_bal = token_client.balance(&env.current_contract_address());
        if contract_bal < amount {
            return Err(Error::InsufficientContractBalance);
        }
        token_client.transfer(&env.current_contract_address(), &recipient, &amount);

        // Update expense tracking
        let total_expenses: i128 = env.storage().instance().get(&DataKey::TotalExpenses).unwrap_or(0);
        let new_expenses = total_expenses + amount;
        env.storage().instance().set(&DataKey::TotalExpenses, &new_expenses);

        env.storage().instance().extend_ttl(1000, 5000);
        Ok(new_expenses)
    }

    // -------------------------------------------------------------------------
    // Dividend operations (Members)
    // -------------------------------------------------------------------------

    /// Get current claimable dividends for a user.
    pub fn get_claimable_dividends(env: Env, user: Address) -> i128 {
        let shares: i128 = env.storage().persistent().get(&DataKey::Shares(user.clone())).unwrap_or(0);
        let unclaimed: i128 = env.storage().persistent().get(&DataKey::UnclaimedDiv(user.clone())).unwrap_or(0);
        let acc_div: i128 = env.storage().instance().get(&DataKey::AccumulatedDivPerShare).unwrap_or(0);
        let last_div: i128 = env.storage().persistent().get(&DataKey::LastDivPerShare(user.clone())).unwrap_or(0);

        if shares == 0 {
            return unclaimed;
        }

        let pending = (shares * (acc_div - last_div)) / SCALE;
        unclaimed + pending
    }

    /// Claim outstanding dividends. Any member may call this for themselves.
    pub fn claim_dividends(env: Env, user: Address) -> Result<i128, Error> {
        user.require_auth();
        Self::update_dividends_for(&env, &user)?;

        let unclaimed_key = DataKey::UnclaimedDiv(user.clone());
        let claimable: i128 = env.storage().persistent().get(&unclaimed_key).unwrap_or(0);
        if claimable <= 0 {
            return Ok(0);
        }

        // Reset unclaimed balance
        env.storage().persistent().set(&unclaimed_key, &0i128);

        // Transfer tokens to user
        let token_id: Address = env.storage().instance().get(&DataKey::TokenId).unwrap();
        let token_client = token::Client::new(&env, &token_id);
        token_client.transfer(&env.current_contract_address(), &user, &claimable);

        Ok(claimable)
    }

    // -------------------------------------------------------------------------
    // Governance (Admin-only creation; Members vote)
    // -------------------------------------------------------------------------

    /// Create a governance proposal. Only the Admin may create proposals.
    pub fn create_proposal(
        env: Env,
        creator: Address,
        title: String,
        description: String,
        duration_seconds: u64,
    ) -> Result<u32, Error> {
        // RBAC: only Admin can create proposals
        Self::require_admin(&env, &creator)?;
        creator.require_auth();

        let proposals_count: u32 = env.storage().instance().get(&DataKey::ProposalsCount).unwrap_or(0);
        let new_id = proposals_count + 1;

        let deadline = env.ledger().timestamp() + duration_seconds;
        let proposal = Proposal {
            id: new_id,
            creator,
            title,
            description,
            yes_votes: 0,
            no_votes: 0,
            deadline,
            executed: false,
        };

        env.storage().instance().set(&DataKey::Proposal(new_id), &proposal);
        env.storage().instance().set(&DataKey::ProposalsCount, &new_id);

        env.storage().instance().extend_ttl(1000, 5000);
        Ok(new_id)
    }

    /// Vote on a proposal. Voting power is proportional to user's shares.
    pub fn vote(env: Env, voter: Address, proposal_id: u32, approve: bool) -> Result<(), Error> {
        voter.require_auth();

        let shares: i128 = env.storage().persistent().get(&DataKey::Shares(voter.clone())).unwrap_or(0);
        if shares <= 0 {
            return Err(Error::NoShares);
        }

        let mut proposal: Proposal = env
            .storage()
            .instance()
            .get(&DataKey::Proposal(proposal_id))
            .ok_or(Error::ProposalNotFound)?;

        if env.ledger().timestamp() > proposal.deadline {
            return Err(Error::ProposalExpired);
        }

        let voted_key = DataKey::Voted(proposal_id, voter.clone());
        if env.storage().persistent().has(&voted_key) {
            return Err(Error::AlreadyVoted);
        }

        // Record vote
        if approve {
            proposal.yes_votes += shares;
        } else {
            proposal.no_votes += shares;
        }

        env.storage().instance().set(&DataKey::Proposal(proposal_id), &proposal);
        env.storage().persistent().set(&voted_key, &true);

        env.storage().persistent().extend_ttl(&voted_key, 1000, 5000);
        env.storage().instance().extend_ttl(1000, 5000);

        Ok(())
    }

    // -------------------------------------------------------------------------
    // Query helpers
    // -------------------------------------------------------------------------

    /// Get proposal details.
    pub fn get_proposal(env: Env, proposal_id: u32) -> Result<Proposal, Error> {
        env.storage()
            .instance()
            .get(&DataKey::Proposal(proposal_id))
            .ok_or(Error::ProposalNotFound)
    }

    /// Get user shares.
    pub fn get_shares(env: Env, user: Address) -> i128 {
        env.storage().persistent().get(&DataKey::Shares(user)).unwrap_or(0)
    }

    /// Get global stats.
    pub fn get_stats(env: Env) -> Stats {
        Stats {
            total_shares: env.storage().instance().get(&DataKey::TotalShares).unwrap_or(0),
            total_revenue: env.storage().instance().get(&DataKey::TotalRevenue).unwrap_or(0),
            total_expenses: env.storage().instance().get(&DataKey::TotalExpenses).unwrap_or(0),
            proposals_count: env.storage().instance().get(&DataKey::ProposalsCount).unwrap_or(0),
            accumulated_dividend_per_share: env.storage().instance().get(&DataKey::AccumulatedDivPerShare).unwrap_or(0),
        }
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    fn update_dividends_for(env: &Env, user: &Address) -> Result<(), Error> {
        let shares: i128 = env.storage().persistent().get(&DataKey::Shares(user.clone())).unwrap_or(0);
        let acc_div: i128 = env.storage().instance().get(&DataKey::AccumulatedDivPerShare).unwrap_or(0);
        let last_div_key = DataKey::LastDivPerShare(user.clone());
        let last_div: i128 = env.storage().persistent().get(&last_div_key).unwrap_or(0);

        if shares > 0 {
            let owed = (shares * (acc_div - last_div)) / SCALE;
            if owed > 0 {
                let unclaimed_key = DataKey::UnclaimedDiv(user.clone());
                let current_unclaimed: i128 = env.storage().persistent().get(&unclaimed_key).unwrap_or(0);
                env.storage().persistent().set(&unclaimed_key, &(current_unclaimed + owed));
                env.storage().persistent().extend_ttl(&unclaimed_key, 1000, 5000);
            }
        }
        env.storage().persistent().set(&last_div_key, &acc_div);
        env.storage().persistent().extend_ttl(&last_div_key, 1000, 5000);

        Ok(())
    }

    /// Panics (returns Unauthorized) if `caller` is not the stored Admin.
    fn require_admin(env: &Env, caller: &Address) -> Result<(), Error> {
        let stored_admin: Address = env
            .storage()
            .instance()
            .get(&DataKey::Admin)
            .ok_or(Error::NotInitialized)?;
        if *caller != stored_admin {
            return Err(Error::Unauthorized);
        }
        Ok(())
    }

    /// Returns Ok if `caller` is Admin or a registered Operator; Err(Unauthorized) otherwise.
    fn require_admin_or_operator(env: &Env, caller: &Address) -> Result<(), Error> {
        let stored_admin: Address = env
            .storage()
            .instance()
            .get(&DataKey::Admin)
            .ok_or(Error::NotInitialized)?;
        if *caller == stored_admin {
            return Ok(());
        }
        let is_op: bool = env
            .storage()
            .instance()
            .get::<_, bool>(&DataKey::Operator(caller.clone()))
            .unwrap_or(false);
        if is_op {
            return Ok(());
        }
        Err(Error::Unauthorized)
    }
}

mod test;
