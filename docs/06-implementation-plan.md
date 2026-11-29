# 06 — Implementation Plan

## 1. Phases
Built 2026-11-29 via TDD: assess → keccak+selectors → probe → rpc+cli → package/docs. Honeypot buy/sell
simulation added 2026-11-29 — Uniswap V2 (`contracts/HoneypotSim.sol`) then V3
(`contracts/HoneypotSimV3.sol`) + a chain selector (`src/chains.ts`, `--chain`/`--dex`), live-verified on
all six chains (Ethereum/Base/Arbitrum V2+V3, Optimism/Polygon V3, BSC Pancake V2). Complete.

## 2. Remaining tasks
More DEX families (PancakeSwap V3, Curve, etc.); a one-input web page; the paid flagged-contract feed/API;
liquidity-lock + holder-distribution checks.

## 3. Dependencies and sequencing
The feed/API (the real business) depends on the free tool getting organic distribution first.

## 4. Rollout and cutover
Published 2026-11-29 as a public MIT repo (github.com/alaudinbarki/scam-contract-checker). Distribute where traders are.

## 5. Rollback
CLI/library; revert via npm/git.

## 6. Risks and mitigation
Crowded (GoPlus/Token Sniffer/Honeypot.is) → compete on being free/fast/clean + the accumulated dataset. Adversarial contracts evolve → maintain the selector list.

## 7. Definition of done
34/34 tests (incl. red-path fixtures proving decode→interpret→assess → 🔴 for sell-revert + high-tax,
🟢 clean, 🟡 unverified), tsc clean, live-verified: static checks vs USDT; honeypot sim buys+sells on Ethereum
(USDC/PEPE V3, LINK V2), Base (USDbC V3, USDC V2), Arbitrum (USDC V3, ARB V2), Optimism (OP/USDC V3),
Polygon (USDC.e/WETH V3, bought with WMATIC), BSC (CAKE Pancake V2) — all ~0.5–0.6% round-trip = pool
fee; ship-check clean. Met.

## 8. Decision log (declined work)
Declined: ML scoring; a keccak/ethers dependency (wrote a vector-verified keccak + zero-dep ABI codec
instead). Honeypot sim scoped to Uniswap V2 + mainnet first (V3/other chains deferred); the round-trip
sell-tax estimate is approximate (includes fees/slippage), so only a clearly-high loss is flagged.

## 9. Links
`01-product-requirement.md`, `02-technical-requirement.md`
