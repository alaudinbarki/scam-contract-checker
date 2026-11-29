# rugcheck-lite — instant rug/honeypot pre-trade check

> Paste an EVM token/contract address, get a one-glance risk verdict —
> **🟢 safe / 🟡 caution / 🔴 danger** — with the reasons, before you trade it.

```bash
npm install && npm run build
node dist/cli.js 0xYourTokenAddress --rpc https://your-evm-rpc
# add --honeypot for a REAL buy+sell simulation:
node dist/cli.js 0xYourTokenAddress --rpc https://your-evm-rpc --honeypot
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

`--honeypot` deploys a tiny simulator ([`contracts/HoneypotSim.sol`](contracts/HoneypotSim.sol)) via a
single `eth_call` with **no `to`** (contract creation), funds the caller with a **state override**, and
sets `value` to a small buy amount. The constructor buys the token for ETH, then tries to sell it all
back, and returns `{valueIn, buyOk, bought, sellOk, recovered}` via assembly. No third-party API — it
runs against **your own RPC**. Verified live on mainnet (SHIB/PEPE/LINK/UNI buy+sell with ~0.6%
round-trip loss = Uniswap V2's 2×0.3% fee).

**Requires:** an RPC that supports `eth_call` state overrides (Geth/Erigon/Alchemy/Infura and many
public nodes do), Uniswap-V2-style liquidity, Ethereum mainnet by default. If the buy fails (no V2
liquidity) the sim reports sellability **UNVERIFIED** rather than a false pass.

## What it does NOT do (honest limits)

- Honeypot sim is **Uniswap V2 + mainnet** only for now; V3-only tokens / other chains / other DEXes are
  fast-follow. The round-trip loss includes pool fees + slippage, so the sell-tax estimate is approximate.
- Without `--honeypot`, sellability is **unverified** and a token is never called "safe" on that basis alone.
- The selector scan is a **cheap heuristic**: obfuscated/renamed powers can be missed, and a raw
  4-byte match can occasionally false-positive. Treat the result as a first filter.
- It reads public chain state only — no price, liquidity-lock, or holder-distribution analysis yet.

**These are heuristic risk signals, not financial advice.** Do your own research.

## Architecture

`assess(facts)` (pure verdict) ← `gatherFacts(address, {rpcCall})` (bytecode + EIP-1967 slot) +
`simulateHoneypot(address, {rpcCall})` (deployless buy+sell via `eth_call` + state override) ←
`makeRpcCall(url)` (JSON-RPC over fetch). Selectors are derived from signatures with a built-in,
vector-verified keccak-256 (no deps). The simulator's creation bytecode lives in
`src/honeypot-bytecode.ts` (compiled from `contracts/HoneypotSim.sol` with solc 0.8.26). A web UI is a
documented fast-follow.

## Develop

```bash
npm test        # node:test — keccak vectors, selector scan, verdict rules, probe
npm run build   # tsc → dist/
```

## License

MIT © 2026 Alauddin (Createch Agency)
