import { createConfig, http, createStorage } from "wagmi";
import { sepolia, mainnet } from "wagmi/chains";
import { injected, walletConnect } from "wagmi/connectors";

const SEPOLIA_RPC_URL =
  import.meta.env.VITE_SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";
const WC_PROJECT_ID = (import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || "").trim();

const connectors = [
  injected({ shimDisconnect: true }),
  ...(WC_PROJECT_ID
    ? [
        walletConnect({
          projectId: WC_PROJECT_ID,
          metadata: {
            name: "QuorumDAO",
            description: "On-chain governance dashboard on Sepolia",
            url: typeof window !== "undefined" ? window.location.origin : "https://quorumdao.local",
            icons: [],
          },
          showQrModal: true,
        }),
      ]
    : []),
];

export const hasWalletConnect = Boolean(WC_PROJECT_ID);

export const wagmiConfig = createConfig({
  chains: [sepolia, mainnet],
  connectors,
  storage: createStorage({
    storage: typeof window !== "undefined" ? window.localStorage : undefined,
    key: "quorum-dao.wagmi",
  }),
  transports: {
    [sepolia.id]: http(SEPOLIA_RPC_URL),
    // Mainnet transport is used solely for ENS name/avatar resolution
    [mainnet.id]: http("https://ethereum-rpc.publicnode.com"),
  },
  multiInjectedProviderDiscovery: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
