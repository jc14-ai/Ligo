#![cfg(test)]
use super::*;
use soroban_sdk::{
    testutils::Address as _,
    token, Address, Env, String,
};

fn setup(env: &Env) -> (LigoContractClient, Address, token::Client, token::StellarAssetClient, Address) {
    let admin = Address::generate(env);
    let token_admin = Address::generate(env);

    // Register token contract
    let token_id = env.register_stellar_asset_contract(token_admin.clone());
    let token_client = token::Client::new(env, &token_id);
    let token_admin_client = token::StellarAssetClient::new(env, &token_id);

    // Register Ligo contract
    let contract_id = env.register(LigoContract, ());
    let client = LigoContractClient::new(env, &contract_id);

    client.init(&admin, &token_id);

    (client, admin, token_client, token_admin_client, token_id)
}

// ---------------------------------------------------------------------------
// Core share & stats tests
// ---------------------------------------------------------------------------

#[test]
fn test_buy_shares_and_get_stats() {
    let env = Env::default();
    env.mock_all_auths();
    let (client, _, token_client, token_admin_client, _) = setup(&env);

    let buyer = Address::generate(&env);
    token_admin_client.mint(&buyer, &1000);

    let new_shares = client.buy_shares(&buyer, &200);
    assert_eq!(new_shares, 200);
    assert_eq!(client.get_shares(&buyer), 200);

    let stats = client.get_stats();
    assert_eq!(stats.total_shares, 200);
    assert_eq!(stats.total_revenue, 0);
    assert_eq!(token_client.balance(&client.address), 200);
}

// ---------------------------------------------------------------------------
// Governance tests
// ---------------------------------------------------------------------------

#[test]
fn test_proposals_and_voting() {
    let env = Env::default();
    env.mock_all_auths();
    let (client, admin, _, token_admin_client, _) = setup(&env);

    let voter1 = Address::generate(&env);
    let voter2 = Address::generate(&env);

    token_admin_client.mint(&voter1, &500);
    token_admin_client.mint(&voter2, &500);

    client.buy_shares(&voter1, &300);
    client.buy_shares(&voter2, &100);

    // Create proposal – Admin only
    let p_id = client.create_proposal(
        &admin,
        &String::from_str(&env, "Upgrade pipes"),
        &String::from_str(&env, "Fix leaks in main water pipeline"),
        &3600,
    );
    assert_eq!(p_id, 1);

    // Vote
    client.vote(&voter1, &1, &true);  // 300 yes
    client.vote(&voter2, &1, &false); // 100 no

    let proposal = client.get_proposal(&1);
    assert_eq!(proposal.yes_votes, 300);
    assert_eq!(proposal.no_votes, 100);

    // Double vote fails
    assert!(client.try_vote(&voter1, &1, &true).is_err());
}

// ---------------------------------------------------------------------------
// Revenue & dividend distribution tests
// ---------------------------------------------------------------------------

#[test]
fn test_revenue_and_dividend_distribution() {
    let env = Env::default();
    env.mock_all_auths();
    let (client, admin, token_client, token_admin_client, _) = setup(&env);

    let voter1 = Address::generate(&env);
    let voter2 = Address::generate(&env);

    token_admin_client.mint(&voter1, &1000);
    token_admin_client.mint(&voter2, &1000);
    token_admin_client.mint(&admin, &1000);

    // Buy shares: voter1 = 600, voter2 = 400. Total = 1000 shares
    client.buy_shares(&voter1, &600);
    client.buy_shares(&voter2, &400);

    // Admin records revenue of 500 tokens
    client.record_revenue(&admin, &500);

    // Check stats
    let stats = client.get_stats();
    assert_eq!(stats.total_revenue, 500);

    // voter1 should get 600/1000 * 500 = 300 tokens
    // voter2 should get 400/1000 * 500 = 200 tokens
    let claim1 = client.get_claimable_dividends(&voter1);
    let claim2 = client.get_claimable_dividends(&voter2);
    assert_eq!(claim1, 300);
    assert_eq!(claim2, 200);

    // Claim dividends for voter1
    let claimed1 = client.claim_dividends(&voter1);
    assert_eq!(claimed1, 300);
    assert_eq!(token_client.balance(&voter1), 400 + 300); // 400 remaining after buying + 300 claimed

    // Remaining claimable should be 0
    assert_eq!(client.get_claimable_dividends(&voter1), 0);
}

// ---------------------------------------------------------------------------
// RBAC: Operator management tests
// ---------------------------------------------------------------------------

#[test]
fn test_add_and_remove_operator() {
    let env = Env::default();
    env.mock_all_auths();
    let (client, admin, _, _, _) = setup(&env);

    let operator = Address::generate(&env);

    // Initially not an operator
    assert!(!client.is_operator(&operator));

    // Admin adds operator
    client.add_operator(&admin, &operator);
    assert!(client.is_operator(&operator));

    // Operator should appear in list
    let ops = client.get_operators();
    assert_eq!(ops.len(), 1);

    // Admin removes operator
    client.remove_operator(&admin, &operator);
    assert!(!client.is_operator(&operator));
    assert_eq!(client.get_operators().len(), 0);
}

#[test]
fn test_add_operator_duplicate_fails() {
    let env = Env::default();
    env.mock_all_auths();
    let (client, admin, _, _, _) = setup(&env);

    let operator = Address::generate(&env);
    client.add_operator(&admin, &operator);

    // Adding the same operator again should fail
    let result = client.try_add_operator(&admin, &operator);
    assert!(result.is_err());
}

#[test]
fn test_remove_operator_not_found_fails() {
    let env = Env::default();
    env.mock_all_auths();
    let (client, admin, _, _, _) = setup(&env);

    let nobody = Address::generate(&env);

    // Removing an address that was never an operator should fail
    let result = client.try_remove_operator(&admin, &nobody);
    assert!(result.is_err());
}

#[test]
fn test_non_admin_cannot_add_operator() {
    let env = Env::default();
    env.mock_all_auths();
    let (client, _, _, _, _) = setup(&env);

    let rando = Address::generate(&env);
    let victim = Address::generate(&env);

    // A non-admin should not be able to add operators
    let result = client.try_add_operator(&rando, &victim);
    assert!(result.is_err());
}

// ---------------------------------------------------------------------------
// RBAC: record_revenue restricted to Admin or Operator
// ---------------------------------------------------------------------------

#[test]
fn test_operator_can_record_revenue() {
    let env = Env::default();
    env.mock_all_auths();
    let (client, admin, _, token_admin_client, _) = setup(&env);

    let operator = Address::generate(&env);
    token_admin_client.mint(&operator, &1000);

    // Make the operator and verify they can record revenue
    client.add_operator(&admin, &operator);

    // Give operator tokens and buy shares first so dividends work
    let member = Address::generate(&env);
    token_admin_client.mint(&member, &500);
    client.buy_shares(&member, &500);

    let new_revenue = client.record_revenue(&operator, &300);
    assert_eq!(new_revenue, 300);
}

#[test]
fn test_plain_member_cannot_record_revenue() {
    let env = Env::default();
    env.mock_all_auths();
    let (client, _, _, token_admin_client, _) = setup(&env);

    let member = Address::generate(&env);
    token_admin_client.mint(&member, &1000);
    client.buy_shares(&member, &100);

    // Plain member (not admin or operator) should be rejected
    let result = client.try_record_revenue(&member, &200);
    assert!(result.is_err());
}

// ---------------------------------------------------------------------------
// RBAC: create_proposal restricted to Admin only
// ---------------------------------------------------------------------------

#[test]
fn test_member_cannot_create_proposal() {
    let env = Env::default();
    env.mock_all_auths();
    let (client, _, _, token_admin_client, _) = setup(&env);

    let member = Address::generate(&env);
    token_admin_client.mint(&member, &500);
    client.buy_shares(&member, &500);

    // Member should NOT be able to create proposals
    let result = client.try_create_proposal(
        &member,
        &String::from_str(&env, "Bad proposal"),
        &String::from_str(&env, "I am not admin"),
        &3600,
    );
    assert!(result.is_err());
}

#[test]
fn test_operator_cannot_create_proposal() {
    let env = Env::default();
    env.mock_all_auths();
    let (client, admin, _, _, _) = setup(&env);

    let operator = Address::generate(&env);
    client.add_operator(&admin, &operator);

    // Operators cannot create proposals – only Admin can
    let result = client.try_create_proposal(
        &operator,
        &String::from_str(&env, "Op proposal"),
        &String::from_str(&env, "Operator tries governance"),
        &3600,
    );
    assert!(result.is_err());
}

#[test]
fn test_get_admin() {
    let env = Env::default();
    env.mock_all_auths();
    let (client, admin, _, _, _) = setup(&env);

    assert_eq!(client.get_admin(), admin);
}
