import type { Address, Hash } from "viem";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePublicClient, useReadContract } from "wagmi";
import {
  CONTRACT_ADDRESSES,
  CONTRACTS_CONFIGURED,
  DEPLOY_BLOCK,
  PROPOSAL_STATE,
  TARGET_CHAIN,
  quorumGovernorAbi,
  quorumTimelockAbi,
  type ProposalStateCode,
  type VoteSupportCode,
} from "@/contracts";
import { parseProposalDescription } from "@/lib/utils";

export interface ProposalSummary {
  proposalId: bigint;
  proposer: Address;
  targets: readonly Address[];
  values: readonly bigint[];
  signatures: readonly string[];
  calldatas: readonly `0x${string}`[];
  description: string;
  title: string;
  body: string;
  voteStart: bigint;
  voteEnd: bigint;
  snapshotBlock: bigint;
  deadlineBlock: bigint;
  state: ProposalStateCode;
  againstVotes: bigint;
  forVotes: bigint;
  abstainVotes: bigint;
  quorum: bigint;
  eta: bigint;
  createdTxHash: Hash;
  createdBlockNumber: bigint;
  createdTimestamp: bigint | null;
  queuedTxHash?: Hash;
  executedTxHash?: Hash;
  canceledTxHash?: Hash;
}

export interface UserVoteRecord {
  hasVoted: boolean;
  support?: VoteSupportCode;
  weight?: bigint;
  txHash?: Hash;
}

export const governanceKeys = {
  all: ["governance"] as const,
  proposals: () => [...governanceKeys.all, "proposals"] as const,
  proposal: (id: string) => [...governanceKeys.all, "proposal", id] as const,
  userVote: (id: string, account?: string) =>
    [...governanceKeys.all, "userVote", id, account ?? "anon"] as const,
  delegation: (account?: string) =>
    [...governanceKeys.all, "delegation", account ?? "anon"] as const,
};

/**
 * Fetches DAO-level governance parameters directly from Governor & Timelock contracts.
 */
export function useDaoParameters() {
  const proposalThreshold = useReadContract({
    address: CONTRACT_ADDRESSES.governor,
    abi: quorumGovernorAbi,
    functionName: "proposalThreshold",
    chainId: TARGET_CHAIN.id,
    query: { enabled: CONTRACTS_CONFIGURED },
  });

  const votingDelay = useReadContract({
    address: CONTRACT_ADDRESSES.governor,
    abi: quorumGovernorAbi,
    functionName: "votingDelay",
    chainId: TARGET_CHAIN.id,
    query: { enabled: CONTRACTS_CONFIGURED },
  });

  const votingPeriod = useReadContract({
    address: CONTRACT_ADDRESSES.governor,
    abi: quorumGovernorAbi,
    functionName: "votingPeriod",
    chainId: TARGET_CHAIN.id,
    query: { enabled: CONTRACTS_CONFIGURED },
  });

  const minDelay = useReadContract({
    address: CONTRACT_ADDRESSES.timelock,
    abi: quorumTimelockAbi,
    functionName: "getMinDelay",
    chainId: TARGET_CHAIN.id,
    query: { enabled: CONTRACTS_CONFIGURED },
  });

  return {
    proposalThreshold: proposalThreshold.data,
    votingDelay: votingDelay.data,
    votingPeriod: votingPeriod.data,
    timelockMinDelay: minDelay.data,
    isLoading:
      CONTRACTS_CONFIGURED &&
      (proposalThreshold.isLoading ||
        votingDelay.isLoading ||
        votingPeriod.isLoading ||
        minDelay.isLoading),
    isError:
      proposalThreshold.isError ||
      votingDelay.isError ||
      votingPeriod.isError ||
      minDelay.isError,
  };
}

/**
 * Reads all ProposalCreated logs directly via RPC (no indexer) and hydrates each
 * proposal's live state, votes, snapshot, deadline, quorum, and lifecycle tx hashes.
 */
export function useProposals() {
  const publicClient = usePublicClient({ chainId: TARGET_CHAIN.id });

  return useQuery<ProposalSummary[]>({
    queryKey: governanceKeys.proposals(),
    enabled: CONTRACTS_CONFIGURED && Boolean(publicClient),
    staleTime: 10_000,
    queryFn: async () => {
      if (!publicClient || !CONTRACTS_CONFIGURED) return [];

      const [createdLogs, queuedLogs, executedLogs, canceledLogs] = await Promise.all([
        publicClient.getContractEvents({
          address: CONTRACT_ADDRESSES.governor,
          abi: quorumGovernorAbi,
          eventName: "ProposalCreated",
          fromBlock: DEPLOY_BLOCK,
        }),
        publicClient.getContractEvents({
          address: CONTRACT_ADDRESSES.governor,
          abi: quorumGovernorAbi,
          eventName: "ProposalQueued",
          fromBlock: DEPLOY_BLOCK,
        }),
        publicClient.getContractEvents({
          address: CONTRACT_ADDRESSES.governor,
          abi: quorumGovernorAbi,
          eventName: "ProposalExecuted",
          fromBlock: DEPLOY_BLOCK,
        }),
        publicClient.getContractEvents({
          address: CONTRACT_ADDRESSES.governor,
          abi: quorumGovernorAbi,
          eventName: "ProposalCanceled",
          fromBlock: DEPLOY_BLOCK,
        }),
      ]);

      const queuedMap = new Map<string, Hash>();
      for (const log of queuedLogs) {
        if (log.args.proposalId !== undefined && log.transactionHash) {
          queuedMap.set(log.args.proposalId.toString(), log.transactionHash);
        }
      }
      const executedMap = new Map<string, Hash>();
      for (const log of executedLogs) {
        if (log.args.proposalId !== undefined && log.transactionHash) {
          executedMap.set(log.args.proposalId.toString(), log.transactionHash);
        }
      }
      const canceledMap = new Map<string, Hash>();
      for (const log of canceledLogs) {
        if (log.args.proposalId !== undefined && log.transactionHash) {
          canceledMap.set(log.args.proposalId.toString(), log.transactionHash);
        }
      }

      const proposals = await Promise.all(
        createdLogs.map(async (log): Promise<ProposalSummary> => {
          const args = log.args;
          const proposalId = args.proposalId!;
          const description = args.description ?? "";
          const { title, body } = parseProposalDescription(description);

          const [stateRaw, votesRaw, snapshotBlock, deadlineBlock, etaRaw, block] =
            await Promise.all([
              publicClient.readContract({
                address: CONTRACT_ADDRESSES.governor,
                abi: quorumGovernorAbi,
                functionName: "state",
                args: [proposalId],
              }),
              publicClient.readContract({
                address: CONTRACT_ADDRESSES.governor,
                abi: quorumGovernorAbi,
                functionName: "proposalVotes",
                args: [proposalId],
              }),
              publicClient.readContract({
                address: CONTRACT_ADDRESSES.governor,
                abi: quorumGovernorAbi,
                functionName: "proposalSnapshot",
                args: [proposalId],
              }),
              publicClient.readContract({
                address: CONTRACT_ADDRESSES.governor,
                abi: quorumGovernorAbi,
                functionName: "proposalDeadline",
                args: [proposalId],
              }),
              publicClient.readContract({
                address: CONTRACT_ADDRESSES.governor,
                abi: quorumGovernorAbi,
                functionName: "proposalEta",
                args: [proposalId],
              }),
              publicClient.getBlock({ blockNumber: log.blockNumber }).catch(() => null),
            ]);

          const currentBlock = await publicClient.getBlockNumber();
          // quorum(timepoint) requires a past block; fall back to currentBlock - 1n while Pending
          const quorumTimepoint =
            snapshotBlock < currentBlock ? snapshotBlock : currentBlock > 0n ? currentBlock - 1n : 0n;
          const quorum = await publicClient
            .readContract({
              address: CONTRACT_ADDRESSES.governor,
              abi: quorumGovernorAbi,
              functionName: "quorum",
              args: [quorumTimepoint],
            })
            .catch(() => 0n);

          const [againstVotes, forVotes, abstainVotes] = votesRaw;
          const state = Number(stateRaw) as ProposalStateCode;

          return {
            proposalId,
            proposer: args.proposer!,
            targets: args.targets ?? [],
            values: args.values ?? [],
            signatures: args.signatures ?? [],
            calldatas: args.calldatas ?? [],
            description,
            title,
            body,
            voteStart: args.voteStart ?? snapshotBlock,
            voteEnd: args.voteEnd ?? deadlineBlock,
            snapshotBlock,
            deadlineBlock,
            state: Object.values(PROPOSAL_STATE).includes(state)
              ? state
              : PROPOSAL_STATE.Pending,
            againstVotes,
            forVotes,
            abstainVotes,
            quorum,
            eta: etaRaw,
            createdTxHash: log.transactionHash,
            createdBlockNumber: log.blockNumber,
            createdTimestamp: block?.timestamp ?? null,
            queuedTxHash: queuedMap.get(proposalId.toString()),
            executedTxHash: executedMap.get(proposalId.toString()),
            canceledTxHash: canceledMap.get(proposalId.toString()),
          };
        })
      );

      return proposals.sort((a, b) =>
        b.createdBlockNumber > a.createdBlockNumber ? 1 : -1
      );
    },
  });
}

/**
 * Fetches a single proposal's live state by ID from the proposals query cache/fetch.
 */
export function useProposal(proposalIdStr: string | undefined) {
  const query = useProposals();
  const proposal = proposalIdStr
    ? query.data?.find((p) => p.proposalId.toString() === proposalIdStr)
    : undefined;

  return {
    proposal,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Checks whether the connected account has voted on a proposal and resolves their choice from VoteCast logs.
 */
export function useUserVote(proposalId: bigint | undefined, account: Address | undefined) {
  const publicClient = usePublicClient({ chainId: TARGET_CHAIN.id });

  return useQuery<UserVoteRecord>({
    queryKey: governanceKeys.userVote(proposalId?.toString() ?? "", account),
    enabled:
      CONTRACTS_CONFIGURED &&
      Boolean(publicClient) &&
      proposalId !== undefined &&
      Boolean(account),
    queryFn: async () => {
      if (!publicClient || proposalId === undefined || !account) {
        return { hasVoted: false };
      }

      const voted = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.governor,
        abi: quorumGovernorAbi,
        functionName: "hasVoted",
        args: [proposalId, account],
      });

      if (!voted) {
        return { hasVoted: false };
      }

      const logs = await publicClient.getContractEvents({
        address: CONTRACT_ADDRESSES.governor,
        abi: quorumGovernorAbi,
        eventName: "VoteCast",
        args: { voter: account },
        fromBlock: DEPLOY_BLOCK,
      });

      const match = logs.find((l) => l.args.proposalId === proposalId);
      return {
        hasVoted: true,
        support:
          match?.args.support !== undefined
            ? (Number(match.args.support) as VoteSupportCode)
            : undefined,
        weight: match?.args.weight,
        txHash: match?.transactionHash,
      };
    },
  });
}

export function useInvalidateGovernance() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: governanceKeys.all });
}
