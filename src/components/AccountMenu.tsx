import { useAccount, useDisconnect, useEnsName, useSwitchChain } from "wagmi";
import { mainnet } from "wagmi/chains";
import { LogOut, AlertTriangle, Wallet, ChevronDown } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { TARGET_CHAIN, explorerAddressUrl } from "@/contracts";
import { Button } from "@/components/ui/button";
import { useUIStore } from "@/store/uiStore";
import { useVotingPower } from "@/hooks/useVotingPower";
import { formatCompactToken, formatToken, shortAddress } from "@/lib/utils";

export function AccountMenu() {
  const { address, isConnected, chainId } = useAccount();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const { setWalletModalOpen } = useUIStore();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const { data: ensName } = useEnsName({
    address,
    chainId: mainnet.id,
    query: { enabled: Boolean(address) },
  });

  const { tokenBalance, effectiveVotes, symbol } = useVotingPower(address);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  if (!isConnected || !address) {
    return (
      <Button size="sm" onClick={() => setWalletModalOpen(true)}>
        <Wallet className="h-3.5 w-3.5" />
        Connect Wallet
      </Button>
    );
  }

  const isWrongNetwork = chainId !== TARGET_CHAIN.id;

  if (isWrongNetwork) {
    return (
      <Button
        variant="destructive"
        size="sm"
        disabled={isSwitching}
        onClick={() => switchChain({ chainId: TARGET_CHAIN.id })}
      >
        <AlertTriangle className="h-3.5 w-3.5" />
        {isSwitching ? "Switching…" : "Switch to Sepolia"}
      </Button>
    );
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-8 items-center gap-2 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent cursor-pointer"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span className="hidden sm:inline-flex items-center gap-1 pr-2 border-r border-border font-mono tabular-nums text-muted-foreground">
          {formatCompactToken(effectiveVotes)} {symbol}
        </span>
        <span className="font-mono">{ensName || shortAddress(address)}</span>
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 rounded-lg border border-border bg-card p-3 shadow-lg z-40 space-y-3"
        >
          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Connected · Sepolia
            </p>
            <a
              href={explorerAddressUrl(address)}
              target="_blank"
              rel="noopener noreferrer"
              className="block font-mono text-xs text-foreground hover:underline truncate"
            >
              {ensName ? `${ensName} (${shortAddress(address)})` : address}
            </a>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-md bg-muted/70 p-2.5">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Balance</p>
              <p className="font-mono text-xs font-medium tabular-nums mt-0.5">
                {formatToken(tokenBalance)} {symbol}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Power</p>
              <p className="font-mono text-xs font-medium tabular-nums mt-0.5">
                {formatToken(effectiveVotes)} {symbol}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              disconnect();
              setOpen(false);
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-vote-against hover:bg-vote-against-soft transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Disconnect wallet
          </button>
        </div>
      )}
    </div>
  );
}
