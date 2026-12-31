# QuorumDAO

On-chain governance dApp for a single OpenZeppelin Governor v5 + TimelockController deployment on Sepolia.

Every screen serves the core governance loop:
**Connect wallet → Dashboard (live quorum indicator) → Proposal detail (vote + quorum + timeline) → Voting power breakdown → Delegate / revoke → Queue, timelock & execute.**

## Architecture

- **Contracts (`contracts/`):** `QuorumToken` (ERC-20Votes), `QuorumTimelock` (TimelockController), and `QuorumGovernor` (Governor v5 with `GovernorSettings`, `GovernorCountingSimple`, `GovernorVotes`, `GovernorVotesQuorumFraction`, `GovernorTimelockControl`).
- **Frozen ABIs (`src/contracts/`):** `token.ts`, `governor.ts`, `timelock.ts`, plus typed Sepolia addresses & enums (`index.ts`).
- **Frontend:** React 19 + TypeScript + Vite, `wagmi` + `viem`, TanStack Query (chain state) + Zustand (UI state), Tailwind v4 + Radix/shadcn-style primitives, `react-hook-form` + `zod`, `sonner` toasts, `react-markdown`.
- **No indexer:** direct RPC reads (`getContractEvents`, `state`, `proposalVotes`, `quorum`, `getVotes`) + live `useWatchContractEvent` subscriptions on `ProposalCreated`, `VoteCast`, `ProposalQueued`, `ProposalExecuted`, `ProposalCanceled`, `DelegateChanged`, and `DelegateVotesChanged`.

## Quick start

```bash
# 1. Install frontend deps
npm install

# 2. Configure env
cp .env.example .env

# 3. Run dev server
npm run dev
```

## Deploy contracts to Sepolia

See [contracts/README.md](contracts/README.md).

```bash
cd contracts
npm install
npm run compile
npm test
npm run deploy:sepolia
```

Paste the printed `VITE_TOKEN_ADDRESS`, `VITE_TIMELOCK_ADDRESS`, `VITE_GOVERNOR_ADDRESS`, and `VITE_DEPLOY_BLOCK` values into `.env`.

## Checks & tests

```bash
npm run build       # TypeScript check + production Vite bundle
npm test            # Vitest + Testing Library unit & component tests
npm run lint        # oxlint
npm run test:e2e    # Playwright E2E spec (requires: npx playwright install chromium)
```

## P1 (intentionally deferred per build spec)

- Discussion thread (local/mock)
- Turnout analytics on dashboard
- Delegation table view
- Calldata preview before submit
- Draft persistence for proposal creation
- In-app event notifications feed
- Subgraph indexing
