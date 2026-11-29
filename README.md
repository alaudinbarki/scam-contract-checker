# rugcheck-lite — instant rug/honeypot pre-trade check

> Paste an EVM token/contract address, get a one-glance risk verdict —
> **🟢 safe / 🟡 caution / 🔴 danger** — with the reasons, before you trade it.

```bash
npm install && npm run build
node dist/cli.js 0xYourTokenAddress --rpc https://your-evm-rpc
# add --honeypot for a REAL buy+sell simulation (Uniswap V2 and/or V3):
node dist/cli.js 0xYourTokenAddress --rpc https://your-evm-rpc --honeypot
# other chains + pick the DEX:
node dist/cli.js 0xToken --rpc https://base-rpc.example --honeypot --chain base --dex v3
# or: ETH_RPC_URL=... node dist/cli.js 0x...
```

## What it checks (deterministic, on-chain)

- **Contract exists** — no code at the address → 🔴 (not a real token / self-destructed).
- **Owner powers** (by scanning runtime bytecode for known function selectors):
  **mint** (inflate supply → 🔴), **blacklist** (freeze your sells → 🔴), **pause** transfers (🟡),
  **change fees** after launch (🟡).
- **Upgradeable proxy** (EIP-1967 implementation slot set → 🟡; logic can change under you).
- **Honeypot simulation** (`--honeypot`) — a **real buy then sell** of the token through Uniswap V2 in a
  single `eth_call`: if the sell reverts → 🔴 honeypot; a heavy round-trip loss (>~15%) → high sell tax.
- **Sell tax** — estimated from the round-trip loss when the sim runs (>10% → 🔴, >5% → 🟡).

The verdict takes the **highest severity** signal and lists every reason.

## How the honeypot sim works

`--honeypot` deploys a tiny simulator ([`contracts/HoneypotSim.sol`](contracts/HoneypotSim.sol) for
Uniswap V2, [`contracts/HoneypotSimV3.sol`](contracts/HoneypotSimV3.sol) for V3) via a single `eth_call`
with **no `to`** (contract creation), funds the caller with a **state override**, and sets `value` to a
small buy amount. The constructor buys the token for native, then tries to sell it all back, and returns
`{valueIn, buyOk, bought, sellOk, recovered}` via assembly. V3 tries fee tiers 3000/10000/500/100 to find
a pool. No third-party API — it runs against **your own RPC**.

### Chains & DEX
`--chain` selects the DEX/wrapped-native config, `--dex v2|v3|auto` picks the venue (`auto` = V2 then V3).
Override any address with `--v2-router` / `--v3-router` / `--wrapped`.

| Chain | V2 | V3 | Live-verified here |
|---|---|---|---|
| ethereum (default) | ✓ | ✓ | ✅ |
| base | ✓ | ✓ | ✅ |
| arbitrum | ✓ | ✓ | ✅ |
| bsc (PancakeSwap V2) | ✓ | — | ✅ |
| optimism | — | ✓ | ✅ |
| polygon | — | ✓ | ✅ |

_Live-verified = this repo's author ran a real buy+sell on it: Ethereum (USDC/PEPE V3, LINK V2), Base
(USDbC V3, USDC V2), Arbitrum (USDC V3, ARB V2), Optimism (OP/USDC V3), Polygon (USDC.e/WETH V3, bought
with WMATIC), BSC (CAKE Pancake V2) — all ~0.5–0.6% round-trip = the pool fee. For any chain not listed,
pass `--v3-router`/`--v2-router`/`--wrapped`._

**Requires:** an RPC that supports `eth_call` state overrides (Geth/Erigon/Alchemy/Infura and many public
nodes do). If the buy fails (no liquidity on the chosen DEX) the sim reports sellability **UNVERIFIED**
rather than a false pass.

## Proving the 🔴 red path

A real honeypot address gets rug-pulled/delisted, so it's a bad test dependency. Instead the red path is
proven deterministically: [`fixtures/sim-returns.json`](fixtures/sim-returns.json) holds recorded
simulator returns for each outcome, and [`test/fixtures.test.ts`](test/fixtures.test.ts) runs them
through the **real** `decode → interpret → assess` pipeline — asserting 🔴 **danger** for the sell-revert
(honeypot) and heavy-sell-tax cases, 🟢 for a clean sellable token, and 🟡 (never a false safe) when the
buy fails. The sell-revert fixture is grounded in [`contracts/FixtureHoneypot.sol`](contracts/FixtureHoneypot.sol),
a real, compilable honeypot pattern (buys succeed, sells revert). To check a live address you suspect:
`rugcheck <addr> --rpc <url> --honeypot`.

## What it does NOT do (honest limits)

- Honeypot sim covers **Uniswap V2 + V3** (and PancakeSwap V2 on BSC) across the 6 chains above; other
  DEX families (PancakeSwap V3, Curve, …) aren't covered yet. The round-trip loss includes pool fees +
  slippage, so the sell-tax estimate is approximate.
- Without `--honeypot`, sellability is **unverified** and a token is never called "safe" on that basis alone.
- The selector scan is a **cheap heuristic**: obfuscated/renamed powers can be missed, and a raw
  4-byte match can occasionally false-positive. Treat the result as a first filter.
- It reads public chain state only — no price, liquidity-lock, or holder-distribution analysis yet.

**These are heuristic risk signals, not financial advice.** Do your own research.

## Architecture

`assess(facts)` (pure verdict) ← `gatherFacts(address, {rpcCall})` (bytecode + EIP-1967 slot) +
`simulateHoneypot(address, {rpcCall})` (deployless buy+sell via `eth_call` + state override) ←
`makeRpcCall(url)` (JSON-RPC over fetch). Selectors are derived from signatures with a built-in,
vector-verified keccak-256 (no deps). Per-chain DEX config lives in `src/chains.ts`; the simulators'
creation bytecode in `src/honeypot-bytecode.ts` (compiled from `contracts/HoneypotSim.sol` and
`contracts/HoneypotSimV3.sol` with solc 0.8.26). A web UI is a documented fast-follow.

## Develop

```bash
npm test        # node:test — keccak vectors, selectors, verdict rules, probe, honeypot sim, red-path fixtures
npm run build   # tsc → dist/
```

## License

MIT © 2026 Alauddin (Createch Agency)
