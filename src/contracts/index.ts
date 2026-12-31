import { type Address, isAddress } from "viem";
import { sepolia } from "viem/chains";
export { quorumTokenAbi } from "./abis/token";
export { quorumGovernorAbi } from "./abis/governor";
export { quorumTimelockAbi } from "./abis/timelock";

export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as const;

export const TARGET_CHAIN = sepolia;

function parseAddress(value: string | undefined): Address {
  if (value && isAddress(value) && value.toLowerCase() !== ZERO_ADDRESS) {
    return value as Address;
  }
  return ZERO_ADDRESS;
}

export const CONTRACT_ADDRESSES = {
  token: parseAddress(import.meta.env.VITE_TOKEN_ADDRESS),
  governor: parseAddress(import.meta.env.VITE_GOVERNOR_ADDRESS),
  timelock: parseAddress(import.meta.env.VITE_TIMELOCK_ADDRESS),
} as const;

export const DEPLOY_BLOCK: bigint = (() => {
  const raw = import.meta.env.VITE_DEPLOY_BLOCK;
  if (!raw) return 0n;
  try {
    const parsed = BigInt(raw);
    return parsed >= 0n ? parsed : 0n;
  } catch {
    return 0n;
  }
})();

export const CONTRACTS_CONFIGURED: boolean =
  CONTRACT_ADDRESSES.token !== ZERO_ADDRESS &&
  CONTRACT_ADDRESSES.governor !== ZERO_ADDRESS &&
  CONTRACT_ADDRESSES.timelock !== ZERO_ADDRESS;

export const EXPLORER_BASE_URL = "https://sepolia.etherscan.io";

export function explorerTxUrl(txHash: string): string {
  return `${EXPLORER_BASE_URL}/tx/${txHash}`;
}

export function explorerAddressUrl(address: string): string {
  return `${EXPLORER_BASE_URL}/address/${address}`;
}

export function explorerBlockUrl(blockNumber: bigint | number): string {
  return `${EXPLORER_BASE_URL}/block/${blockNumber.toString()}`;
}

/**
 * OpenZeppelin Governor ProposalState enum mapping (exact match to contract uint8 return).
 */
export const PROPOSAL_STATE = {
  Pending: 0,
  Active: 1,
  Canceled: 2,
  Defeated: 3,
  Succeeded: 4,
  Queued: 5,
  Expired: 6,
  Executed: 7,
} as const;

export type ProposalStateCode = (typeof PROPOSAL_STATE)[keyof typeof PROPOSAL_STATE];

export type ProposalStateName = keyof typeof PROPOSAL_STATE;

export const PROPOSAL_STATE_LABELS: Record<ProposalStateCode, ProposalStateName> = {
  0: "Pending",
  1: "Active",
  2: "Canceled",
  3: "Defeated",
  4: "Succeeded",
  5: "Queued",
  6: "Expired",
  7: "Executed",
};

/**
 * OpenZeppelin GovernorCountingSimple VoteType enum.
 */
export const VOTE_SUPPORT = {
  Against: 0,
  For: 1,
  Abstain: 2,
} as const;

export type VoteSupportCode = (typeof VOTE_SUPPORT)[keyof typeof VOTE_SUPPORT];

export const VOTE_SUPPORT_LABELS: Record<VoteSupportCode, "Against" | "For" | "Abstain"> = {
  0: "Against",
  1: "For",
  2: "Abstain",
};
