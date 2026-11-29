# 03 — App Flow Doc

## 1. Screen and route map
No GUI. One CLI command: `rugcheck <address> --rpc <url>`. A one-input web page is a documented fast-follow.

## 2. Primary journeys
### Journey 1 — check a token
address + RPC → `gatherFacts` (eth_getCode → selector scan; EIP-1967 slot → proxy?) → `assess` → prints
level + reasons + notes; exits 1 on danger.
### Journey 2 — honeypot simulation (`--honeypot`)
`simulateHoneypot` deploys the simulator via one `eth_call` (no `to`, state-override funds the caller),
which buys the token for ETH then tries to sell it back. Sell reverts → danger (honeypot); heavy
round-trip loss → high sell tax; buy fails (no V2 liquidity) → sellability UNVERIFIED (not flagged).

## 3. States every view must handle
safe / caution / danger; no-code address (danger); RPC error (fatal, exit 1); honeypot-not-checked (noted).

## 4. Transitions
None (single-shot command).

## 5. Edge cases that were actually found
Public RPCs vary: some return HTTP 525 or require an API key; the CLI tries the given endpoint and errors
clearly. A raw 4-byte selector match can false-positive (documented heuristic). `0x`/empty code → danger.

## 6. Authorization gates in the flow
None — read-only public data.

## 7. Links
`02-technical-requirement.md`, `01-product-requirement.md`
