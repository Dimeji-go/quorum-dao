import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { wagmiConfig } from "@/lib/wagmi";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { LayoutShell } from "@/components/LayoutShell";
import { DashboardPage } from "@/pages/DashboardPage";
import { ProposalDetailPage } from "@/pages/ProposalDetailPage";
import { CreateProposalPage } from "@/pages/CreateProposalPage";
import { DelegationPage } from "@/pages/DelegationPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  return (
    <ErrorBoundary>
      <WagmiProvider config={wagmiConfig}>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <LayoutShell>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/proposals/:id" element={<ProposalDetailPage />} />
                <Route path="/create" element={<CreateProposalPage />} />
                <Route path="/delegation" element={<DelegationPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </LayoutShell>
          </BrowserRouter>
        </QueryClientProvider>
      </WagmiProvider>
    </ErrorBoundary>
  );
}
