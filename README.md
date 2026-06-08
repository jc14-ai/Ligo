Project Name
Ligo

One-Line Description
A community-owned water cooperative platform on Stellar that lets rural households pool capital via Water Share Tokens, vote on infrastructure decisions, and automatically receive dividend payouts from water service fee revenue — all on-chain.

Track
Track 5 — Social Impact (or Track 2 — Financial Inclusion & Everyday Payments, both fit well)

Problem It Solves
Rural water cooperatives in the Philippines suffer from opaque fund management, elite capture of dues, and chronic underinvestment in pipeline maintenance. Households pay water service fees that silently disappear into poorly audited treasuries. Ligo puts the entire cooperative lifecycle — capital raising, fee collection, expense disbursement, and dividend distribution — on the Stellar public ledger, so every peso and every vote is verifiable by anyone with a phone and a browser.

How It Uses Stellar
Primitive	How Ligo uses it
Soroban smart contract (LigoContract)	Core business logic: share issuance (buy_shares), revenue recording (record_revenue), expense disbursement (record_expense), and dividend accumulation with a precision-scaled per-share accumulator
Stellar token / SAC (token::Client)	XLM (or any SEP-41 token) is transferred in/out of the contract for capital flows — no off-chain escrow
Freighter wallet	User authentication and transaction signing; dynamic import to avoid SSR issues
Soroban RPC (soroban-testnet.stellar.org)	Simulation + submission of all contract calls; polling getTransaction for finality
Horizon REST API	Real-time XLM/USDC balance reads and trustline management
Friendbot	One-click testnet funding for new members
On-chain governance	create_proposal, vote — voting power is proportional to WST share balance, deadlines enforced by ledger timestamp
RBAC (Admin / Operator / Member)	Role checks in Soroban (require_admin, require_admin_or_operator) enforce who can record revenue vs. manage operators vs. vote
GitHub Repository
https://github.com/jc14-ai/Ligo (update with your actual public repo URL)

Network & Deployment
Network: Testnet
Live app URL: Runs locally — cd web && npm install && npm run dev
Contract IDs: Run ./scripts/deploy_ligo.sh to deploy; ID is written to web/.env.local as NEXT_PUBLIC_CONTRACT_ID
Team
Jestaly Joseph Castillo — @jc14-ai
Novelty Note
Ligo targets a specific underserved segment: rural water cooperatives (water service districts, barangay water associations) — not generic DAOs. Key differentiators:

Domain-specific roles (Admin → Operator → Member) mirror real-world cooperative bylaws, not generic multisig.
The dividend accumulator uses a precision-scaled per-share model (1e12 scale factor) that correctly handles contributions arriving at different times without requiring iteration over all members.
The "Water Share Token" framing makes equity ownership legible to non-crypto users: 1 XLM = 1 WST, intuitive for cooperative members who already understand share-based membership dues.
Anything Else
Known limitations: Currently uses XLM directly as the cooperative token; a production deployment would issue a custom SEP-41 token (e.g., WST) with a dedicated issuer account so XLM can be kept separate from cooperative capital.
What's next: SEP-24 anchor integration so members can top-up via GCash/bank transfer; Reflector price oracle to denominate fees in PHP while settling in USDC; mobile-first PWA for barangay-level rollout.