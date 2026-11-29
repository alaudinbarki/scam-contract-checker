# 02 — Technical Requirement Doc (TRD)

## 1. Stack (measured 2026-11-29)
TypeScript, Node ≥18 (ESM). Zero runtime deps. Dev: `typescript` ^5.6, `tsx` ^4.19, `@types/node`.
Tests via `node:test` (tsx). Build via `tsc` → `dist/`. Hashing via a built-in, vector-verified keccak-256.

## 2. Architecture
Three layers: a pure verdict function `assess(facts)`; a `scanSelectors(bytecode)` over runtime bytecode;
a `gatherFacts(address, {rpcCall})` probe that pulls bytecode + the EIP-1967 slot via an injected
JSON-RPC call. `makeRpcCall(url)` (fetch) is the only network code, used by the CLI.

## 3. Components and responsibilities
- `src/assess.ts` — pure verdict (highest-severity wins; unknown ≠ safe).
- `src/keccak.ts` — dependency-free keccak-256 + `selector(sig)` (verified against known vectors).
- `src/selectors.ts` — curated danger-selector map + `scanSelectors`.
- `src/probe.ts` — `gatherFacts` (eth_getCode + EIP-1967 proxy slot).
- `src/rpc.ts` — JSON-RPC over fetch.
- `src/cli.ts` — `rugcheck <addr> --rpc <url>`.

## 4. Interfaces
CLI: `rugcheck <0x-address> --rpc <https-json-rpc-url>` (or `ETH_RPC_URL`); exits 1 on danger.
Library: `assess`, `scanSelectors`, `gatherFacts`, `makeRpcCall`, `selector`, `keccak256`.

## 5. Non-functional requirements
Deterministic over gathered facts; no network except the user-supplied RPC; keccak correctness gated by tests.

## 6. Integrations and external dependencies
Any EVM JSON-RPC endpoint (user-supplied). No other services.

## 7. Configuration and kill switches
`--rpc <url>` or `ETH_RPC_URL`. No kill switch (read-only tool).

## 8. Environments, build and run
`npm install`; `npm test`; `npm run build` → `dist/`; `bin: rugcheck → dist/cli.js`.

## 9. Links
`01-product-requirement.md`, `03-app-flow.md`, `05-backend-schema.md`
