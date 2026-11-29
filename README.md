# rugcheck-lite — instant rug/honeypot pre-trade check

> Paste an EVM token/contract address, get a one-glance risk verdict —
> **🟢 safe / 🟡 caution / 🔴 danger** — with the reasons, before you trade it.

```bash
npm install && npm run build
node dist/cli.js 0xYourTokenAddress --rpc https://your-evm-rpc
# or: ETH_RPC_URL=... node dist/cli.js 0x...
```

## What it checks (deterministic, on-chain)

- **Contract exists** — no code at the address → 🔴 (not a real token / self-destructed).
- **Owner powers** (by scanning runtime bytecode for known function selectors):
  **mint** (inflate supply → 🔴), **blacklist** (freeze your sells → 🔴), **pause** transfers (🟡),
  **change fees** after launch (🟡).
- **Upgradeable proxy** (EIP-1967 implementation slot set → 🟡; logic can change under you).
- **Sell tax** if supplied (>10% → 🔴, >5% → 🟡).

The verdict takes the **highest severity** signal and lists every reason.

## What it does NOT do (honest limits)

- **Full honeypot buy/sell simulation** (actually simulating a trade) needs a forking provider and is
  **not** in this MVP. When it hasn't run, the tool says sellability is **unverified** and will not
  call a token "safe" on that basis alone.
- The selector scan is a **cheap heuristic**: obfuscated/renamed powers can be missed, and a raw
  4-byte match can occasionally false-positive. Treat the result as a first filter.
- It reads only public chain state — no price, liquidity-lock, or holder-distribution analysis yet.

**These are heuristic risk signals, not financial advice.** Do your own research.

## Architecture

`assess(facts)` (pure verdict) ← `gatherFacts(address, {rpcCall})` (bytecode + EIP-1967 slot) ←
`makeRpcCall(url)` (JSON-RPC over fetch). Selectors are derived from signatures with a built-in,
vector-verified keccak-256 (no deps). A web UI is a documented fast-follow.

## Develop

```bash
npm test        # node:test — keccak vectors, selector scan, verdict rules, probe
npm run build   # tsc → dist/
```

## License

MIT © 2026 Alauddin (Createch Agency)
