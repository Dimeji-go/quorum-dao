# QuorumDAO Contracts

OpenZeppelin v5 governance stack for a single Sepolia DAO deployment:

- `src/QuorumToken.sol` — ERC-20Votes token (`QRM`), 1,000,000 initial supply, standard transitive delegation.
- `src/QuorumTimelock.sol` — Separate `TimelockController`.
- `src/QuorumGovernor.sol` — `Governor` with `GovernorSettings`, `GovernorCountingSimple`, `GovernorVotes`, `GovernorVotesQuorumFraction`, and `GovernorTimelockControl`.

## Locked parameters
- **Voting delay:** 1 block
- **Voting period:** 7,200 blocks (~1 day on Ethereum / Sepolia)
- **Proposal threshold:** 1% of initial supply (10,000 QRM)
- **Quorum:** 4% of total supply at proposal snapshot block (configurable via `QUORUM_PERCENTAGE`)
- **Timelock delay:** 3,600s default (configurable via `TIMELOCK_DELAY_SECONDS`)

## Setup & Deploy to Sepolia

```bash
cd contracts
npm install
npm run compile
npm test
```

Set environment variables in `../.env`:

```env
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY
DEPLOYER_PRIVATE_KEY=0x...
ETHERSCAN_API_KEY=...
# Optional comma-separated addresses to receive 50,000 QRM each
TEST_ACCOUNTS=0x...,0x...
```

Then deploy:

```bash
npm run deploy:sepolia
```

The script automatically wires `PROPOSER_ROLE` and `CANCELLER_ROLE` to the Governor, revokes the deployer's timelock admin role, self-delegates the deployer's tokens, writes `src/contracts/deployment.json`, and prints the `VITE_*` env vars to paste into `.env`.
