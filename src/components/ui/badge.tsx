import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[11px] font-medium tracking-wide uppercase transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-border bg-secondary text-secondary-foreground",
        outline: "border-border bg-transparent text-foreground",
        pending: "border-[#E9D3A3] bg-status-pending-soft text-status-pending",
        active: "border-[#BFD6FE] bg-status-active-soft text-status-active",
        succeeded: "border-[#B4E0CE] bg-vote-for-soft text-vote-for",
        defeated: "border-[#EFC3C3] bg-vote-against-soft text-vote-against",
        queued: "border-[#C7D2FE] bg-[#EEF2FF] text-[#3730A3]",
        executed: "border-[#B4E0CE] bg-vote-for text-white",
        canceled: "border-border bg-muted text-muted-foreground",
        expired: "border-border bg-muted text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
