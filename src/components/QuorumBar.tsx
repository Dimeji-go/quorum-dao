import { CheckCircle2 } from "lucide-react";
import { calcQuorumProgress, cn, formatCompactToken, formatToken } from "@/lib/utils";

interface QuorumBarProps {
  forVotes: bigint;
  abstainVotes: bigint;
  againstVotes?: bigint;
  quorumThreshold: bigint;
  symbol?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Centerpiece quorum attainment indicator.
 * Always computes against the on-chain quorum(snapshotBlock) threshold.
 * Per OpenZeppelin GovernorCountingSimple, For + Abstain votes count toward quorum.
 */
export function QuorumBar({
  forVotes,
  abstainVotes,
  againstVotes = 0n,
  quorumThreshold,
  symbol = "QRM",
  compact = false,
  className,
}: QuorumBarProps) {
  const { quorumVotes, remaining, percent, reached } = calcQuorumProgress(
    forVotes,
    abstainVotes,
    quorumThreshold
  );

  // Stacked breakdown relative to quorum threshold (clamped visually to 100%)
  const denom = quorumThreshold > 0n ? quorumThreshold : 1n;
  const forPct = quorumThreshold > 0n ? Math.min(100, Number((forVotes * 10_000n) / denom) / 100) : 0;
  const abstainPct =
    quorumThreshold > 0n
      ? Math.min(Math.max(0, 100 - forPct), Number((abstainVotes * 10_000n) / denom) / 100)
      : 0;

  if (compact) {
    return (
      <div className={cn("min-w-[168px] space-y-1.5", className)}>
        <div className="flex items-center justify-between gap-2 text-[11px] leading-none">
          <span
            className={cn(
              "font-medium tabular-nums inline-flex items-center gap-1",
              reached ? "text-vote-for" : "text-foreground"
            )}
          >
            {reached && <CheckCircle2 className="h-3 w-3 shrink-0" />}
            {percent.toFixed(1)}% quorum
          </span>
          <span className="font-mono text-muted-foreground tabular-nums">
            {formatCompactToken(quorumVotes)}/{formatCompactToken(quorumThreshold)}
          </span>
        </div>
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-muted flex"
          role="progressbar"
          aria-valuenow={Math.round(percent)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Quorum attainment"
        >
          <div
            className={cn(
              "h-full transition-all duration-500 ease-out",
              reached ? "bg-vote-for" : "bg-status-active"
            )}
            style={{ width: `${forPct}%` }}
          />
          <div
            className="h-full bg-vote-abstain/60 transition-all duration-500 ease-out"
            style={{ width: `${abstainPct}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {percent.toFixed(1)}%
          </span>
          {reached ? (
            <span className="inline-flex items-center gap-1 rounded-sm bg-vote-for-soft border border-[#B4E0CE] px-2 py-0.5 text-[11px] font-medium text-vote-for">
              <CheckCircle2 className="h-3 w-3" />
              Quorum reached
            </span>
          ) : (
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {formatToken(remaining)} more {symbol} needed
            </span>
          )}
        </div>
        <div className="text-xs text-muted-foreground font-mono tabular-nums">
          <span className="text-foreground font-medium">{formatToken(quorumVotes)}</span>
          {" / "}
          {formatToken(quorumThreshold)} {symbol} threshold
        </div>
      </div>

      {/* Stacked quorum progress bar with hairline threshold edge */}
      <div
        className="relative h-3 w-full overflow-hidden rounded-full bg-muted flex"
        role="progressbar"
        aria-valuenow={Math.round(percent)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Quorum progress ${percent.toFixed(1)} percent`}
      >
        <div
          className="h-full bg-vote-for transition-all duration-500 ease-out"
          style={{ width: `${forPct}%` }}
          title={`For: ${formatToken(forVotes)} ${symbol}`}
        />
        <div
          className="h-full bg-vote-abstain/70 transition-all duration-500 ease-out"
          style={{ width: `${abstainPct}%` }}
          title={`Abstain: ${formatToken(abstainVotes)} ${symbol}`}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-vote-for" />
            For <span className="font-mono text-foreground tabular-nums">{formatToken(forVotes)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-vote-abstain/70" />
            Abstain <span className="font-mono text-foreground tabular-nums">{formatToken(abstainVotes)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-vote-against" />
            Against <span className="font-mono text-foreground tabular-nums">{formatToken(againstVotes)}</span>
            <span className="opacity-70">(excluded from quorum)</span>
          </span>
        </div>
        <span>For + Abstain count toward quorum</span>
      </div>
    </div>
  );
}
