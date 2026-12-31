import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAccount, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { isAddress, isHex, parseEther, decodeEventLog } from "viem";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowLeft,
  Plus,
  Trash2,
  AlertCircle,
  Loader2,
  Eye,
  Pencil,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import {
  CONTRACT_ADDRESSES,
  CONTRACTS_CONFIGURED,
  TARGET_CHAIN,
  explorerTxUrl,
  quorumGovernorAbi,
} from "@/contracts";
import { useDaoParameters, useInvalidateGovernance } from "@/hooks/useGovernanceData";
import { useVotingPower } from "@/hooks/useVotingPower";
import { useTxToast } from "@/hooks/useTxToast";
import { useUIStore } from "@/store/uiStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/fields";
import { Separator } from "@/components/ui/separator";
import { formatToken } from "@/lib/utils";
import { getReadableErrorMessage } from "@/lib/errors";

const actionSchema = z.object({
  target: z
    .string()
    .trim()
    .refine((val): boolean => isAddress(val), "Enter a valid Ethereum address (0x…)"),
  valueEth: z
    .string()
    .trim()
    .refine((val) => {
      if (val === "") return true;
      try {
        return parseEther(val) >= 0n;
      } catch {
        return false;
      }
    }, "Enter a valid non-negative ETH amount"),
  calldata: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || val === "0x" || (isHex(val) && val.length % 2 === 0),
      "Calldata must be valid even-length hex starting with 0x"
    ),
});

export const proposalFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Title must be at least 5 characters")
    .max(140, "Title must be 140 characters or fewer"),
  description: z
    .string()
    .trim()
    .min(10, "Provide a clear proposal description (at least 10 characters)"),
  actions: z.array(actionSchema).min(1, "Add at least one executable action"),
});

type ProposalFormValues = z.infer<typeof proposalFormSchema>;

export function CreateProposalPage() {
  const navigate = useNavigate();
  const { address, isConnected, chainId } = useAccount();
  const { setWalletModalOpen } = useUIStore();
  const invalidateGovernance = useInvalidateGovernance();
  const daoParams = useDaoParameters();
  const power = useVotingPower(address);

  const [previewMode, setPreviewMode] = useState(false);

  const form = useForm<ProposalFormValues>({
    resolver: zodResolver(proposalFormSchema),
    defaultValues: {
      title: "",
      description: "",
      actions: [{ target: "", valueEth: "0", calldata: "0x" }],
    },
    mode: "onChange",
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "actions",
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
    actionLabel: "Create proposal",
    onConfirmed: () => {
      void invalidateGovernance();
      if (receipt.data?.logs) {
        for (const log of receipt.data.logs) {
          try {
            const decoded = decodeEventLog({
              abi: quorumGovernorAbi,
              data: log.data,
              topics: log.topics,
            });
            if (decoded.eventName === "ProposalCreated" && decoded.args.proposalId) {
              navigate(`/proposals/${decoded.args.proposalId.toString()}`);
              return;
            }
          } catch {
            // ignore unrelated logs
          }
        }
      }
      navigate("/");
    },
  });

  const wrongNetwork = isConnected && chainId !== TARGET_CHAIN.id;
  const threshold = daoParams.proposalThreshold;
  const meetsThreshold =
    threshold === undefined ? true : power.effectiveVotes >= threshold;

  let gateReason: string | null = null;
  if (!CONTRACTS_CONFIGURED) {
    gateReason = "Deploy contracts and configure .env addresses before submitting on-chain.";
  } else if (!isConnected) {
    gateReason = "Connect your wallet to verify your voting power against proposalThreshold().";
  } else if (wrongNetwork) {
    gateReason = "Switch your wallet network to Sepolia testnet.";
  } else if (!power.isLoading && threshold !== undefined && !meetsThreshold) {
    gateReason = `Insufficient voting power: you have ${formatToken(power.effectiveVotes)} ${power.symbol}, but proposalThreshold() requires at least ${formatToken(threshold)} ${power.symbol}.`;
  }

  const onSubmit = (values: ProposalFormValues) => {
    const fullDescription = `# ${values.title.trim()}\n\n${values.description.trim()}`;
    const targets = values.actions.map((a) => a.target.trim() as `0x${string}`);
    const ethValues = values.actions.map((a) =>
      a.valueEth.trim() === "" ? 0n : parseEther(a.valueEth.trim())
    );
    const calldatas = values.actions.map(
      (a) => (a.calldata.trim() || "0x") as `0x${string}`
    );

    writeContract({
      address: CONTRACT_ADDRESSES.governor,
      abi: quorumGovernorAbi,
      functionName: "propose",
      args: [targets, ethValues, calldatas, fullDescription],
      chainId: TARGET_CHAIN.id,
    });
  };

  const isBusy = isSigning || receipt.isLoading;
  const watchedDescription = form.watch("description");

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to proposals
        </Link>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
          Create Proposal
        </h1>
        <p className="text-sm text-muted-foreground">
          Submit an on-chain governance proposal. Token-gated by{" "}
          <code className="font-mono text-xs">proposalThreshold()</code>
          {threshold !== undefined
            ? ` (${formatToken(threshold)} ${power.symbol}).`
            : " (1% of supply)."}
        </p>
      </div>

      {/* Eligibility gate banner */}
      {gateReason ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E9D3A3] bg-status-pending-soft px-4 py-3 text-xs text-status-pending"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{gateReason}</span>
          </div>
          {!isConnected && (
            <Button size="sm" onClick={() => setWalletModalOpen(true)}>
              Connect wallet
            </Button>
          )}
          {isConnected && !wrongNetwork && !meetsThreshold && (
            <Button asChild size="sm" variant="outline">
              <Link to="/delegation">Manage delegation</Link>
            </Button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-lg border border-[#B4E0CE] bg-vote-for-soft px-4 py-2.5 text-xs text-vote-for">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Eligible to propose · Effective power{" "}
            <span className="font-mono font-semibold">
              {formatToken(power.effectiveVotes)} {power.symbol}
            </span>
            {threshold !== undefined && (
              <>
                {" "}
                ≥ {formatToken(threshold)} {power.symbol} threshold
              </>
            )}
          </span>
        </div>
      )}

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6" noValidate>
        {/* Title & Markdown description */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Proposal summary</CardTitle>
            <CardDescription>
              The title is encoded as the first markdown heading of the on-chain description string.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="proposal-title">Title</Label>
              <Input
                id="proposal-title"
                placeholder="e.g., Allocate 5,000 QRM for security audit"
                {...form.register("title")}
              />
              {form.formState.errors.title && (
                <p className="text-[11px] text-vote-against">
                  {form.formState.errors.title.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="proposal-description">Description (Markdown)</Label>
                <div className="inline-flex rounded-md border border-border overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setPreviewMode(false)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                      !previewMode
                        ? "bg-muted text-foreground"
                        : "bg-card text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Pencil className="h-3 w-3" />
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode(true)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                      previewMode
                        ? "bg-muted text-foreground"
                        : "bg-card text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Eye className="h-3 w-3" />
                    Preview
                  </button>
                </div>
              </div>

              {previewMode ? (
                <div className="min-h-[160px] rounded-md border border-border bg-muted/30 p-3.5 proposal-prose">
                  {watchedDescription.trim() ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {watchedDescription}
                    </ReactMarkdown>
                  ) : (
                    <p className="text-xs text-muted-foreground italic">Nothing to preview yet.</p>
                  )}
                </div>
              ) : (
                <Textarea
                  id="proposal-description"
                  rows={7}
                  placeholder={"## Motivation\nExplain why this change matters...\n\n## Specification\nDetail the exact on-chain action."}
                  {...form.register("description")}
                />
              )}

              {form.formState.errors.description && (
                <p className="text-[11px] text-vote-against">
                  {form.formState.errors.description.message}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>On-chain actions</CardTitle>
                <CardDescription>
                  Targets, ETH values, and ABI-encoded calldata executed via TimelockController.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => append({ target: "", valueEth: "0", calldata: "0x" })}
              >
                <Plus className="h-3.5 w-3.5" />
                Add action
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {fields.map((field, index) => {
              const err = form.formState.errors.actions?.[index];
              return (
                <div
                  key={field.id}
                  className="rounded-md border border-border bg-muted/30 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Action #{index + 1}
                    </span>
                    {fields.length > 1 && (
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-vote-against hover:underline cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2 space-y-1.5">
                      <Label htmlFor={`target-${index}`}>Target contract address</Label>
                      <Input
                        id={`target-${index}`}
                        placeholder="0x…"
                        className="font-mono text-xs"
                        {...form.register(`actions.${index}.target`)}
                      />
                      {err?.target && (
                        <p className="text-[11px] text-vote-against">{err.target.message}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor={`value-${index}`}>ETH value</Label>
                      <Input
                        id={`value-${index}`}
                        placeholder="0"
                        className="font-mono text-xs"
                        {...form.register(`actions.${index}.valueEth`)}
                      />
                      {err?.valueEth && (
                        <p className="text-[11px] text-vote-against">{err.valueEth.message}</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor={`calldata-${index}`}>Calldata (hex)</Label>
                    <Input
                      id={`calldata-${index}`}
                      placeholder="0x"
                      className="font-mono text-xs"
                      {...form.register(`actions.${index}.calldata`)}
                    />
                    {err?.calldata && (
                      <p className="text-[11px] text-vote-against">{err.calldata.message}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {txHash && (
          <div className="flex items-center justify-between rounded-md border border-border bg-card px-4 py-3 text-xs">
            <span className="flex items-center gap-2">
              {receipt.isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-status-active" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-vote-for" />
              )}
              <span>
                {receipt.isLoading
                  ? "Confirming proposal transaction on Sepolia…"
                  : "Proposal transaction confirmed!"}
              </span>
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
          <div className="flex items-start gap-2 rounded-md border border-[#EFC3C3] bg-vote-against-soft px-4 py-3 text-xs text-vote-against">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{getReadableErrorMessage(writeError || receipt.error)}</span>
          </div>
        )}

        <Separator />

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button asChild variant="outline" size="sm">
            <Link to="/">Cancel</Link>
          </Button>
          <Button
            type="submit"
            disabled={Boolean(gateReason) || isBusy}
          >
            {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSigning
              ? "Confirm in wallet…"
              : receipt.isLoading
                ? "Submitting…"
                : "Submit proposal"}
          </Button>
        </div>
      </form>
    </div>
  );
}
