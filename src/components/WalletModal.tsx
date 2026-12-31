import { useConnect } from "wagmi";
import { Wallet, QrCode, Loader2, AlertCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useUIStore } from "@/store/uiStore";
import { hasWalletConnect } from "@/lib/wagmi";
import { getReadableErrorMessage } from "@/lib/errors";

export function WalletModal() {
  const { walletModalOpen, setWalletModalOpen } = useUIStore();
  const { connectors, connect, isPending, error, reset } = useConnect();

  // Deduplicate injected connectors nicely
  const uniqueConnectors = connectors.filter(
    (c, idx, arr) => arr.findIndex((other) => other.name === c.name) === idx
  );

  return (
    <Dialog
      open={walletModalOpen}
      onOpenChange={(open) => {
        if (!open) reset();
        setWalletModalOpen(open);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect wallet</DialogTitle>
          <DialogDescription>
            Connect to Sepolia testnet to vote, delegate voting power, and submit governance proposals.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 pt-1">
          {uniqueConnectors.map((connector) => {
            const isWc = connector.id === "walletConnect";
            return (
              <button
                key={connector.uid}
                type="button"
                disabled={isPending}
                onClick={() => {
                  connect(
                    { connector },
                    {
                      onSuccess: () => setWalletModalOpen(false),
                    }
                  );
                }}
                className="flex w-full items-center justify-between rounded-md border border-border bg-card px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50 cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-md bg-muted text-foreground">
                    {isWc ? <QrCode className="h-4 w-4" /> : <Wallet className="h-4 w-4" />}
                  </span>
                  <span className="flex flex-col">
                    <span>{connector.name}</span>
                    <span className="text-[11px] font-normal text-muted-foreground">
                      {isWc ? "Scan QR with mobile wallet" : "Browser extension wallet"}
                    </span>
                  </span>
                </span>
                {isPending && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
              </button>
            );
          })}

          {!hasWalletConnect && (
            <p className="rounded-md bg-muted px-3 py-2 text-[11px] text-muted-foreground leading-relaxed">
              WalletConnect is available once <code className="font-mono">VITE_WALLETCONNECT_PROJECT_ID</code> is set in your environment.
            </p>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-md border border-[#EFC3C3] bg-vote-against-soft px-3 py-2.5 text-xs text-vote-against">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{getReadableErrorMessage(error)}</span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
