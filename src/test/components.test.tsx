import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QuorumBar } from "@/components/QuorumBar";
import { StateBadge } from "@/components/StateBadge";
import { PROPOSAL_STATE } from "@/contracts";

describe("QuorumBar", () => {
  it("shows exact votes remaining before quorum is reached", () => {
    render(
      <QuorumBar
        forVotes={15_000n * 10n ** 18n}
        abstainVotes={5_000n * 10n ** 18n}
        againstVotes={10_000n * 10n ** 18n}
        quorumThreshold={40_000n * 10n ** 18n}
        symbol="QRM"
      />
    );
    expect(screen.getByText("50.0%")).toBeInTheDocument();
    expect(screen.getByText(/20,000 more QRM needed/i)).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
  });

  it("shows Quorum reached badge when threshold is met", () => {
    render(
      <QuorumBar
        forVotes={30_000n * 10n ** 18n}
        abstainVotes={10_000n * 10n ** 18n}
        quorumThreshold={40_000n * 10n ** 18n}
        symbol="QRM"
      />
    );
    expect(screen.getByText("Quorum reached")).toBeInTheDocument();
    expect(screen.getByText("100.0%")).toBeInTheDocument();
  });
});

describe("StateBadge", () => {
  it("maps GovernorProposalState uint8 values to exact labels", () => {
    const { rerender } = render(<StateBadge state={PROPOSAL_STATE.Active} />);
    expect(screen.getByText("Active")).toBeInTheDocument();

    rerender(<StateBadge state={PROPOSAL_STATE.Queued} />);
    expect(screen.getByText("Queued")).toBeInTheDocument();

    rerender(<StateBadge state={PROPOSAL_STATE.Executed} />);
    expect(screen.getByText("Executed")).toBeInTheDocument();
  });
});
