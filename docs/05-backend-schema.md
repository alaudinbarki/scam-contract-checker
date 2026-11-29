# 05 — Backend Schema Doc

## 1. Data store
None. Stateless; reads public chain state per invocation. (A flagged-contract dataset is a future feature.)

## 2. Entities
`Facts` (hasCode, ownerCanMint/Pause/Blacklist/SetFees, isProxy, sellSimFailed?, sellTaxBps?, honeypotChecked),
`Verdict` (level, reasons[], signals[]). Honeypot sim: `SimRaw` (valueIn, buyOk, bought, sellOk, recovered)
and `HoneypotResult` (honeypotChecked, buyOk, sellSimFailed, roundTripLossBps?, sellTaxBps?, dex?, note);
`ChainConfig` (name, chainId, wrappedNative, v2Router?, v3Router?, liveVerified) in `src/chains.ts`. In-memory only.

## 3. Relationships
`assess(facts) → verdict`; `scanSelectors(bytecode) → partial facts`.

## 4. Tenancy, roles and authorization
Single local invocation; none.

## 5. Indexes and constraints
N/A.

## 6. Retention and erasure
Nothing persisted.

## 7. Secrets at rest
None. The RPC URL is supplied at call time; not stored.

## 8. API contracts
JSON-RPC: `eth_getCode`, `eth_getStorageAt` (EIP-1967 impl slot
`0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc`), and `eth_call` with a
contract-creation tx (no `to`) + a state override funding the caller's balance for the honeypot sim;
the sim returns `abi.encode(uint256 valueIn, bool buyOk, uint256 bought, bool sellOk, uint256 recovered)`.

## 9. Hazards
Selector substring match can false-positive; honeypot sellability unverified unless simulated (future).

## 10. Links
`02-technical-requirement.md`
