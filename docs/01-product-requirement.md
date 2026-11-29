# 01 — Product Requirement Doc (PRD)

## 1. What this is
`rugcheck-lite` takes an EVM token/contract address, gathers deterministic on-chain facts, and returns a
single risk verdict (safe / caution / danger) with reasons — a fast pre-trade check. Free OSS for
traders; the eventual value is selling a continuously-updated flagged-contract feed/API to wallets and
exchanges.

## 2. Who it is for (personas)
| Persona | Their job | What they need | Must never have to do |
|---|---|---|---|
| Retail trader | avoid rugs/honeypots | an instant verdict before buying | read bytecode by hand |
| Wallet/exchange | protect users | a feed/API of flagged contracts | trust an opaque score |

## 3. Problems it solves
- "Is this token a honeypot / rug?" → owner-power + proxy + (future) honeypot signals → one verdict.
- Rising AI-generated contract spam → cheap, deterministic first-pass filter.

## 4. Goals and metrics
| Goal | Metric | Measured where | Value (2026-11-29) |
|---|---|---|---|
| Correct verdict logic | unit tests | `npm test` | 16/16 |
| Works on real chain | flags USDT blacklist+pause | live run vs Ethereum RPC | confirmed |

## 5. In scope / out of scope
| In scope | Out of scope (and why) |
|---|---|
| owner-power selector scan, EIP-1967 proxy, pure verdict, CLI | full honeypot buy/sell simulation — needs a forking provider |
| | ML scoring, paid feed/API, wallet integrations — fast-follow |

## 6. Constraints and non-negotiables
- Heuristic risk signals, NOT financial advice — stated in output.
- Unknown signals never upgrade to "safe".
- No secrets; reads only public chain state via an RPC URL the user supplies.

## 7. Success and stop conditions
- Done when: a known honeypot/blacklister returns danger with reasons; a clean token returns safe.
- Stop and ask before: presenting a verdict as financial advice or a guarantee.

## 8. Links
`02-technical-requirement.md`, `03-app-flow.md`, `06-implementation-plan.md`
