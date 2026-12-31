import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useAccount, useBlockNumber } from "wagmi";
import {
  ArrowRight,
  Plus,
  Search,
  Inbox,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import {
  CONTRACTS_CONFIGURED,
  PROPOSAL_STATE,
  PROPOSAL_STATE_LABELS,
  TARGET_CHAIN,
} from "@/contracts";
import { useDaoParameters, useProposals } from "@/hooks/useGovernanceData";
import { useVotingPower } from "@/hooks/useVotingPower";
import { useUIStore, type ProposalFilter, type ProposalSort } from "@/store/uiStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Skeleton } from "@/components/ui/fields";
import { StateBadge } from "@/components/StateBadge";
import { QuorumBar } from "@/components/QuorumBar";
import {
  cn,
  estimateBlocksDuration,
  formatCompactToken,
  formatToken,
  shortAddress,
  shortProposalId,
} from "@/lib/utils";

const FILTERS: ProposalFilter[] = [
  "All",
  "Active",
  "Pending",
  "Succeeded",
  "Queued",
  "Executed",
  "Defeated",
  "Canceled",
];

const EMPTY_PROPOSALS: never[] = [];

export function DashboardPage() {
  const { address, isConnected } = useAccount();
  const {
    proposalFilter,
    proposalSort,
    searchQuery,
    setProposalFilter,
    setProposalSort,
    setSearchQuery,
    setWalletModalOpen,
  } = useUIStore();

  const proposalsQuery = useProposals();
  const daoParams = useDaoParameters();
  const power = useVotingPower(address);
  const { data: currentBlock } = useBlockNumber({
    chainId: TARGET_CHAIN.id,
    watch: true,
    query: { enabled: CONTRACTS_CONFIGURED },
  });

  const proposals = proposalsQuery.data ?? EMPTY_PROPOSALS;

  const activeCount = useMemo(
    () => proposals.filter((p) => p.state === PROPOSAL_STATE.Active).length,
    [proposals]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = proposals.filter((p) => {
      const label = PROPOSAL_STATE_LABELS[p.state];
      if (proposalFilter !== "All" && label !== proposalFilter) return false;
      if (q) {
        return (
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.proposer.toLowerCase().includes(q) ||
          p.proposalId.toString().includes(q)
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (proposalSort === "newest") {
        return b.createdBlockNumber > a.createdBlockNumber ? 1 : -1;
      }
      if (proposalSort === "deadline_asc") {
        return a.deadlineBlock > b.deadlineBlock ? 1 : -1;
      }
      return b.deadlineBlock > a.deadlineBlock ? 1 : -1;
    });
  }, [proposals, proposalFilter, proposalSort, searchQuery]);

  const delegationStatusLabel = !isConnected
    ? "Not connected"
    : power.isLoading
      ? "Loading…"
      : power.isSelfDelegated
        ? "Self-delegated"
        : power.isUndelegated
          ? "Undelegated"
          : `Delegated to ${shortAddress(power.currentDelegate)}`;

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            Governance Proposals
          </h1>
          <p className="text-sm text-muted-foreground">
            Live quorum attainment and token-weighted execution on Sepolia.
          </p>
        </div>
        <Button asChild size="sm" className="self-start sm:self-auto">
          <Link to="/create">
            <Plus className="h-4 w-4" />
            New proposal
          </Link>
        </Button>
      </div>

      {/* Summary cards (3 strict KPIs from spec) */}
      <section aria-label="Governance summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex flex-col justify-between gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Active proposals</span>
            {proposalsQuery.isLoading ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold tabular-nums tracking-tight">
                  {activeCount}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  of {proposals.length} total
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex flex-col justify-between gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Your voting power</span>
            {!isConnected ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">Wallet disconnected</span>
                <button
                  type="button"
                  onClick={() => setWalletModalOpen(true)}
                  className="text-xs font-medium text-foreground underline underline-offset-4 cursor-pointer"
                >
                  Connect
                </button>
              </div>
            ) : power.isLoading ? (
              <Skeleton className="h-7 w-28" />
            ) : (
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold tabular-nums tracking-tight font-mono">
                  {formatCompactToken(power.effectiveVotes)}
                </span>
                <span className="text-xs text-muted-foreground font-mono">
                  {power.symbol}
                  {daoParams.proposalThreshold !== undefined &&
                    ` · threshold ${formatCompactToken(daoParams.proposalThreshold)}`}
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Delegation status</span>
              {isConnected && (
                <Link
                  to="/delegation"
                  className="text-xs font-medium text-foreground hover:underline underline-offset-4"
                >
                  Manage
                </Link>
              )}
            </div>
            {power.isLoading ? (
              <Skeleton className="h-7 w-32" />
            ) : (
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={cn(
                    "text-base font-semibold tracking-tight truncate",
                    !isConnected && "text-muted-foreground font-normal text-sm",
                    isConnected && power.isUndelegated && "text-status-pending"
                  )}
                >
                  {delegationStatusLabel}
                </span>
                {isConnected && power.delegatedIn.length > 0 && (
                  <span className="text-[11px] font-mono text-vote-for shrink-0">
                    +{power.delegatedIn.length} in
                  </span>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Filter / Search / Sort bar */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Filter proposals by state">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={proposalFilter === f}
                onClick={() => setProposalFilter(f)}
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer",
                  proposalFilter === f
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title or ID…"
                aria-label="Search proposals"
                className="pl-8 h-8 text-xs"
              />
            </div>

            <select
              aria-label="Sort proposals"
              value={proposalSort}
              onChange={(e) => setProposalSort(e.target.value as ProposalSort)}
              className="h-8 rounded-md border border-input bg-card px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 cursor-pointer"
            >
              <option value="deadline_asc">Deadline (soonest)</option>
              <option value="deadline_desc">Deadline (latest)</option>
              <option value="newest">Newest created</option>
            </select>
          </div>
        </div>

        {/* Proposal list ledger */}
        <Card className="overflow-hidden">
          {!CONTRACTS_CONFIGURED ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Inbox className="h-5 w-5" />
              </div>
              <div className="space-y-1 max-w-md">
                <h2 className="text-sm font-semibold">No DAO deployment configured</h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Deploy QuorumToken, QuorumTimelock, and QuorumGovernor to Sepolia, then populate{" "}
                  <code className="font-mono">VITE_*</code> addresses in{" "}
                  <code className="font-mono">.env</code> to stream live proposals here.
                </p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Button asChild variant="outline" size="sm">
                  <Link to="/create">Preview proposal form</Link>
                </Button>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/delegation">Delegation view</Link>
                </Button>
              </div>
            </div>
          ) : proposalsQuery.isLoading ? (
            <div className="divide-y divide-border">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5">
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-5 w-2/3" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                  <Skeleton className="h-8 w-44" />
                </div>
              ))}
            </div>
          ) : proposalsQuery.isError ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-vote-against-soft text-vote-against">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1 max-w-md">
                <h2 className="text-sm font-semibold">Failed to load proposals from Sepolia</h2>
                <p className="text-xs text-muted-foreground">
                  {proposalsQuery.error instanceof Error
                    ? proposalsQuery.error.message
                    : "Check your RPC endpoint and deployed contract addresses."}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => proposalsQuery.refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Inbox className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-semibold">
                  {proposals.length === 0 ? "No proposals yet" : "No matching proposals"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {proposals.length === 0
                    ? "Create the first governance proposal to start the voting loop."
                    : "Adjust your state filter or search query."}
                </p>
              </div>
              {proposals.length === 0 ? (
                <Button asChild size="sm">
                  <Link to="/create">
                    <Plus className="h-3.5 w-3.5" />
                    Create proposal
                  </Link>
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setProposalFilter("All");
                    setSearchQuery("");
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-border" aria-label="Proposals list">
              {filtered.map((p) => {
                const blocksRemaining =
                  currentBlock !== undefined ? p.deadlineBlock - currentBlock : null;
                const deadlineText =
                  p.state === PROPOSAL_STATE.Active && blocksRemaining !== null && blocksRemaining > 0n
                    ? `Ends in ${estimateBlocksDuration(blocksRemaining)} (block #${p.deadlineBlock.toString()})`
                    : `Deadline block #${p.deadlineBlock.toString()}`;

                return (
                  <li key={p.proposalId.toString()}>
                    <Link
                      to={`/proposals/${p.proposalId.toString()}`}
                      className="group flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-muted/45 focus-visible:outline-none focus-visible:bg-muted/60"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <StateBadge state={p.state} />
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {shortProposalId(p.proposalId)}
                          </span>
                          <span className="text-[11px] text-muted-foreground">·</span>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {deadlineText}
                          </span>
                        </div>
                        <h2 className="text-[15px] font-semibold tracking-tight text-foreground group-hover:text-status-active transition-colors truncate">
                          {p.title}
                        </h2>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                          <span>
                            Proposer <span className="font-mono text-foreground/80">{shortAddress(p.proposer)}</span>
                          </span>
                          <span className="font-mono tabular-nums text-vote-for">
                            For {formatToken(p.forVotes, 18, 0)}
                          </span>
                          <span className="font-mono tabular-nums text-vote-against">
                            Against {formatToken(p.againstVotes, 18, 0)}
                          </span>
                          <span className="font-mono tabular-nums text-vote-abstain">
                            Abstain {formatToken(p.abstainVotes, 18, 0)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <QuorumBar
                          forVotes={p.forVotes}
                          abstainVotes={p.abstainVotes}
                          quorumThreshold={p.quorum}
                          symbol={power.symbol}
                          compact
                        />
                        <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground hidden sm:block" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
