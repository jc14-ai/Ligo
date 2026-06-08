# 💧 Ligo

**Community-Owned Water Cooperative Platform on Stellar**

Ligo is a blockchain-powered platform that enables rural water cooperatives to transparently raise capital, manage water service revenues, govern infrastructure decisions, and distribute dividends to members using the Stellar network.

By combining cooperative ownership principles with Stellar's public ledger, Ligo ensures that every contribution, expense, vote, and payout is transparent, auditable, and accessible to all members.

---

## 🚀 Overview

Many rural water cooperatives in the Philippines face challenges such as:

* Opaque fund management
* Poor auditing of collected fees
* Limited member participation
* Underinvestment in infrastructure maintenance
* Concentration of decision-making power

Ligo solves these issues by moving cooperative operations on-chain, allowing households to:

* Purchase Water Share Tokens (WST)
* Vote on infrastructure and governance proposals
* Track cooperative revenues and expenses
* Receive automated dividend payouts
* Verify all transactions publicly

---

## ✨ Key Features

### 💧 Water Share Ownership

Members purchase cooperative shares through Water Share Tokens (WST), representing ownership in the community water system.

### 🗳 On-Chain Governance

Members can create and vote on proposals such as:

* Pipeline expansion
* Maintenance projects
* Equipment purchases
* Operator appointments

Voting power is proportional to a member's share ownership.

### 💰 Transparent Revenue Management

All water service fee revenues are recorded on-chain and can be publicly verified.

### 📊 Automated Dividend Distribution

Revenue surplus is distributed to shareholders using a precision-scaled dividend accumulator that eliminates the need to iterate through every member.

### 🔐 Role-Based Access Control

Ligo supports three cooperative roles:

| Role     | Permissions                                                           |
| -------- | --------------------------------------------------------------------- |
| Admin    | Manage operators, governance settings, and cooperative administration |
| Operator | Record revenues and expenses                                          |
| Member   | Buy shares, vote, and claim dividends                                 |

---

## 🏗 Architecture

### Smart Contract

The core cooperative logic is implemented in a Soroban smart contract:

`LigoContract`

Functions include:

* `buy_shares()`
* `record_revenue()`
* `record_expense()`
* `claim_dividends()`
* `create_proposal()`
* `vote()`

### Dividend Accounting

Ligo uses a precision-scaled dividend-per-share accumulator:

```text
acc_dividend_per_share +=
(revenue * 1e12) / total_shares
```

This approach:

* Prevents expensive iteration over all members
* Correctly handles members joining at different times
* Scales efficiently as cooperative membership grows

---

## 🌟 Stellar Integration

| Stellar Primitive            | Usage                                  |
| ---------------------------- | -------------------------------------- |
| Soroban Smart Contracts      | Cooperative business logic             |
| Stellar Asset Contract (SAC) | Capital and dividend flows             |
| Freighter Wallet             | Authentication and transaction signing |
| Soroban RPC                  | Transaction simulation and submission  |
| Horizon API                  | Balance and trustline queries          |
| Friendbot                    | Testnet funding                        |
| On-Chain Governance          | Proposal creation and voting           |

---

## 🔄 Cooperative Workflow

### 1. Join Cooperative

Members connect a Freighter wallet and purchase shares.

```text
1 XLM = 1 WST
```

### 2. Collect Revenue

Operators record water service fee revenue.

```text
record_revenue(amount)
```

### 3. Record Expenses

Operators submit maintenance and operational expenses.

```text
record_expense(amount)
```

### 4. Governance

Members create and vote on proposals.

```text
create_proposal(...)
vote(...)
```

### 5. Claim Dividends

Members claim their share of cooperative profits.

```text
claim_dividends()
```

---

## 🛠 Tech Stack

### Frontend

* Next.js
* React
* TypeScript
* Tailwind CSS

### Blockchain

* Stellar Testnet
* Soroban
* Stellar SDK
* Freighter Wallet

### APIs

* Soroban RPC
* Horizon API
* Friendbot

---

## 📦 Installation

### Clone Repository

```bash
git clone https://github.com/jc14-ai/Ligo.git
cd Ligo
```

### Install Dependencies

```bash
cd web
npm install
```

### Run Development Server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

---

## 🚀 Deploy Contract

Deploy the Soroban contract:

```bash
./scripts/deploy_ligo.sh
```

The deployment script automatically writes:

```text
NEXT_PUBLIC_CONTRACT_ID
```

to:

```text
web/.env.local
```

---

## 🌐 Network

**Network:** Stellar Testnet

**RPC Endpoint**

```text
https://soroban-testnet.stellar.org
```

---

## 👥 Team

### Jestaly Joseph Castillo

GitHub: https://github.com/jc14-ai

---

## 💡 Why Ligo?

Most blockchain governance platforms are generic DAOs.

Ligo is specifically designed for rural water cooperatives and community-owned utilities.

### Differentiators

#### Real Cooperative Structure

Admin → Operator → Member mirrors real-world cooperative governance.

#### Efficient Dividend Distribution

Uses a precision-scaled accumulator (`1e12`) that avoids iterating over every member.

#### Simple Ownership Model

```text
1 XLM = 1 WST
```

Easy for non-technical cooperative members to understand.

#### Full Transparency

Every revenue collection, expense, vote, and dividend payout is publicly auditable on Stellar.

---

## ⚠ Known Limitations

Current prototype uses XLM directly as the cooperative asset.

A production deployment would:

* Issue a dedicated SEP-41 Water Share Token (WST)
* Separate cooperative capital from XLM
* Improve treasury accounting

---

## 🔮 Future Roadmap

### SEP-24 Anchor Integration

Allow members to fund wallets using:

* GCash
* Bank transfers
* Other local payment methods

### PHP-Denominated Pricing

Integrate Stellar Reflector oracles to:

* Price fees in PHP
* Settle transactions in USDC

### Mobile-First PWA

Build an offline-capable mobile experience for barangay-level deployment.

### Mainnet Launch

Deploy production-ready cooperative infrastructure on Stellar Mainnet.

---

## 📜 License

MIT License

---

**Ligo — Transparent Community Water Ownership Powered by Stellar.**
