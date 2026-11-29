# MVP Spec — Scam-contract / rug pre-trade checker

_Open-source tool; sell the feed later. Fast to ship._

## Goal
Paste a token/contract address → instant risk verdict before someone trades it.

## In scope (MVP)
- A set of deterministic on-chain checks: owner privileges (mint/pause/blacklist), honeypot via a
  **simulated buy+sell**, LP presence/lock, transfer-tax, proxy/upgradeable.
- A single risk verdict (safe / caution / danger) + the reasons.
- A CLI + a tiny web page (one input, one result).

## Out of scope (later)
ML risk scoring, multi-chain beyond EVM, the paid feed/API, wallet integrations.

## Architecture
RPC `eth_call` simulation for buy/sell + bytecode/ABI checks for owner powers; pure, testable verdict
function over the gathered facts. Accumulate flagged contracts → that dataset becomes a later moat.

## Tech
Node ≥18, an EVM RPC (public), `node:test`. Minimal deps.

## Success test
A known honeypot returns "danger: sell blocked in simulation"; a blue-chip token returns "safe".

## First validation
Distribution, not interviews: ship free, post where traders are, watch usage/shares.
