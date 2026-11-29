# rugcheck-lite — Implementation Plan

**Goal:** Given an EVM token/contract address, gather deterministic on-chain facts and return a single
risk verdict (safe / caution / danger) with reasons, before someone trades it. Spec: [`./MVP-SPEC.md`](./MVP-SPEC.md).

**Architecture:** Three layers. (1) A **pure verdict function** `assess(facts) → verdict` — the core,
fully unit-tested. (2) A **selector scan** over runtime bytecode to detect dangerous owner powers
(mint/pause/blacklist/setFee) from a curated known-selector map — pure, testable. (3) A **probe** that
pulls bytecode + the EIP-1967 proxy slot via an injected JSON-RPC call and assembles the facts. The RPC
client is a thin fetch wrapper used only by the CLI.

**Tech:** TypeScript, Node ≥18 (ESM). No runtime deps (`node:test`, built-in `fetch`).

## Honesty constraints
- Verdicts are **heuristic risk signals, not financial advice** — say so.
- Full honeypot buy/sell **simulation is out of MVP scope** (needs a forking provider); the probe marks
  it "not run" rather than faking a pass. `assess` treats unknown signals as unknown, never as safe.
- Known-selector scan can miss obfuscated/renamed powers — documented as a limitation.

## Tasks (TDD each)
### Task 1 — Pure verdict (`src/assess.ts`, `test/assess.test.ts`)
`Facts = {hasCode:boolean; ownerCanMint?:boolean; ownerCanPause?:boolean; ownerCanBlacklist?:boolean;
ownerCanSetFees?:boolean; isProxy?:boolean; sellSimFailed?:boolean; sellTaxBps?:number; honeypotChecked:boolean}`.
`Verdict = {level:"safe"|"caution"|"danger"; reasons:string[]; signals:string[]}`.
Rules → highest level wins: no code → danger; sellSimFailed → danger (honeypot); ownerCanBlacklist →
danger; ownerCanMint → danger (unlimited supply); sellTaxBps>1000 → danger, >500 → caution;
ownerCanPause/ownerCanSetFees/isProxy → caution; honeypot not checked → add a caution-level caveat.
No red/amber signals and honeypot checked clean → safe.

### Task 2 — Selector scan (`src/selectors.ts`, `test/selectors.test.ts`)
Curated `DANGER_SELECTORS` map (4-byte hex → power name, pre-computed keccak selectors for common
mint/pause/blacklist/setFee signatures). `scanSelectors(bytecodeHex) → {ownerCanMint, ...}` by substring
match of the 4-byte selector in the runtime bytecode. Pure.

### Task 3 — Probe (`src/probe.ts`, `test/probe.test.ts`)
`gatherFacts(address, {rpcCall})` where `rpcCall(method, params)` is injected. Reads `eth_getCode`
(→ hasCode + selector scan) and `eth_getStorageAt` at the EIP-1967 impl slot (→ isProxy). `honeypotChecked:false`.
Testable with a mock rpcCall returning canned bytecode/storage.

### Task 4 — RPC + CLI (`src/rpc.ts`, `src/cli.ts`)
`rpcCall` over `fetch` (JSON-RPC). CLI: `rugcheck <address> --rpc <url>` → gatherFacts → assess → print
level + reasons; exit 1 on danger. A tiny web page is a documented fast-follow (not in MVP).

### Task 5 — Package, README, MIT.
Honest README: what it checks, what it can't (full honeypot sim), "not financial advice".

## Review focus
Unknown signals never upgrade to "safe" (T1); no-code → danger (T1); selector match is exact 4-byte (T2);
probe tolerates "0x"/empty code (T3).
