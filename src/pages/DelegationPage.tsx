import { useAccount, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { isAddress } from "viem";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RotateCcw,
  Users,
  Wallet,
} from "lucide-react";
import {
  CONTRACT_ADDRESSES,
  CONTRACTS_CONFIGURED,
  TARGET_CHAIN,
  explorerAddressUrl,
  explorerTxUrl,
  quorumTokenAbi,
} from "@/contracts";
import { useVotingPower } from "@/hooks/useVotingPower";
import { useInvalidateGovernance } from "@/hooks/useGovernanceData";
import { useTxToast } from "@/hooks/useTxToast";
import { useUIStore } from "@/store/uiStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Skeleton } from "@/components/ui/fields";
import { VotingPowerCard } from "@/components/VotingPowerCard";
import { formatToken, shortAddress } from "@/lib/utils";
import { getReadableErrorMessage } from "@/lib/errors";

const delegateSchema = z.object({
  delegatee: z
    .string()
    .trim()
    .refine((val): boolean => isAddress(val), "Enter a valid Ethereum address (0x…)"),
});

type DelegateFormValues = z.infer<typeof delegateSchema>;

export function DelegationPage() {
  const { address, isConnected, chainId } = useAccount();
  const { setWalletModalOpen } = useUIStore();
  const power = useVotingPower(address);
  const invalidateGovernance = useInvalidateGovernance();

  const form = useForm<DelegateFormValues>({
    resolver: zodResolver(delegateSchema),
    defaultValues: { delegatee: "" },
    mode: "onChange",
  });

  const {
    writeContract,
    data: txHash,
    isPending: isSigning,
    error: writeError,
  } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash });

  useTxToast({
    hash: txHash,
    isConfirming: receipt.isLoading,
    isConfirmed: receipt.isSuccess,
    error: writeError || receipt.error,
    actionLabel: "Update delegation",
    onConfirmed: () => {
      void invalidateGovernance();
      void power.refetchAll();
      form.reset();
    },
  });

  const wrongNetwork = isConnected && chainId !== TARGET_CHAIN.id;
  const isBusy = isSigning || receipt.isLoading;
  const enteredAddress = form.watch("delegatee").trim();

  const isAlreadyCurrentDelegate =
    Boolean(enteredAddress) &&
    isAddress(enteredAddress) &&
    enteredAddress.toLowerCase() === power.currentDelegate.toLowerCase();

  const isEnteredSelf =
    Boolean(address) &&
    Boolean(enteredAddress) &&
    isAddress(enteredAddress) &&
    enteredAddress.toLowerCase() === address!.toLowerCase();

  const handleDelegate = (target: `0x${string}`) => {
    writeContract({
      address: CONTRACT_ADDRESSES.token,
      abi: quorumTokenAbi,
      functionName: "delegate",
      args: [target],
      chainId: TARGET_CHAIN.id,
    });
  };

  const onSubmit = (values: DelegateFormValues) => {
    handleDelegate(values.delegatee.trim() as `0x${string}`);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
          Delegation &amp; Voting Power
        </h1>
        <p className="text-sm text-muted-foreground">
          Standard ERC-20Votes delegation. Delegate to another address or self-delegate to vote directly.
        </p>
      </div>

      {!isConnected ? (
        <Card className="p-12 text-center space-y-4">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Wallet className="h-5 w-5" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h2 className="text-sm font-semibold">Connect your wallet</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Connect a Sepolia wallet to inspect your effective voting power, manage delegation, and view addresses delegating to you.
            </p>
          </div>
          <Button size="sm" onClick={() => setWalletModalOpen(true)}>
            Connect Wallet
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left column: Current delegate + Delegate/Revoke form + Delegated-in list */}
          <div className="lg:col-span-2 space-y-6">
            {/* Current delegate status */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Current delegate</CardTitle>
                <CardDescription>
                  Read directly from <code className="font-mono">delegates(account)</code> on{" "}
                  {power.symbol}.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {power.isLoading ? (
                  <Skeleton className="h-12 w-full" />
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-muted/40 p-4">
                    <div className="space-y-1 min-w-0">
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                        Active delegate
                      </p>
                      {power.isUndelegated ? (
                        <p className="text-sm font-medium text-status-pending">
                          Not delegated (voting power inactive)
                        </p>
                      ) : power.isSelfDelegated ? (
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-vote-for shrink-0" />
                          <span className="text-sm font-medium text-foreground">
                            Self-delegated
                          </span>
                          <span className="font-mono text-xs text-muted-foreground">
                            ({shortAddress(address)})
                          </span>
                        </div>
                      ) : (
                        <a
                          href={explorerAddressUrl(power.currentDelegate)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono text-sm font-medium text-status-active hover:underline break-all"
                        >
                          {power.currentDelegate}
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </a>
                      )}
                    </div>

                    {!power.isSelfDelegated && address && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!CONTRACTS_CONFIGURED || wrongNetwork || isBusy}
                        onClick={() => handleDelegate(address)}
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                        {power.isUndelegated ? "Self-delegate" : "Revoke (delegate to self)"}
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Delegate to address form */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Delegate voting power</CardTitle>
                <CardDescription>
                  Delegating transfers your voting weight without transferring your {power.symbol} tokens.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
                  <div className="space-y-1.5">
                    <Label htmlFor="delegatee-input">Delegate address</Label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Input
                        id="delegatee-input"
                        placeholder="0x…"
                        className="font-mono text-xs flex-1"
                        {...form.register("delegatee")}
                      />
                      <Button
                        type="submit"
                        disabled={
                          !CONTRACTS_CONFIGURED ||
                          wrongNetwork ||
                          isBusy ||
                          isAlreadyCurrentDelegate ||
                          !form.formState.isValid
                        }
                      >
                        {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                        Delegate
                      </Button>
                    </div>

                    {form.formState.errors.delegatee && (
                      <p className="text-[11px] text-vote-against">
                        {form.formState.errors.delegatee.message}
                      </p>
                    )}

                    {isAlreadyCurrentDelegate && (
                      <p className="text-[11px] text-status-pending">
                        This address is already your active delegate.
                      </p>
                    )}

                    {isEnteredSelf && !isAlreadyCurrentDelegate && (
                      <p className="text-[11px] text-muted-foreground">
                        Delegating to your own address activates or reclaims your voting power.
                      </p>
                    )}
                  </div>

                  {txHash && (
                    <div className="flex items-center justify-between rounded-md border border-border bg-muted/40 px-3 py-2 text-xs">
                      <span>
                        {receipt.isLoading ? "Confirming delegation…" : "Delegation updated."}
                      </span>
                      <a
                        href={explorerTxUrl(txHash)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-status-active hover:underline"
                      >
                        View tx <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}

                  {(writeError || receipt.error) && (
                    <div className="flex items-start gap-2 rounded-md border border-[#EFC3C3] bg-vote-against-soft px-3 py-2.5 text-xs text-vote-against">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{getReadableErrorMessage(writeError || receipt.error)}</span>
                    </div>
                  )}
                </form>
              </CardContent>
            </Card>

            {/* Delegated-in list */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Delegated to you</CardTitle>
                <CardDescription>
                  Verified on-chain from <code className="font-mono">DelegateChanged</code> events.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {power.isDelegatedInLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-9 w-full" />
                    <Skeleton className="h-9 w-full" />
                  </div>
                ) : power.delegatedIn.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border py-8 px-4 text-center space-y-2">
                    <Users className="h-5 w-5 text-muted-foreground" />
                    <p className="text-xs font-medium text-foreground">No incoming delegations</p>
                    <p className="text-[11px] text-muted-foreground max-w-xs">
                      When other {power.symbol} holders delegate their voting power to your address, they appear here automatically.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-border rounded-md border border-border overflow-hidden">
                    {power.delegatedIn.map((entry) => (
                      <li
                        key={entry.delegator}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-xs bg-card"
                      >
                        <a
                          href={explorerAddressUrl(entry.delegator)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-foreground hover:text-status-active hover:underline inline-flex items-center gap-1.5"
                        >
                          {entry.delegator}
                          <ExternalLink className="h-3 w-3 text-muted-foreground" />
                        </a>
                        <span className="font-mono font-medium tabular-nums text-vote-for shrink-0">
                          +{formatToken(entry.balance)} {power.symbol}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right column: Voting power breakdown */}
          <div>
            <VotingPowerCard
              breakdown={power}
              symbol={power.symbol}
              isLoading={power.isLoading}
            />
          </div>
        </div>
      )}
    </div>
  );
}
