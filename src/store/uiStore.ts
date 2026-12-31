import { create } from "zustand";
import type { ProposalStateName } from "@/contracts";

export type ProposalFilter = "All" | Exclude<ProposalStateName, "Expired">;
export type ProposalSort = "deadline_asc" | "deadline_desc" | "newest";

interface UIState {
  proposalFilter: ProposalFilter;
  proposalSort: ProposalSort;
  searchQuery: string;
  walletModalOpen: boolean;
  setProposalFilter: (filter: ProposalFilter) => void;
  setProposalSort: (sort: ProposalSort) => void;
  setSearchQuery: (query: string) => void;
  setWalletModalOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  proposalFilter: "All",
  proposalSort: "deadline_asc",
  searchQuery: "",
  walletModalOpen: false,
  setProposalFilter: (proposalFilter) => set({ proposalFilter }),
  setProposalSort: (proposalSort) => set({ proposalSort }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setWalletModalOpen: (walletModalOpen) => set({ walletModalOpen }),
}));
