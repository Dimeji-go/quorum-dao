import { useQueryClient } from "@tanstack/react-query";
import { useWatchContractEvent } from "wagmi";
import { toast } from "sonner";
import {
  CONTRACT_ADDRESSES,
  CONTRACTS_CONFIGURED,
  TARGET_CHAIN,
  quorumGovernorAbi,
  quorumTokenAbi,
} from "@/contracts";
import { governanceKeys } from "./useGovernanceData";

/**
 * Subscribes to all governance & token delegation events for live quorum and tally updates.
 * Automatically invalidates TanStack Query caches so UI updates without manual refresh.
 */
export function useGovernanceEvents() {
  const queryClient = useQueryClient();

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: governanceKeys.all });
  };

  useWatchContractEvent({
    address: CONTRACT_ADDRESSES.governor,
    abi: quorumGovernorAbi,
    eventName: "ProposalCreated",
    chainId: TARGET_CHAIN.id,
    enabled: CONTRACTS_CONFIGURED,
    onLogs() {
      invalidateAll();
      toast.info("New proposal created on-chain");
    },
  });

  useWatchContractEvent({
    address: CONTRACT_ADDRESSES.governor,
    abi: quorumGovernorAbi,
    eventName: "VoteCast",
    chainId: TARGET_CHAIN.id,
    enabled: CONTRACTS_CONFIGURED,
    onLogs() {
      invalidateAll();
    },
  });

  useWatchContractEvent({
    address: CONTRACT_ADDRESSES.governor,
    abi: quorumGovernorAbi,
    eventName: "ProposalQueued",
    chainId: TARGET_CHAIN.id,
    enabled: CONTRACTS_CONFIGURED,
    onLogs() {
      invalidateAll();
      toast.info("Proposal queued in timelock");
    },
  });

  useWatchContractEvent({
    address: CONTRACT_ADDRESSES.governor,
    abi: quorumGovernorAbi,
    eventName: "ProposalExecuted",
    chainId: TARGET_CHAIN.id,
    enabled: CONTRACTS_CONFIGURED,
    onLogs() {
      invalidateAll();
      toast.success("Proposal executed on-chain");
    },
  });

  useWatchContractEvent({
    address: CONTRACT_ADDRESSES.governor,
    abi: quorumGovernorAbi,
    eventName: "ProposalCanceled",
    chainId: TARGET_CHAIN.id,
    enabled: CONTRACTS_CONFIGURED,
    onLogs() {
      invalidateAll();
      toast.info("Proposal canceled");
    },
  });

  useWatchContractEvent({
    address: CONTRACT_ADDRESSES.token,
    abi: quorumTokenAbi,
    eventName: "DelegateChanged",
    chainId: TARGET_CHAIN.id,
    enabled: CONTRACTS_CONFIGURED,
    onLogs() {
      invalidateAll();
    },
  });

  useWatchContractEvent({
    address: CONTRACT_ADDRESSES.token,
    abi: quorumTokenAbi,
    eventName: "DelegateVotesChanged",
    chainId: TARGET_CHAIN.id,
    enabled: CONTRACTS_CONFIGURED,
    onLogs() {
      invalidateAll();
    },
  });
}
