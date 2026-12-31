import type { Address } from "viem";
import { useQuery } from "@tanstack/react-query";
import { usePublicClient, useReadContract } from "wagmi";
import {
  CONTRACT_ADDRESSES,
  CONTRACTS_CONFIGURED,
  DEPLOY_BLOCK,
  TARGET_CHAIN,
  ZERO_ADDRESS,
  quorumTokenAbi,
} from "@/contracts";
import { governanceKeys } from "./useGovernanceData";

export interface DelegatedInEntry {
  delegator: Address;
  balance: bigint;
}

export interface VotingPowerBreakdown {
  /** Raw token balanceOf(address) */
  tokenBalance: bigint;
  /** Effective voting power directly from contract getVotes(address) */
  effectiveVotes: bigint;
  /** Current delegate target from delegates(address) */
  currentDelegate: Address;
  /** True when user delegated to themselves */
  isSelfDelegated: boolean;
  /** True when user has not delegated to anyone (address(0)) */
  isUndelegated: boolean;
  /** Portion of own tokens retained (own balance if self-delegated, else 0) */
  ownContribution: bigint;
  /** Portion of own tokens delegated out to someone else */
  delegatedOut: bigint;
  /** Sum of balances currently delegated in by other accounts */
  delegatedInTotal: bigint;
  /** List of active delegators pointing to this account */
  delegatedIn: DelegatedInEntry[];
}

/**
 * Reads balanceOf, getVotes (canonical effective power), delegates, and active
 * delegated-in entries derived from DelegateChanged logs.
 *
 * NOTE: effectiveVotes ALWAYS comes straight from getVotes(address) on-chain.
 */
export function useVotingPower(account: Address | undefined, snapshotBlock?: bigint) {
  const publicClient = usePublicClient({ chainId: TARGET_CHAIN.id });

  const balanceRead = useReadContract({
    address: CONTRACT_ADDRESSES.token,
    abi: quorumTokenAbi,
    functionName: "balanceOf",
    args: account ? [account] : undefined,
    chainId: TARGET_CHAIN.id,
    query: { enabled: CONTRACTS_CONFIGURED && Boolean(account) },
  });

  const votesRead = useReadContract({
    address: CONTRACT_ADDRESSES.token,
    abi: quorumTokenAbi,
    functionName: "getVotes",
    args: account ? [account] : undefined,
    chainId: TARGET_CHAIN.id,
    query: { enabled: CONTRACTS_CONFIGURED && Boolean(account) },
  });

  const pastVotesRead = useReadContract({
    address: CONTRACT_ADDRESSES.token,
    abi: quorumTokenAbi,
    functionName: "getPastVotes",
    args:
      account && snapshotBlock !== undefined ? [account, snapshotBlock] : undefined,
    chainId: TARGET_CHAIN.id,
    query: {
      enabled:
        CONTRACTS_CONFIGURED && Boolean(account) && snapshotBlock !== undefined,
    },
  });

  const delegateRead = useReadContract({
    address: CONTRACT_ADDRESSES.token,
    abi: quorumTokenAbi,
    functionName: "delegates",
    args: account ? [account] : undefined,
    chainId: TARGET_CHAIN.id,
    query: { enabled: CONTRACTS_CONFIGURED && Boolean(account) },
  });

  const symbolRead = useReadContract({
    address: CONTRACT_ADDRESSES.token,
    abi: quorumTokenAbi,
    functionName: "symbol",
    chainId: TARGET_CHAIN.id,
    query: { enabled: CONTRACTS_CONFIGURED },
  });

  const totalSupplyRead = useReadContract({
    address: CONTRACT_ADDRESSES.token,
    abi: quorumTokenAbi,
    functionName: "totalSupply",
    chainId: TARGET_CHAIN.id,
    query: { enabled: CONTRACTS_CONFIGURED },
  });

  const delegatedInQuery = useQuery<DelegatedInEntry[]>({
    queryKey: governanceKeys.delegation(account),
    enabled: CONTRACTS_CONFIGURED && Boolean(publicClient) && Boolean(account),
    staleTime: 15_000,
    queryFn: async () => {
      if (!publicClient || !account) return [];
      const logs = await publicClient.getContractEvents({
        address: CONTRACT_ADDRESSES.token,
        abi: quorumTokenAbi,
        eventName: "DelegateChanged",
        args: { toDelegate: account },
        fromBlock: DEPLOY_BLOCK,
      });

      const candidates = Array.from(
        new Set(
          logs
            .map((l) => l.args.delegator)
            .filter(
              (d): d is Address =>
                Boolean(d) && d!.toLowerCase() !== account.toLowerCase()
            )
        )
      );

      const entries = await Promise.all(
        candidates.map(async (delegator): Promise<DelegatedInEntry | null> => {
          const [activeDelegate, bal] = await Promise.all([
            publicClient.readContract({
              address: CONTRACT_ADDRESSES.token,
              abi: quorumTokenAbi,
              functionName: "delegates",
              args: [delegator],
            }),
            publicClient.readContract({
              address: CONTRACT_ADDRESSES.token,
              abi: quorumTokenAbi,
              functionName: "balanceOf",
              args: [delegator],
            }),
          ]);
          if (activeDelegate.toLowerCase() !== account.toLowerCase()) {
            return null;
          }
          return { delegator, balance: bal };
        })
      );

      return entries
        .filter((e): e is DelegatedInEntry => e !== null && e.balance > 0n)
        .sort((a, b) => (b.balance > a.balance ? 1 : -1));
    },
  });

  const tokenBalance = balanceRead.data ?? 0n;
  const effectiveVotes = votesRead.data ?? 0n;
  const currentDelegate = (delegateRead.data ?? ZERO_ADDRESS) as Address;
  const isSelfDelegated =
    Boolean(account) && currentDelegate.toLowerCase() === account!.toLowerCase();
  const isUndelegated = currentDelegate.toLowerCase() === ZERO_ADDRESS;

  const ownContribution = isSelfDelegated ? tokenBalance : 0n;
  const delegatedOut = !isSelfDelegated && !isUndelegated ? tokenBalance : 0n;
  const delegatedIn = delegatedInQuery.data ?? [];
  const delegatedInTotal = delegatedIn.reduce((sum, e) => sum + e.balance, 0n);

  const breakdown: VotingPowerBreakdown = {
    tokenBalance,
    effectiveVotes,
    currentDelegate,
    isSelfDelegated,
    isUndelegated,
    ownContribution,
    delegatedOut,
    delegatedInTotal,
    delegatedIn,
  };

  return {
    ...breakdown,
    pastVotes: pastVotesRead.data,
    symbol: symbolRead.data ?? "QRM",
    totalSupply: totalSupplyRead.data,
    isLoading:
      CONTRACTS_CONFIGURED &&
      Boolean(account) &&
      (balanceRead.isLoading || votesRead.isLoading || delegateRead.isLoading),
    isDelegatedInLoading: delegatedInQuery.isLoading,
    isError: balanceRead.isError || votesRead.isError || delegateRead.isError,
    refetchAll: async () => {
      await Promise.all([
        balanceRead.refetch(),
        votesRead.refetch(),
        delegateRead.refetch(),
        pastVotesRead.refetch(),
        delegatedInQuery.refetch(),
      ]);
    },
  };
}
