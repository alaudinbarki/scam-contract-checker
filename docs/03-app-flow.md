# 03 — App Flow Doc

## 1. Screen and route map
No GUI. One CLI command: `rugcheck <address> --rpc <url>`. A one-input web page is a documented fast-follow.

## 2. Primary journeys
### Journey 1 — check a token
address + RPC → `gatherFacts` (eth_getCode → selector scan; EIP-1967 slot → proxy?) → `assess` → prints
level + reasons + notes; exits 1 on danger.
### Journey 2 — honeypot simulation (`--honeypot [--chain] [--dex]`)
`simulateHoneypot` resolves the chain's DEX config, then deploys the V2 and/or V3 simulator via one
`eth_call` each (no `to`, state-override funds the caller), buying the token for native then selling it
back. `--dex auto` tries V2 then V3 and returns the first venue where a sell was actually tested. Sell
reverts → danger (honeypot); heavy round-trip loss → high sell tax; buy fails on all tried venues
(no liquidity) → sellability UNVERIFIED (not flagged).

## 3. States every view must handle
safe / caution / danger; no-code address (danger); RPC error (fatal, exit 1); honeypot-not-checked (noted).

## 4. Transitions
None (single-shot command).

## 4a. Red-path proof (fixtures)
`fixtures/sim-returns.json` + `test/fixtures.test.ts` drive recorded sim returns through the real
decode→interpret→assess pipeline: sell-revert and heavy-tax → danger; clean → safe; buy-failed →
unverified (never a false safe). Grounded in `contracts/FixtureHoneypot.sol` (a real honeypot pattern).

## 5. Edge cases that were actually found
Public RPCs vary: some return HTTP 525 or require an API key; the CLI tries the given endpoint and errors
clearly. A raw 4-byte selector match can false-positive (documented heuristic). `0x`/empty code → danger.

## 6. Authorization gates in the flow
None — read-only public data.

## 7. Links
`02-technical-requirement.md`, `01-product-requirement.md`
