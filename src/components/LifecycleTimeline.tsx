import { Check, Circle, Clock, ExternalLink, XCircle } from "lucide-react";
import { PROPOSAL_STATE, explorerTxUrl } from "@/contracts";
import type { ProposalSummary } from "@/hooks/useGovernanceData";
import { cn, formatDurationSeconds, formatTimestamp } from "@/lib/utils";
import { useNowSeconds } from "@/hooks/useNowSeconds";

interface LifecycleTimelineProps {
  proposal: ProposalSummary;
  timelockMinDelay?: bigint;
  currentBlock?: bigint;
}

type StepStatus = "complete" | "current" | "upcoming" | "failed";

interface TimelineStep {
  label: string;
  sublabel: string;
  status: StepStatus;
  txHash?: string;
}

/**
 * Renders the proposal lifecycle strictly from contract state(proposalId).
 * Never hardcodes progression.
 */
export function LifecycleTimeline({
  proposal,
  timelockMinDelay,
  currentBlock,
}: LifecycleTimelineProps) {
  const s = proposal.state;

  const isCanceled = s === PROPOSAL_STATE.Canceled;
  const isDefeated = s === PROPOSAL_STATE.Defeated;
  const isExpired = s === PROPOSAL_STATE.Expired;
  const isExecuted = s === PROPOSAL_STATE.Executed;
  const isQueued = s === PROPOSAL_STATE.Queued;
  const isSucceeded = s === PROPOSAL_STATE.Succeeded;
  const isActive = s === PROPOSAL_STATE.Active;
  const isPending = s === PROPOSAL_STATE.Pending;

  const nowSec = useNowSeconds();
  const etaSec = Number(proposal.eta);
  const secondsUntilExec = etaSec > 0 ? etaSec - nowSec : 0;

  const steps: TimelineStep[] = [
    {
      label: "Created & Pending",
      sublabel: proposal.createdTimestamp
        ? formatTimestamp(proposal.createdTimestamp)
        : `Block #${proposal.createdBlockNumber.toString()}`,
      status: isPending ? "current" : "complete",
      txHash: proposal.createdTxHash,
    },
    {
      label: "Active Voting",
      sublabel:
        isActive && currentBlock !== undefined
          ? `Blocks #${proposal.snapshotBlock.toString()} → #${proposal.deadlineBlock.toString()} (now #${currentBlock.toString()})`
          : `Snapshot #${proposal.snapshotBlock.toString()} · Deadline #${proposal.deadlineBlock.toString()}`,
      status: isActive
        ? "current"
        : isPending
          ? "upcoming"
          : isCanceled && currentBlock !== undefined && currentBlock <= proposal.snapshotBlock
            ? "upcoming"
            : "complete",
    },
    {
      label: isDefeated
        ? "Defeated"
        : isCanceled
          ? "Canceled"
          : isExpired
            ? "Expired"
            : "Succeeded",
      sublabel: isDefeated
        ? "Did not reach quorum or majority"
        : isCanceled
          ? "Canceled on-chain"
          : isExpired
            ? "Timelock execution window expired"
            : isSucceeded || isQueued || isExecuted
              ? "Passed quorum & majority"
              : "Awaiting final tally",
      status: isDefeated || isCanceled || isExpired
        ? "failed"
        : isSucceeded
          ? "current"
          : isQueued || isExecuted
            ? "complete"
            : "upcoming",
      txHash: isCanceled ? proposal.canceledTxHash : undefined,
    },
    {
      label: "Queued in Timelock",
      sublabel:
        isQueued && etaSec > 0
          ? secondsUntilExec > 0
            ? `Ready ${formatTimestamp(etaSec)} (in ${formatDurationSeconds(secondsUntilExec)})`
            : `Timelock elapsed · Ready to execute`
          : isExecuted
            ? "Timelock delay completed"
            : timelockMinDelay !== undefined
              ? `${formatDurationSeconds(timelockMinDelay)} timelock delay`
              : "Awaiting queue transaction",
      status: isQueued
        ? "current"
        : isExecuted
          ? "complete"
          : "upcoming",
      txHash: proposal.queuedTxHash,
    },
    {
      label: "Executed",
      sublabel: isExecuted ? "Operations executed via timelock" : "Final on-chain execution",
      status: isExecuted ? "complete" : "upcoming",
      txHash: proposal.executedTxHash,
    },
  ];

  return (
    <ol className="space-y-0" aria-label="Proposal lifecycle timeline">
      {steps.map((step, idx) => {
        const isLast = idx === steps.length - 1;
        return (
          <li key={step.label} className="relative flex gap-3 pb-5 last:pb-0">
            {!isLast && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute left-[11px] top-6 bottom-0 w-px",
                  step.status === "complete" ? "bg-vote-for" : "bg-border"
                )}
              />
            )}

            <span
              className={cn(
                "relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
                step.status === "complete" && "border-vote-for bg-vote-for text-white",
                step.status === "current" &&
                  "border-status-active bg-status-active-soft text-status-active",
                step.status === "failed" &&
                  "border-vote-against bg-vote-against-soft text-vote-against",
                step.status === "upcoming" && "border-border bg-card text-muted-foreground"
              )}
            >
              {step.status === "complete" && <Check className="h-3.5 w-3.5" />}
              {step.status === "current" && <Clock className="h-3.5 w-3.5" />}
              {step.status === "failed" && <XCircle className="h-3.5 w-3.5" />}
              {step.status === "upcoming" && <Circle className="h-2.5 w-2.5" />}
            </span>

            <div className="min-w-0 flex-1 space-y-0.5 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <p
                  className={cn(
                    "text-xs font-semibold",
                    step.status === "upcoming" ? "text-muted-foreground" : "text-foreground"
                  )}
                >
                  {step.label}
                </p>
                {step.txHash && (
                  <a
                    href={explorerTxUrl(step.txHash)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-status-active hover:underline shrink-0"
                  >
                    tx <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground tabular-nums leading-snug">
                {step.sublabel}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
