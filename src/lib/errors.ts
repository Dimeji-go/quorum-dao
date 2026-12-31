import { BaseError, ContractFunctionRevertedError } from "viem";
import { PROPOSAL_STATE_LABELS, type ProposalStateCode } from "@/contracts";
import { formatToken } from "./utils";

/**
 * Translates viem / wallet / OpenZeppelin Governor v5 revert errors
 * into concise, human-readable messages suitable for UI alerts and toasts.
 */
export function getReadableErrorMessage(error: unknown): string {
  if (!error) return "Transaction failed. Please try again.";

  if (error instanceof BaseError) {
    // User rejected signature in wallet
    const userRejected = error.walk(
      (e) =>
        e instanceof Error &&
        (e.name === "UserRejectedRequestError" ||
          /user rejected|rejected the request|user denied/i.test(e.message))
    );
    if (userRejected) {
      return "Transaction cancelled in your wallet.";
    }

    // Decoded Solidity custom error
    const revertError = error.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revertError instanceof ContractFunctionRevertedError) {
      const errorName = revertError.data?.errorName;
      const args = revertError.data?.args;

      switch (errorName) {
        case "GovernorAlreadyCastVote":
          return "You have already cast a vote on this proposal.";
        case "GovernorInsufficientProposerVotes": {
          const votes = Array.isArray(args) ? (args[1] as bigint | undefined) : undefined;
          const threshold = Array.isArray(args) ? (args[2] as bigint | undefined) : undefined;
          if (votes !== undefined && threshold !== undefined) {
            return `Insufficient voting power to propose. You have ${formatToken(votes)} QRM, need ${formatToken(threshold)} QRM.`;
          }
          return "Your voting power is below the proposal threshold.";
        }
        case "GovernorUnexpectedProposalState": {
          const current = Array.isArray(args)
            ? (Number(args[1]) as ProposalStateCode)
            : undefined;
          const label =
            current !== undefined && PROPOSAL_STATE_LABELS[current]
              ? PROPOSAL_STATE_LABELS[current]
              : "current";
          return `Action unavailable while proposal is in ${label} state (voting may be closed or already processed).`;
        }
        case "GovernorInvalidVoteType":
          return "Invalid vote choice selected.";
        case "GovernorOnlyProposer":
          return "Only the original proposer can cancel this proposal.";
        case "GovernorInvalidProposalLength":
          return "Targets, values, and calldata arrays must have matching lengths.";
        case "TimelockUnexpectedOperationState":
          return "Timelock delay has not elapsed yet, or this operation was already executed.";
        default:
          if (revertError.reason) return revertError.reason;
          if (errorName) return `Contract reverted: ${errorName}`;
      }
    }

    const msg = error.shortMessage || error.message;
    if (/already.*voted/i.test(msg)) return "You have already cast a vote on this proposal.";
    if (/voting.*closed|not active/i.test(msg)) return "Voting is closed for this proposal.";
    if (/insufficient funds/i.test(msg)) return "Insufficient Sepolia ETH for gas fees.";
    if (/no voting power|votes.*zero/i.test(msg)) return "You have no voting power at this snapshot.";
    if (/network|chain/i.test(msg)) return "Network mismatch or RPC error. Ensure your wallet is on Sepolia.";
    return msg;
  }

  if (error instanceof Error) {
    if (/user rejected|user denied/i.test(error.message)) {
      return "Transaction cancelled in your wallet.";
    }
    return error.message;
  }

  return "An unexpected error occurred.";
}
