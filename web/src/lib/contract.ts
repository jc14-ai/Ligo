import {
  Contract,
  TransactionBuilder,
  BASE_FEE,
  Account,
  rpc,
  nativeToScVal,
  scValToNative,
} from '@stellar/stellar-sdk';
import { server, NETWORK_PASSPHRASE, CONTRACT_ID } from './stellar';

const READ_SOURCE = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

export interface CoopStats {
  totalShares: number;
  totalRevenue: number;
  totalExpenses: number;
  proposalsCount: number;
  accumulatedDividendPerShare: number;
}

export interface Proposal {
  id: number;
  creator: string;
  title: string;
  description: string;
  yesVotes: number;
  noVotes: number;
  deadline: number;
  executed: boolean;
}

export function contractConfigured(): boolean {
  return Boolean(CONTRACT_ID);
}

/** Helper to scale values down from contract's i128 representation */
const scaleAmount = (val: bigint) => Number(val);

/** Read global cooperative stats via simulation */
export async function readCoopStats(): Promise<CoopStats> {
  const contract = new Contract(CONTRACT_ID);
  const source = new Account(READ_SOURCE, '0');

  const tx = new TransactionBuilder(source, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call('get_stats'))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) {
    throw new Error('Could not read coop stats. Is it deployed and initialised?');
  }

  const stats = scValToNative(sim.result.retval) as {
    total_shares: bigint;
    total_revenue: bigint;
    total_expenses: bigint;
    proposals_count: number | bigint;
    accumulated_dividend_per_share: bigint;
  };

  return {
    totalShares: scaleAmount(stats.total_shares),
    totalRevenue: scaleAmount(stats.total_revenue),
    totalExpenses: scaleAmount(stats.total_expenses),
    proposalsCount: Number(stats.proposals_count),
    accumulatedDividendPerShare: scaleAmount(stats.accumulated_dividend_per_share),
  };
}

/** Read user shares */
export async function readUserShares(user: string): Promise<number> {
  const contract = new Contract(CONTRACT_ID);
  const source = new Account(READ_SOURCE, '0');

  const tx = new TransactionBuilder(source, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call('get_shares', nativeToScVal(user, { type: 'address' })))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) {
    return 0;
  }

  return scaleAmount(scValToNative(sim.result.retval) as bigint);
}

/** Read user claimable dividends */
export async function readClaimableDividends(user: string): Promise<number> {
  const contract = new Contract(CONTRACT_ID);
  const source = new Account(READ_SOURCE, '0');

  const tx = new TransactionBuilder(source, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call('get_claimable_dividends', nativeToScVal(user, { type: 'address' })))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) {
    return 0;
  }

  return scaleAmount(scValToNative(sim.result.retval) as bigint);
}

/** Read a single proposal by ID */
export async function readProposal(proposalId: number): Promise<Proposal> {
  const contract = new Contract(CONTRACT_ID);
  const source = new Account(READ_SOURCE, '0');

  const tx = new TransactionBuilder(source, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call('get_proposal', nativeToScVal(proposalId, { type: 'u32' })))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) {
    throw new Error(`Proposal ${proposalId} not found`);
  }

  const p = scValToNative(sim.result.retval) as {
    id: number | bigint;
    creator: string;
    title: string;
    description: string;
    yes_votes: bigint;
    no_votes: bigint;
    deadline: bigint;
    executed: boolean;
  };

  return {
    id: Number(p.id),
    creator: p.creator,
    title: p.title,
    description: p.description,
    yesVotes: scaleAmount(p.yes_votes),
    noVotes: scaleAmount(p.no_votes),
    deadline: Number(p.deadline),
    executed: p.executed,
  };
}

/** Fetch all proposals helper */
export async function readAllProposals(count: number): Promise<Proposal[]> {
  const proposals: Proposal[] = [];
  for (let i = 1; i <= count; i++) {
    try {
      const p = await readProposal(i);
      proposals.push(p);
    } catch (err) {
      console.error(err);
    }
  }
  return proposals;
}

/** Build XDR for buy_shares */
export async function buildBuySharesXDR(buyer: string, amount: number): Promise<string> {
  const contract = new Contract(CONTRACT_ID);
  const account = await server.getAccount(buyer);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        'buy_shares',
        nativeToScVal(buyer, { type: 'address' }),
        nativeToScVal(BigInt(Math.trunc(amount)), { type: 'i128' }),
      ),
    )
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) {
    throw new Error('Simulation failed. Check if you have enough XLM.');
  }

  return rpc.assembleTransaction(tx, sim).build().toXDR();
}

/** Build XDR for record_revenue */
export async function buildRecordRevenueXDR(sender: string, amount: number): Promise<string> {
  const contract = new Contract(CONTRACT_ID);
  const account = await server.getAccount(sender);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        'record_revenue',
        nativeToScVal(sender, { type: 'address' }),
        nativeToScVal(BigInt(Math.trunc(amount)), { type: 'i128' }),
      ),
    )
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) {
    throw new Error('Simulation failed. Check balance.');
  }

  return rpc.assembleTransaction(tx, sim).build().toXDR();
}

/** Build XDR for claim_dividends */
export async function buildClaimDividendsXDR(user: string): Promise<string> {
  const contract = new Contract(CONTRACT_ID);
  const account = await server.getAccount(user);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call('claim_dividends', nativeToScVal(user, { type: 'address' })),
    )
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) {
    throw new Error('Simulation failed. Do you have claimable dividends?');
  }

  return rpc.assembleTransaction(tx, sim).build().toXDR();
}

/** Build XDR for create_proposal (Admin-only) */
export async function buildCreateProposalXDR(
  creator: string,
  title: string,
  description: string,
  durationSeconds: number,
): Promise<string> {
  const contract = new Contract(CONTRACT_ID);
  const account = await server.getAccount(creator);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        'create_proposal',
        nativeToScVal(creator, { type: 'address' }),
        nativeToScVal(title, { type: 'string' }),
        nativeToScVal(description, { type: 'string' }),
        nativeToScVal(BigInt(durationSeconds), { type: 'u64' }),
      ),
    )
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) {
    throw new Error('Simulation failed. Only Admin can create proposals.');
  }

  return rpc.assembleTransaction(tx, sim).build().toXDR();
}

/** Build XDR for vote */
export async function buildVoteXDR(
  voter: string,
  proposalId: number,
  approve: boolean,
): Promise<string> {
  const contract = new Contract(CONTRACT_ID);
  const account = await server.getAccount(voter);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        'vote',
        nativeToScVal(voter, { type: 'address' }),
        nativeToScVal(proposalId, { type: 'u32' }),
        nativeToScVal(approve, { type: 'bool' }),
      ),
    )
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) {
    throw new Error('Simulation failed. Have you already voted or do you hold 0 shares?');
  }

  return rpc.assembleTransaction(tx, sim).build().toXDR();
}

// ---------------------------------------------------------------------------
// RBAC helpers
// ---------------------------------------------------------------------------

/** Read the contract admin address (read-only simulation) */
export async function readAdminAddress(): Promise<string | null> {
  try {
    const contract = new Contract(CONTRACT_ID);
    const source = new Account(READ_SOURCE, '0');

    const tx = new TransactionBuilder(source, {
      fee: BASE_FEE,
      networkPassphrase: NETWORK_PASSPHRASE,
    })
      .addOperation(contract.call('get_admin'))
      .setTimeout(30)
      .build();

    const sim = await server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) return null;

    return scValToNative(sim.result.retval) as string;
  } catch {
    return null;
  }
}

/** Check whether an address is a registered Operator */
export async function readIsOperator(address: string): Promise<boolean> {
  try {
    const contract = new Contract(CONTRACT_ID);
    const source = new Account(READ_SOURCE, '0');

    const tx = new TransactionBuilder(source, {
      fee: BASE_FEE,
      networkPassphrase: NETWORK_PASSPHRASE,
    })
      .addOperation(
        contract.call('is_operator', nativeToScVal(address, { type: 'address' })),
      )
      .setTimeout(30)
      .build();

    const sim = await server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) return false;

    return scValToNative(sim.result.retval) as boolean;
  } catch {
    return false;
  }
}

/** Read all registered operator addresses */
export async function readOperators(): Promise<string[]> {
  try {
    const contract = new Contract(CONTRACT_ID);
    const source = new Account(READ_SOURCE, '0');

    const tx = new TransactionBuilder(source, {
      fee: BASE_FEE,
      networkPassphrase: NETWORK_PASSPHRASE,
    })
      .addOperation(contract.call('get_operators'))
      .setTimeout(30)
      .build();

    const sim = await server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) return [];

    return (scValToNative(sim.result.retval) as string[]) ?? [];
  } catch {
    return [];
  }
}

/** Build XDR for add_operator (Admin-only) */
export async function buildAddOperatorXDR(admin: string, operator: string): Promise<string> {
  const contract = new Contract(CONTRACT_ID);
  const account = await server.getAccount(admin);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        'add_operator',
        nativeToScVal(admin, { type: 'address' }),
        nativeToScVal(operator, { type: 'address' }),
      ),
    )
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) {
    throw new Error('Simulation failed. Only Admin can add operators.');
  }

  return rpc.assembleTransaction(tx, sim).build().toXDR();
}

/** Build XDR for remove_operator (Admin-only) */
export async function buildRemoveOperatorXDR(admin: string, operator: string): Promise<string> {
  const contract = new Contract(CONTRACT_ID);
  const account = await server.getAccount(admin);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        'remove_operator',
        nativeToScVal(admin, { type: 'address' }),
        nativeToScVal(operator, { type: 'address' }),
      ),
    )
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) {
    throw new Error('Simulation failed. Only Admin can remove operators.');
  }

  return rpc.assembleTransaction(tx, sim).build().toXDR();
}

/** Build XDR for record_expense (Admin-only) */
export async function buildRecordExpenseXDR(
  admin: string,
  recipient: string,
  amount: number,
): Promise<string> {
  const contract = new Contract(CONTRACT_ID);
  const account = await server.getAccount(admin);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        'record_expense',
        nativeToScVal(admin, { type: 'address' }),
        nativeToScVal(recipient, { type: 'address' }),
        nativeToScVal(BigInt(Math.trunc(amount)), { type: 'i128' }),
      ),
    )
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) {
    throw new Error('Simulation failed. Only Admin can record expenses.');
  }

  return rpc.assembleTransaction(tx, sim).build().toXDR();
}
