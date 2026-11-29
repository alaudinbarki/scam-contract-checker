# Honeypot-sim fixtures

`sim-returns.json` holds raw `eth_call` return bytes of the honeypot simulators
(`contracts/HoneypotSim.sol` / `HoneypotSimV3.sol`), one per outcome. `test/fixtures.test.ts`
runs each through the **real** pipeline — `decodeSimResult` → `interpret` → `assess` — and asserts the
final verdict, so the 🔴 sell-revert ("honeypot"), 🔴 high-tax, 🟢 clean, and 🟡 unverified paths are all
proven deterministically.

**Why a recorded fixture, not a live address:** a real honeypot's address gets rug-pulled or delisted,
which would make the test rot and give false confidence. The sell-revert fixture is instead grounded in
[`../contracts/FixtureHoneypot.sol`](../contracts/FixtureHoneypot.sol) — a real, compilable honeypot
pattern (buys succeed, sells revert) — and the sim's live correctness on **non**-honeypots is proven by
the multi-chain live runs documented in the README. To check any address you suspect, run the live sim:
`rugcheck <addr> --rpc <url> --honeypot`.
