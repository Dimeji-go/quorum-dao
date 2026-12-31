import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  useAccount,
  useBlockNumber,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { formatEther, keccak256, stringToBytes } from "viem";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  AlertCircle,
  Clock,
  Play,
  Ban,
  ListChecks,
} from "lucide-react";
import {
  CONTRACT_ADDRESSES,
  CONTRACTS_CONFIGURED,
  PROPOSAL_STATE,
  TARGET_CHAIN,
  VOTE_SUPPORT,
  VOTE_SUPPORT_LABELS,
  explorerAddressUrl,
  explorerBlockUrl,
  explorerTxUrl,
  quorumGovernorAbi,
  type VoteSupportCode,
} from "@/contracts";
import {
  useDaoParameters,
  useInvalidateGovernance,
  useProposal,
  useUserVote,
} from "@/hooks/useGovernanceData";
import { useVotingPower } from "@/hooks/useVotingPower";
import { useTxToast } from "@/hooks/useTxToast";
import { useNowSeconds } from "@/hooks/useNowSeconds";
import { useUIStore } from "@/store/uiStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/fields";
import { Separator } from "@/components/ui/separator";
import { StateBadge } from "@/components/StateBadge";
import { QuorumBar } from "@/components/QuorumBar";
import { LifecycleTimeline } from "@/components/LifecycleTimeline";
import { VotingPowerCard } from "@/components/VotingPowerCard";
import {
  cn,
  estimateBlocksDuration,
  formatDurationSeconds,
  formatPercent,
  formatTimestamp,
  formatToken,
  shortAddress,
} from "@/lib/utils";
import { getReadableErrorMessage } from "@/lib/errors";

export function ProposalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { address, isConnected, chainId } = useAccount();
  const { setWalletModalOpen } = useUIStore();
  const invalidateGovernance = useInvalidateGovernance();

  const { proposal, isLoading, isError, error, refetch } = useProposal(id);
  const daoParams = useDaoParameters();
  const userVoteQuery = useUserVote(proposal?.proposalId, address);
  const power = useVotingPower(address, proposal?.snapshotBlock);

  const { data: currentBlock } = useBlockNumber({
    chainId: TARGET_CHAIN.id,
    watch: true,
    query: { enabled: CONTRACTS_CONFIGURED },
  });
  const nowSec = useNowSeconds();

  // Voting transaction
  const [selectedVote, setSelectedVote] = useState<VoteSupportCode | null>(null);
  const voteWrite = useWriteContract();
  const voteReceipt = useWaitForTransactionReceipt({ hash: voteWrite.data });
  useTxToast({
    hash: voteWrite.data,
    isConfirming: voteReceipt.isLoading,
    isConfirmed: voteReceipt.isSuccess,
    error: voteWrite.error || voteReceipt.error,
    actionLabel:
      selectedVote !== null
        ? `Vote ${VOTE_SUPPORT_LABELS[selectedVote]}`
        : "Vote",
    onConfirmed: () => {
      void invalidateGovernance();
      void userVoteQuery.refetch();
      setSelectedVote(null);
    },
  });

  // Execution lifecycle transaction (queue / execute / cancel)
  const [execAction, setExecAction] = useState<"Queue" | "Execute" | "Cancel">("Queue");
  const execWrite = useWriteContract();
  const execReceipt = useWaitForTransactionReceipt({ hash: execWrite.data });
  useTxToast({
    hash: execWrite.data,
    isConfirming: execReceipt.isLoading,
    isConfirmed: execReceipt.isSuccess,
    error: execWrite.error || execReceipt.error,
    actionLabel: `${execAction} proposal`,
    onConfirmed: () => {
      void invalidateGovernance();
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-9 w-3/4" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
          <div className="space-y-6">
            <Skeleton className="h-52 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <Card className="p-8 text-center space-y-3">
        <AlertCircle className="h-6 w-6 mx-auto text-vote-against" />
        <h1 className="text-base font-semibold">Unable to load proposal</h1>
        <p className="text-xs text-muted-foreground">
          {error instanceof Error ? error.message : "RPC read error."}
        </p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          Retry
        </Button>
      </Card>
    );
  }

  if (!proposal) {
    return (
      <Card className="p-10 text-center space-y-3">
        <h1 className="text-base font-semibold">Proposal not found</h1>
        <p className="text-xs text-muted-foreground">
          No <code className="font-mono">ProposalCreated</code> event matches ID{" "}
          <code className="font-mono break-all">{id}</code>.
        </p>
        <Button asChild variant="outline" size="sm">
          <Link to="/">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to proposals
          </Link>
        </Button>
      </Card>
    );
  }

  const totalVotes = proposal.forVotes + proposal.againstVotes + proposal.abstainVotes;
  const wrongNetwork = isConnected && chainId !== TARGET_CHAIN.id;
  const isActive = proposal.state === PROPOSAL_STATE.Active;
  const isSucceeded = proposal.state === PROPOSAL_STATE.Succeeded;
  const isQueued = proposal.state === PROPOSAL_STATE.Queued;
  const isPending = proposal.state === PROPOSAL_STATE.Pending;
  const isProposer =
    Boolean(address) && address!.toLowerCase() === proposal.proposer.toLowerCase();

  const snapshotPower = power.pastVotes ?? 0n;
  const hasVoted = userVoteQuery.data?.hasVoted === true;

  // Determine exact disabled reason for voting panel
  let voteDisabledReason: string | null = null;
  if (!isConnected) {
    voteDisabledReason = "Connect your wallet to cast a vote.";
  } else if (wrongNetwork) {
    voteDisabledReason = "Switch your wallet network to Sepolia.";
  } else if (!isActive) {
    voteDisabledReason = isPending
      ? `Voting opens at block #${proposal.snapshotBlock.toString()}.`
      : "Voting is closed for this proposal.";
  } else if (hasVoted) {
    voteDisabledReason = "You have already voted on this proposal.";
  } else if (power.pastVotes !== undefined && power.pastVotes === 0n) {
    voteDisabledReason = `You had 0 ${power.symbol} voting power at snapshot block #${proposal.snapshotBlock.toString()}.`;
  }

  const descriptionHash = keccak256(stringToBytes(proposal.description));
  const etaSec = Number(proposal.eta);
  const timelockReady = isQueued && etaSec > 0 && nowSec >= etaSec;
  const remainingTimelockSec = etaSec > nowSec ? etaSec - nowSec : 0;

  const canCancel =
    isProposer && (isPending || isActive) && !wrongNetwork && isConnected;

  const handleVote = (support: VoteSupportCode) => {
    setSelectedVote(support);
    voteWrite.writeContract({
      address: CONTRACT_ADDRESSES.governor,
      abi: quorumGovernorAbi,
      functionName: "castVote",
      args: [proposal.proposalId, support],
      chainId: TARGET_CHAIN.id,
    });
  };

  const handleQueue = () => {
    setExecAction("Queue");
    execWrite.writeContract({
      address: CONTRACT_ADDRESSES.governor,
      abi: quorumGovernorAbi,
      functionName: "queue",
      args: [
        [...proposal.targets],
        [...proposal.values],
        [...proposal.calldatas],
        descriptionHash,
      ],
      chainId: TARGET_CHAIN.id,
    });
  };

  const handleExecute = () => {
    setExecAction("Execute");
    execWrite.writeContract({
      address: CONTRACT_ADDRESSES.governor,
      abi: quorumGovernorAbi,
      functionName: "execute",
      args: [
        [...proposal.targets],
        [...proposal.values],
        [...proposal.calldatas],
        descriptionHash,
      ],
      chainId: TARGET_CHAIN.id,
    });
  };

  const handleCancel = () => {
    setExecAction("Cancel");
    execWrite.writeContract({
      address: CONTRACT_ADDRESSES.governor,
      abi: quorumGovernorAbi,
      functionName: "cancel",
      args: [
        [...proposal.targets],
        [...proposal.values],
        [...proposal.calldatas],
        descriptionHash,
      ],
      chainId: TARGET_CHAIN.id,
    });
  };

  const isVoteBusy = voteWrite.isPending || voteReceipt.isLoading;
  const isExecBusy = execWrite.isPending || execReceipt.isLoading;

  return (
    <div className="space-y-6">
      {/* Breadcrumb & title header */}
      <div className="space-y-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All proposals
        </Link>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <StateBadge state={proposal.state} />
            <span className="font-mono text-xs text-muted-foreground">
              ID {proposal.proposalId.toString().slice(0, 12)}…
            </span>
            <a
              href={explorerTxUrl(proposal.createdTxHash)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-xs text-status-active hover:underline"
            >
              Proposal tx <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            {proposal.title}
          </h1>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>
              Proposed by{" "}
              <a
                href={explorerAddressUrl(proposal.proposer)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-foreground hover:underline"
              >
                {shortAddress(proposal.proposer)}
              </a>
            </span>
            {proposal.createdTimestamp && (
              <span>{formatTimestamp(proposal.createdTimestamp)}</span>
            )}
            <span>
              Snapshot{" "}
              <a
                href={explorerBlockUrl(proposal.snapshotBlock)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-foreground hover:underline"
              >
                #{proposal.snapshotBlock.toString()}
              </a>
            </span>
            <span>
              Deadline{" "}
              <a
                href={explorerBlockUrl(proposal.deadlineBlock)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-foreground hover:underline"
              >
                #{proposal.deadlineBlock.toString()}
              </a>
              {isActive && currentBlock !== undefined && proposal.deadlineBlock > currentBlock && (
                <span className="ml-1 text-status-active font-medium">
                  ({estimateBlocksDuration(proposal.deadlineBlock - currentBlock)} left)
                </span>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left column: Quorum centerpiece, Vote breakdown, Body & Calldata */}
        <div className="lg:col-span-2 space-y-6">
          {/* Centerpiece Quorum Card */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Quorum attainment</CardTitle>
                <span className="text-[11px] font-mono text-muted-foreground">
                  quorum(#{proposal.snapshotBlock.toString()})
                </span>
              </div>
              <CardDescription>
                Updated live from on-chain <code className="font-mono">VoteCast</code> events and{" "}
                <code className="font-mono">proposalVotes()</code>.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <QuorumBar
                forVotes={proposal.forVotes}
                abstainVotes={proposal.abstainVotes}
                againstVotes={proposal.againstVotes}
                quorumThreshold={proposal.quorum}
                symbol={power.symbol}
              />
            </CardContent>
          </Card>

          {/* Vote breakdown */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Vote breakdown</CardTitle>
              <CardDescription className="tabular-nums">
                {formatToken(totalVotes)} total {power.symbol} cast
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {(
                [
                  { label: "For", votes: proposal.forVotes, color: "bg-vote-for", text: "text-vote-for" },
                  {
                    label: "Against",
                    votes: proposal.againstVotes,
                    color: "bg-vote-against",
                    text: "text-vote-against",
                  },
                  {
                    label: "Abstain",
                    votes: proposal.abstainVotes,
                    color: "bg-vote-abstain/75",
                    text: "text-vote-abstain",
                  },
                ] as const
              ).map((row) => {
                const pctStr = formatPercent(row.votes, totalVotes, 1);
                const widthPct = totalVotes > 0n ? Number((row.votes * 10_000n) / totalVotes) / 100 : 0;
                return (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className={cn("font-semibold", row.text)}>{row.label}</span>
                      <span className="font-mono tabular-nums text-foreground">
                        {formatToken(row.votes)} {power.symbol}{" "}
                        <span className="text-muted-foreground ml-1">({pctStr})</span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn("h-full transition-all duration-500 ease-out", row.color)}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Description & on-chain actions */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Proposal specification</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {proposal.body ? (
                <div className="proposal-prose">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{proposal.body}</ReactMarkdown>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  No additional description body was supplied with this proposal.
                </p>
              )}

              <Separator />

              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Executable Actions ({proposal.targets.length})
                </h3>
                {proposal.targets.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No target actions.</p>
                ) : (
                  <div className="space-y-2.5">
                    {proposal.targets.map((target, idx) => (
                      <div
                        key={`${target}-${idx}`}
                        className="rounded-md border border-border bg-muted/40 p-3.5 space-y-2 text-xs font-mono"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-sans font-semibold text-muted-foreground uppercase">
                            Action #{idx + 1}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            Value: {formatEther(proposal.values[idx] ?? 0n)} ETH
                          </span>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[10px] font-sans uppercase tracking-wider text-muted-foreground">
                            Target
                          </p>
                          <a
                            href={explorerAddressUrl(target)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-status-active hover:underline break-all"
                          >
                            {target}
                          </a>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[10px] font-sans uppercase tracking-wider text-muted-foreground">
                            Calldata
                          </p>
                          <p className="break-all rounded bg-card border border-border px-2.5 py-1.5 text-[11px] text-foreground">
                            {proposal.calldatas[idx] || "0x"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right column: Cast Vote, Execution tracking, Lifecycle timeline, Voting power */}
        <div className="space-y-6">
          {/* Voting Panel */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Cast your vote</CardTitle>
              <CardDescription>
                {hasVoted
                  ? "Your vote has been recorded on-chain."
                  : "Voting uses your delegated power at the proposal snapshot."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {hasVoted && (
                <div className="rounded-md border border-[#B4E0CE] bg-vote-for-soft p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-vote-for">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Voted{" "}
                    {userVoteQuery.data?.support !== undefined
                      ? VOTE_SUPPORT_LABELS[userVoteQuery.data.support]
                      : "on-chain"}
                  </div>
                  {userVoteQuery.data?.weight !== undefined && (
                    <p className="font-mono text-[11px] text-foreground tabular-nums">
                      Weight: {formatToken(userVoteQuery.data.weight)} {power.symbol}
                    </p>
                  )}
                  {userVoteQuery.data?.txHash && (
                    <a
                      href={explorerTxUrl(userVoteQuery.data.txHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-status-active hover:underline font-mono"
                    >
                      View vote tx <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2">
                <Button
                  variant="for"
                  disabled={Boolean(voteDisabledReason) || isVoteBusy}
                  onClick={() => handleVote(VOTE_SUPPORT.For)}
                  className="justify-between"
                >
                  <span>Vote For</span>
                  {isVoteBusy && selectedVote === VOTE_SUPPORT.For ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span className="font-mono text-[11px] opacity-85">
                      {isConnected ? `${formatToken(snapshotPower)} ${power.symbol}` : ""}
                    </span>
                  )}
                </Button>

                <Button
                  variant="against"
                  disabled={Boolean(voteDisabledReason) || isVoteBusy}
                  onClick={() => handleVote(VOTE_SUPPORT.Against)}
                  className="justify-between"
                >
                  <span>Vote Against</span>
                  {isVoteBusy && selectedVote === VOTE_SUPPORT.Against && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                </Button>

                <Button
                  variant="abstain"
                  disabled={Boolean(voteDisabledReason) || isVoteBusy}
                  onClick={() => handleVote(VOTE_SUPPORT.Abstain)}
                  className="justify-between"
                >
                  <span>Abstain</span>
                  {isVoteBusy && selectedVote === VOTE_SUPPORT.Abstain && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                </Button>
              </div>

              {!isConnected ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => setWalletModalOpen(true)}
                >
                  Connect wallet to vote
                </Button>
              ) : (
                voteDisabledReason &&
                !hasVoted && (
                  <p className="rounded-md bg-muted px-2.5 py-2 text-[11px] text-muted-foreground leading-relaxed">
                    {voteDisabledReason}
                  </p>
                )
              )}

              {(voteWrite.error || voteReceipt.error) && (
                <p className="rounded-md border border-[#EFC3C3] bg-vote-against-soft px-2.5 py-2 text-[11px] text-vote-against leading-relaxed">
                  {getReadableErrorMessage(voteWrite.error || voteReceipt.error)}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Execution Tracking Card */}
          {(isSucceeded || isQueued || proposal.state === PROPOSAL_STATE.Executed || canCancel) && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Execution tracking</CardTitle>
                <CardDescription>
                  Timelock governance actions driven by contract state.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {isSucceeded && (
                  <Button
                    className="w-full"
                    disabled={!isConnected || wrongNetwork || isExecBusy}
                    onClick={handleQueue}
                  >
                    {isExecBusy && execAction === "Queue" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ListChecks className="h-4 w-4" />
                    )}
                    Queue in Timelock
                  </Button>
                )}

                {isQueued && (
                  <div className="space-y-2.5">
                    <div className="rounded-md border border-border bg-muted/60 p-3 space-y-1 text-xs">
                      <div className="flex items-center gap-1.5 font-medium text-foreground">
                        <Clock className="h-3.5 w-3.5 text-status-active" />
                        {timelockReady ? "Ready to execute" : "Timelock active"}
                      </div>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {etaSec > 0 ? (
                          timelockReady ? (
                            `Eligible since ${formatTimestamp(etaSec)}`
                          ) : (
                            `Expected execution: ${formatTimestamp(etaSec)} (${formatDurationSeconds(remainingTimelockSec)} remaining)`
                          )
                        ) : (
                          `Timelock delay: ${daoParams.timelockMinDelay ? formatDurationSeconds(daoParams.timelockMinDelay) : "—"}`
                        )}
                      </p>
                    </div>
                    <Button
                      variant="for"
                      className="w-full"
                      disabled={!isConnected || wrongNetwork || !timelockReady || isExecBusy}
                      onClick={handleExecute}
                    >
                      {isExecBusy && execAction === "Execute" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                      Execute proposal
                    </Button>
                  </div>
                )}

                {proposal.state === PROPOSAL_STATE.Executed && proposal.executedTxHash && (
                  <a
                    href={explorerTxUrl(proposal.executedTxHash)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-md border border-[#B4E0CE] bg-vote-for-soft px-3 py-2 text-xs font-medium text-vote-for hover:opacity-90"
                  >
                    <span>Execution transaction</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}

                {canCancel && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-vote-against hover:text-vote-against"
                    disabled={isExecBusy}
                    onClick={handleCancel}
                  >
                    {isExecBusy && execAction === "Cancel" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Ban className="h-3.5 w-3.5" />
                    )}
                    Cancel proposal (proposer only)
                  </Button>
                )}

                {(execWrite.error || execReceipt.error) && (
                  <p className="rounded-md border border-[#EFC3C3] bg-vote-against-soft px-2.5 py-2 text-[11px] text-vote-against">
                    {getReadableErrorMessage(execWrite.error || execReceipt.error)}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Lifecycle Timeline */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Lifecycle</CardTitle>
            </CardHeader>
            <CardContent>
              <LifecycleTimeline
                proposal={proposal}
                timelockMinDelay={daoParams.timelockMinDelay}
                currentBlock={currentBlock}
              />
            </CardContent>
          </Card>

          {/* Voting power breakdown for connected wallet */}
          {isConnected && (
            <VotingPowerCard
              breakdown={power}
              symbol={power.symbol}
              isLoading={power.isLoading}
              snapshotBlock={proposal.snapshotBlock}
              snapshotVotes={power.pastVotes}
              title="Your voting power"
            />
          )}
        </div>
      </div>
    </div>
  );
}
