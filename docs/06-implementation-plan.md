# 06 — Implementation Plan

## 1. Phases
Built 2026-11-29 via TDD: assess → keccak+selectors → probe → rpc+cli → package/docs. Honeypot buy/sell
simulation added 2026-11-29 (`contracts/HoneypotSim.sol` → `src/honeypot.ts`, `--honeypot` flag),
live-verified on mainnet. Complete.

## 2. Remaining tasks
Honeypot sim beyond Uniswap V2 / mainnet (V3, other DEXes/chains); a one-input web page; the paid
flagged-contract feed/API; liquidity-lock + holder-distribution checks.

## 3. Dependencies and sequencing
The feed/API (the real business) depends on the free tool getting organic distribution first.

## 4. Rollout and cutover
Published 2026-11-29 as a public MIT repo (github.com/alaudinbarki/scam-contract-checker). Distribute where traders are.

## 5. Rollback
CLI/library; revert via npm/git.

## 6. Risks and mitigation
Crowded (GoPlus/Token Sniffer/Honeypot.is) → compete on being free/fast/clean + the accumulated dataset. Adversarial contracts evolve → maintain the selector list.

## 7. Definition of done
24/24 tests, tsc clean, live-verified against real USDT (static checks) and SHIB/PEPE/LINK/UNI (honeypot
sim buys+sells with ~0.6% round-trip loss = V2 fee), ship-check clean. Met.

## 8. Decision log (declined work)
Declined: ML scoring; a keccak/ethers dependency (wrote a vector-verified keccak + zero-dep ABI codec
instead). Honeypot sim scoped to Uniswap V2 + mainnet first (V3/other chains deferred); the round-trip
sell-tax estimate is approximate (includes fees/slippage), so only a clearly-high loss is flagged.

## 9. Links
`01-product-requirement.md`, `02-technical-requirement.md`
