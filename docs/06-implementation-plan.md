# 06 — Implementation Plan

## 1. Phases
Built 2026-11-29 via TDD: assess → keccak+selectors → probe → rpc+cli → package/docs. Complete.

## 2. Remaining tasks
Full honeypot buy/sell simulation (forking provider); a one-input web page; the paid flagged-contract feed/API; multi-chain beyond EVM.

## 3. Dependencies and sequencing
The feed/API (the real business) depends on the free tool getting organic distribution first.

## 4. Rollout and cutover
Published 2026-11-29 as a public MIT repo (github.com/alaudinbarki/scam-contract-checker). Distribute where traders are.

## 5. Rollback
CLI/library; revert via npm/git.

## 6. Risks and mitigation
Crowded (GoPlus/Token Sniffer/Honeypot.is) → compete on being free/fast/clean + the accumulated dataset. Adversarial contracts evolve → maintain the selector list.

## 7. Definition of done
16/16 tests, tsc clean, live-verified against real USDT, ship-check clean. Met.

## 8. Decision log (declined work)
Declined for MVP: full honeypot simulation (hard, needs forking provider — marked "not run" rather than faked); ML scoring; a keccak dependency (wrote a vector-verified one instead).

## 9. Links
`01-product-requirement.md`, `02-technical-requirement.md`
