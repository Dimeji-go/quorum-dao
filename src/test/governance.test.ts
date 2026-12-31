import { describe, expect, it } from "vitest";
import {
  calcQuorumProgress,
  formatPercent,
  parseProposalDescription,
} from "@/lib/utils";
import { proposalFormSchema } from "@/pages/CreateProposalPage";

describe("calcQuorumProgress", () => {
  it("counts For + Abstain toward quorum and ignores Against", () => {
    const threshold = 40_000n * 10n ** 18n;
    const forVotes = 20_000n * 10n ** 18n;
    const abstainVotes = 5_000n * 10n ** 18n;
    const res = calcQuorumProgress(forVotes, abstainVotes, threshold);
    expect(res.quorumVotes).toBe(25_000n * 10n ** 18n);
    expect(res.remaining).toBe(15_000n * 10n ** 18n);
    expect(res.percent).toBeCloseTo(62.5, 1);
    expect(res.reached).toBe(false);
  });

  it("marks quorum reached and clamps percent at 100%", () => {
    const threshold = 40_000n * 10n ** 18n;
    const res = calcQuorumProgress(50_000n * 10n ** 18n, 10_000n * 10n ** 18n, threshold);
    expect(res.reached).toBe(true);
    expect(res.remaining).toBe(0n);
    expect(res.percent).toBe(100);
  });
});

describe("parseProposalDescription", () => {
  it("extracts markdown heading title and body cleanly", () => {
    const parsed = parseProposalDescription("# Fund Security Audit\n\nAllocate funds for review.");
    expect(parsed.title).toBe("Fund Security Audit");
    expect(parsed.body).toBe("Allocate funds for review.");
  });
});

describe("formatPercent", () => {
  it("returns 0.0% safely on zero denominator", () => {
    expect(formatPercent(100n, 0n)).toBe("0.0%");
    expect(formatPercent(25n, 100n)).toBe("25.0%");
  });
});

describe("proposalFormSchema", () => {
  it("accepts valid proposal input", () => {
    const result = proposalFormSchema.safeParse({
      title: "Treasury Check Proposal",
      description: "Verify timelock balance on Sepolia deployment.",
      actions: [
        {
          target: "0x1111111111111111111111111111111111111111",
          valueEth: "0",
          calldata: "0x",
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid target address and malformed calldata", () => {
    const result = proposalFormSchema.safeParse({
      title: "Bad Proposal",
      description: "Contains invalid action fields.",
      actions: [
        {
          target: "not-an-address",
          valueEth: "-1",
          calldata: "0x123", // odd length
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});
