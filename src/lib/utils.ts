import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatUnits } from "viem";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function shortAddress(address: string | undefined | null, chars = 4): string {
  if (!address) return "—";
  if (address.length < chars * 2 + 2) return address;
  return `${address.slice(0, chars + 2)}…${address.slice(-chars)}`;
}

export function formatToken(
  value: bigint | undefined | null,
  decimals = 18,
  maxFractionDigits = 2
): string {
  if (value === undefined || value === null) return "—";
  const num = Number(formatUnits(value, decimals));
  if (!Number.isFinite(num)) return "0";
  return num.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  });
}

export function formatCompactToken(value: bigint | undefined | null, decimals = 18): string {
  if (value === undefined || value === null) return "—";
  const num = Number(formatUnits(value, decimals));
  if (!Number.isFinite(num)) return "0";
  if (Math.abs(num) >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (Math.abs(num) >= 1_000) return `${(num / 1_000).toFixed(num >= 100_000 ? 0 : 1)}K`;
  return num.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export function formatPercent(numerator: bigint, denominator: bigint, precision = 1): string {
  if (denominator === 0n) return "0.0%";
  const bps = (numerator * 10_000n) / denominator;
  return `${(Number(bps) / 100).toFixed(precision)}%`;
}

export function calcQuorumProgress(
  forVotes: bigint,
  abstainVotes: bigint,
  quorumThreshold: bigint
): {
  quorumVotes: bigint;
  remaining: bigint;
  percent: number;
  reached: boolean;
} {
  // OZ GovernorCountingSimple counts For + Abstain toward quorum
  const quorumVotes = forVotes + abstainVotes;
  if (quorumThreshold <= 0n) {
    return { quorumVotes, remaining: 0n, percent: 0, reached: false };
  }
  const reached = quorumVotes >= quorumThreshold;
  const remaining = reached ? 0n : quorumThreshold - quorumVotes;
  const rawPct = Number((quorumVotes * 10_000n) / quorumThreshold) / 100;
  return {
    quorumVotes,
    remaining,
    percent: Math.min(100, Math.max(0, rawPct)),
    reached,
  };
}

/**
 * Extracts a clean display title and markdown body from a Governor description string.
 * Supports `# Title\nbody` or `Title\n\nbody` conventions.
 */
export function parseProposalDescription(description: string): {
  title: string;
  body: string;
} {
  const trimmed = (description || "").trim();
  if (!trimmed) {
    return { title: "Untitled Proposal", body: "" };
  }
  const lines = trimmed.split(/\r?\n/);
  const firstLine = lines[0].replace(/^#{1,6}\s+/, "").trim();
  const rest = lines.slice(1).join("\n").trim();
  return {
    title: firstLine || "Untitled Proposal",
    body: rest,
  };
}

/**
 * Estimates human-readable duration from a block delta assuming Ethereum/Sepolia ~12s blocks.
 */
export function estimateBlocksDuration(blockDelta: bigint): string {
  const absBlocks = blockDelta < 0n ? -blockDelta : blockDelta;
  const totalSeconds = Number(absBlocks) * 12;
  if (totalSeconds < 60) return `~${Math.max(1, totalSeconds)}s`;
  const minutes = Math.round(totalSeconds / 60);
  if (minutes < 60) return `~${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remMin = minutes % 60;
  if (hours < 24) return remMin > 0 ? `~${hours}h ${remMin}m` : `~${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `~${days}d ${remHours}h` : `~${days}d`;
}

export function formatTimestamp(unixSeconds: bigint | number | undefined | null): string {
  if (unixSeconds === undefined || unixSeconds === null) return "—";
  const sec = typeof unixSeconds === "bigint" ? Number(unixSeconds) : unixSeconds;
  if (!Number.isFinite(sec) || sec <= 0) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(sec * 1000));
}

export function formatDurationSeconds(seconds: bigint | number): string {
  const s = typeof seconds === "bigint" ? Number(seconds) : seconds;
  if (s <= 0) return "0s";
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  if (h < 24) return remM > 0 ? `${h}h ${remM}m` : `${h}h`;
  const d = Math.floor(h / 24);
  const remH = h % 24;
  return remH > 0 ? `${d}d ${remH}h` : `${d}d`;
}

export function shortProposalId(proposalId: bigint): string {
  const str = proposalId.toString();
  if (str.length <= 10) return `#${str}`;
  return `#${str.slice(0, 5)}…${str.slice(-4)}`;
}
