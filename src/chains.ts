/**
 * Per-chain DEX config for the honeypot sim. Addresses are best-known defaults;
 * ONLY the chains marked `liveVerified` have been exercised end-to-end by this
 * repo's author — on any other chain, confirm the router/wrapped addresses for
 * your RPC or override them (`--v2-router`, `--v3-router`, `--wrapped`). Wrong
 * addresses produce wrong results, so the tool prints which config it used.
 *
 * V3 router = Uniswap SwapRouter02 (no deadline in the exactInputSingle struct).
 * V2 router must expose `WETH()` (Uniswap V2 / PancakeSwap V2 both do).
 */

export interface ChainConfig {
  name: string;
  chainId: number;
  wrappedNative: string;
  v2Router?: string;
  v3Router?: string;
  liveVerified: boolean;
}

export const CHAINS: Record<string, ChainConfig> = {
  ethereum: {
    name: "ethereum",
    chainId: 1,
    wrappedNative: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", // WETH
    v2Router: "0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D", // Uniswap V2
    v3Router: "0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45", // Uniswap SwapRouter02
    liveVerified: true,
  },
  base: {
    name: "base",
    chainId: 8453,
    wrappedNative: "0x4200000000000000000000000000000000000006", // WETH
    v2Router: "0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24", // Uniswap V2 (Base)
    v3Router: "0x2626664c2603336E57B271c5C0b26F421741e481", // Uniswap SwapRouter02 (Base)
    liveVerified: true,
  },
  arbitrum: {
    name: "arbitrum",
    chainId: 42161,
    wrappedNative: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1", // WETH
    v2Router: "0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24", // Uniswap V2 (Arbitrum)
    v3Router: "0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45", // Uniswap SwapRouter02
    liveVerified: true,
  },
  optimism: {
    name: "optimism",
    chainId: 10,
    wrappedNative: "0x4200000000000000000000000000000000000006", // WETH
    v3Router: "0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45", // Uniswap SwapRouter02
    liveVerified: false,
  },
  polygon: {
    name: "polygon",
    chainId: 137,
    wrappedNative: "0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270", // WMATIC
    v3Router: "0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45", // Uniswap SwapRouter02
    liveVerified: false,
  },
  bsc: {
    name: "bsc",
    chainId: 56,
    wrappedNative: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c", // WBNB
    v2Router: "0x10ED43C718714eb63d5aA57B78B54704E256024E", // PancakeSwap V2
    liveVerified: true,
  },
};

export function resolveChain(name: string): ChainConfig {
  const key = name.toLowerCase();
  const c = CHAINS[key];
  if (!c) throw new Error(`unknown chain "${name}". Known: ${Object.keys(CHAINS).join(", ")} (or pass --v3-router/--v2-router/--wrapped)`);
  return c;
}
