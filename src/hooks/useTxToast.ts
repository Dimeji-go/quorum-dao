import { useEffect, useRef } from "react";
import type { Hash } from "viem";
import { toast } from "sonner";
import { explorerTxUrl } from "@/contracts";
import { getReadableErrorMessage } from "@/lib/errors";

interface UseTxToastOptions {
  hash: Hash | undefined;
  isConfirming: boolean;
  isConfirmed: boolean;
  error: Error | null;
  actionLabel: string;
  onConfirmed?: () => void;
}

/**
 * Surfaces consistent submitted / confirmed / failed toasts with Etherscan links
 * for every on-chain write transaction.
 */
export function useTxToast({
  hash,
  isConfirming,
  isConfirmed,
  error,
  actionLabel,
  onConfirmed,
}: UseTxToastOptions) {
  const toastIdRef = useRef<string | number | null>(null);
  const confirmedForRef = useRef<Hash | undefined>(undefined);
  const errorShownRef = useRef<Error | null>(null);

  useEffect(() => {
    if (hash && isConfirming && confirmedForRef.current !== hash) {
      toastIdRef.current = toast.loading(`${actionLabel} submitted`, {
        id: toastIdRef.current ?? undefined,
        description: "Waiting for Sepolia confirmation…",
        action: {
          label: "View tx",
          onClick: () => window.open(explorerTxUrl(hash), "_blank", "noopener,noreferrer"),
        },
      });
    }
  }, [hash, isConfirming, actionLabel]);

  useEffect(() => {
    if (hash && isConfirmed && confirmedForRef.current !== hash) {
      confirmedForRef.current = hash;
      toast.success(`${actionLabel} confirmed`, {
        id: toastIdRef.current ?? undefined,
        description: "On-chain state updated.",
        action: {
          label: "View tx",
          onClick: () => window.open(explorerTxUrl(hash), "_blank", "noopener,noreferrer"),
        },
      });
      toastIdRef.current = null;
      onConfirmed?.();
    }
  }, [hash, isConfirmed, actionLabel, onConfirmed]);

  useEffect(() => {
    if (error && errorShownRef.current !== error) {
      errorShownRef.current = error;
      toast.error(`${actionLabel} failed`, {
        id: toastIdRef.current ?? undefined,
        description: getReadableErrorMessage(error),
      });
      toastIdRef.current = null;
    }
  }, [error, actionLabel]);
}
