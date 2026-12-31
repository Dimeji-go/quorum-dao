import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/fields";
import { Separator } from "@/components/ui/separator";
import { formatToken } from "@/lib/utils";
import type { VotingPowerBreakdown } from "@/hooks/useVotingPower";

interface VotingPowerCardProps {
  breakdown: VotingPowerBreakdown;
  symbol: string;
  isLoading?: boolean;
  snapshotVotes?: bigint;
  snapshotBlock?: bigint;
  title?: string;
}

/**
 * Displays the governance power equation:
 *   own + delegated-in − delegated-out = effective voting power (from getVotes)
 */
export function VotingPowerCard({
  breakdown,
  symbol,
  isLoading = false,
  snapshotVotes,
  snapshotBlock,
  title = "Voting power breakdown",
}: VotingPowerCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          Effective power is read directly from <code className="font-mono">getVotes()</code>.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="space-y-2.5">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
            <Separator />
            <Skeleton className="h-6 w-1/2" />
          </div>
        ) : (
          <>
            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Own balance</dt>
                <dd className="font-mono tabular-nums text-foreground">
                  {formatToken(breakdown.tokenBalance)} {symbol}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Delegated in</dt>
                <dd className="font-mono tabular-nums text-vote-for">
                  + {formatToken(breakdown.delegatedInTotal)} {symbol}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Delegated out</dt>
                <dd className="font-mono tabular-nums text-vote-against">
                  − {formatToken(breakdown.delegatedOut)} {symbol}
                </dd>
              </div>
              {breakdown.isUndelegated && breakdown.tokenBalance > 0n && (
                <p className="rounded-md bg-status-pending-soft border border-[#E9D3A3] px-2.5 py-1.5 text-[11px] text-status-pending leading-snug">
                  Your tokens are undelegated. Delegate to yourself to activate voting power.
                </p>
              )}
            </dl>

            <Separator />

            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-foreground">Effective power</span>
              <span className="font-mono text-base font-semibold tabular-nums text-foreground">
                {formatToken(breakdown.effectiveVotes)}{" "}
                <span className="text-xs font-normal text-muted-foreground">{symbol}</span>
              </span>
            </div>

            {snapshotBlock !== undefined && (
              <div className="flex items-baseline justify-between gap-2 rounded-md bg-muted/70 px-2.5 py-2 text-[11px]">
                <span className="text-muted-foreground">
                  At snapshot <span className="font-mono">#{snapshotBlock.toString()}</span>
                </span>
                <span className="font-mono font-medium tabular-nums text-foreground">
                  {formatToken(snapshotVotes ?? 0n)} {symbol}
                </span>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
