import { PROPOSAL_STATE_LABELS, type ProposalStateCode } from "@/contracts";
import { Badge, type BadgeProps } from "@/components/ui/badge";

const STATE_VARIANT_MAP: Record<ProposalStateCode, NonNullable<BadgeProps["variant"]>> = {
  0: "pending",
  1: "active",
  2: "canceled",
  3: "defeated",
  4: "succeeded",
  5: "queued",
  6: "expired",
  7: "executed",
};

interface StateBadgeProps {
  state: ProposalStateCode;
  className?: string;
}

export function StateBadge({ state, className }: StateBadgeProps) {
  const label = PROPOSAL_STATE_LABELS[state] ?? "Pending";
  const variant = STATE_VARIANT_MAP[state] ?? "secondary";
  return (
    <Badge variant={variant} className={className}>
      {label}
    </Badge>
  );
}
