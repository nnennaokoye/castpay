// usePublicClient.ts
// viem public client setup for the Farcaster + Arbitrum Mini-App Starter.
// Provides a low-level RPC client for reading contract logs and data.
// Use this hook to interact with the blockchain outside of Wagmi's hooks.

import { createPublicClient, http } from 'viem';
import { arbitrum, arbitrumSepolia, localhost } from '../viemChains';

// Detect environment: choose chain strictly by flags
const useLocalhost = import.meta.env.VITE_USE_LOCALHOST === 'true';
const useSepolia = import.meta.env.VITE_USE_SEPOLIA === 'true';

let chain;
if (useLocalhost) {
  chain = localhost;
} else if (useSepolia) {
  chain = arbitrumSepolia;
} else {
  chain = arbitrum;
}

console.log('[PublicClient] Network selection:', {
  MODE: import.meta.env.MODE,
  VITE_USE_LOCALHOST: import.meta.env.VITE_USE_LOCALHOST,
  VITE_USE_SEPOLIA: import.meta.env.VITE_USE_SEPOLIA,
  selectedChain: chain.name,
  chainId: chain.id
});

// Export a viem public client instance for the selected chain
export const publicClient = createPublicClient({
  chain,
  transport: http(),
});

export const selectedChain = chain;
