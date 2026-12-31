import type { ReactNode } from "react";
import { NavLink, Link } from "react-router-dom";
import { useAccount, useBlockNumber, useSwitchChain } from "wagmi";
import { AlertTriangle, Terminal } from "lucide-react";
import { Toaster } from "sonner";
import {
  CONTRACTS_CONFIGURED,
  TARGET_CHAIN,
  CONTRACT_ADDRESSES,
  explorerAddressUrl,
} from "@/contracts";
import { AccountMenu } from "./AccountMenu";
import { WalletModal } from "./WalletModal";
import { Button } from "@/components/ui/button";
import { useGovernanceEvents } from "@/hooks/useGovernanceEvents";
import { cn, shortAddress } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/", label: "Proposals", end: true },
  { to: "/create", label: "Create", end: false },
  { to: "/delegation", label: "Delegation", end: false },
] as const;

export function LayoutShell({ children }: { children: ReactNode }) {
  const { isConnected, chainId } = useAccount();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const { data: blockNumber } = useBlockNumber({
    chainId: TARGET_CHAIN.id,
    watch: true,
    query: { enabled: CONTRACTS_CONFIGURED },
  });

  // Global live event subscriptions for real-time quorum/tally/delegation updates
  useGovernanceEvents();

  const wrongNetwork = isConnected && chainId !== TARGET_CHAIN.id;

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6 min-w-0">
            <Link
              to="/"
              className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            >
              {/* Simple geometric quorum mark */}
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <circle cx="12" cy="12" r="9" stroke="#14181f" strokeWidth="2" />
                <path
                  d="M12 3a9 9 0 0 1 8.485 12"
                  stroke="#0d7a55"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="12" cy="12" r="2.25" fill="#14181f" />
              </svg>
              <span className="text-[15px] font-semibold tracking-tight">QuorumDAO</span>
            </Link>

            <nav className="hidden md:flex items-center gap-1" aria-label="Primary">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {CONTRACTS_CONFIGURED && blockNumber !== undefined && (
              <span
                className="hidden lg:inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground tabular-nums"
                title="Latest observed Sepolia block"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-vote-for" />
                Sepolia #{blockNumber.toString()}
              </span>
            )}
            <AccountMenu />
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav
          className="flex md:hidden items-center gap-1 border-t border-border px-4 py-1.5 overflow-x-auto"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors",
                  isActive
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>

      {/* Wrong network guard */}
      {wrongNetwork && (
        <div
          role="alert"
          className="border-b border-[#EFC3C3] bg-vote-against-soft text-vote-against"
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <div className="flex items-center gap-2 text-xs font-medium">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Wrong network detected. QuorumDAO operates on <strong>Sepolia testnet</strong>.
              </span>
            </div>
            <Button
              size="sm"
              variant="destructive"
              disabled={isSwitching}
              onClick={() => switchChain({ chainId: TARGET_CHAIN.id })}
            >
              {isSwitching ? "Switching…" : "Switch to Sepolia"}
            </Button>
          </div>
        </div>
      )}

      {/* Unconfigured contract placeholders banner */}
      {!CONTRACTS_CONFIGURED && (
        <div
          role="status"
          className="border-b border-[#E9D3A3] bg-status-pending-soft text-status-pending"
        >
          <div className="mx-auto flex max-w-6xl items-start gap-2.5 px-4 py-2.5 sm:px-6 text-xs leading-relaxed">
            <Terminal className="h-4 w-4 shrink-0 mt-0.5" />
            <p>
              <strong>Contracts not yet configured.</strong> Deploy via{" "}
              <code className="font-mono bg-white/60 px-1 rounded">
                cd contracts && npm run deploy:sepolia
              </code>{" "}
              and set <code className="font-mono">VITE_TOKEN_ADDRESS</code>,{" "}
              <code className="font-mono">VITE_TIMELOCK_ADDRESS</code>, and{" "}
              <code className="font-mono">VITE_GOVERNOR_ADDRESS</code> in{" "}
              <code className="font-mono">.env</code> to connect live Sepolia state.
            </p>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 sm:py-9">
        {children}
      </main>

      <footer className="border-t border-border bg-card/60 mt-auto">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground">QuorumDAO</span>
            <span>·</span>
            <span>OpenZeppelin Governor v5 + TimelockController · Sepolia</span>
          </div>
          {CONTRACTS_CONFIGURED ? (
            <div className="flex flex-wrap items-center gap-3 font-mono">
              <a
                href={explorerAddressUrl(CONTRACT_ADDRESSES.governor)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground hover:underline"
              >
                Governor {shortAddress(CONTRACT_ADDRESSES.governor)}
              </a>
              <a
                href={explorerAddressUrl(CONTRACT_ADDRESSES.token)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground hover:underline"
              >
                Token {shortAddress(CONTRACT_ADDRESSES.token)}
              </a>
              <a
                href={explorerAddressUrl(CONTRACT_ADDRESSES.timelock)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground hover:underline"
              >
                Timelock {shortAddress(CONTRACT_ADDRESSES.timelock)}
              </a>
            </div>
          ) : (
            <span className="font-mono">Awaiting Sepolia deployment addresses</span>
          )}
        </div>
      </footer>

      <WalletModal />
      <Toaster position="bottom-right" richColors closeButton />
    </div>
  );
}
