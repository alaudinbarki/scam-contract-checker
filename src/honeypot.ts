/**
 * Real honeypot simulation. Deploys a simulator via a single `eth_call` with no
 * `to` (contract creation), funded by a state-override on the caller's balance,
 * with value = a small buy amount. The constructor atomically BUYS the token for
 * native then tries to SELL it all back, and returns the results — so one call
 * tells us whether a sell is actually possible.
 *
 * Supports Uniswap V2 and V3 (SwapRouter02), across chains via the registry in
 * chains.ts. `dex: "auto"` tries V2 then V3. No third-party API — your RPC only.
 *
 * Requirements (honest): an EVM JSON-RPC that supports `eth_call` state overrides,
 * and the right router/wrapped-native addresses for the chain (defaults in
 * chains.ts; override with v2Router/v3Router/wrapped). V2 needs a router exposing
 * `WETH()`; V3 needs SwapRouter02 + the wrapped-native address.
 */

import type { RpcCall } from "./probe.js";
import { HONEYPOT_SIM_BYTECODE, HONEYPOT_SIM_V3_BYTECODE } from "./honeypot-bytecode.js";
import { resolveChain } from "./chains.js";

export const UNISWAP_V2_ROUTER = "0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D";
const SIM_FROM = "0x000000000000000000000000000000000000d3a1";
const DEFAULT_BUY_WEI = 50_000_000_000_000_000n; // 0.05 native
const FUND_WEI = 1_000_000_000_000_000_000n; // 1 native balance override

export type Dex = "v2" | "v3" | "auto";

function toHex(n: bigint): string {
  return "0x" + n.toString(16);
}
function encodeAddress(addr: string): string {
  return addr.toLowerCase().replace(/^0x/, "").padStart(64, "0");
}

/** V2 simulator create data: bytecode + abi.encode(router, token). */
export function buildCreateData(router: string, token: string): string {
  return HONEYPOT_SIM_BYTECODE + encodeAddress(router) + encodeAddress(token);
}
/** V3 simulator create data: bytecode + abi.encode(router, token, weth). */
export function buildCreateDataV3(router: string, token: string, weth: string): string {
  return HONEYPOT_SIM_V3_BYTECODE + encodeAddress(router) + encodeAddress(token) + encodeAddress(weth);
}

export interface SimRaw {
  valueIn: bigint;
  buyOk: boolean;
  bought: bigint;
  sellOk: boolean;
  recovered: bigint;
}

/** Decode abi.encode(uint256 valueIn, bool buyOk, uint256 bought, bool sellOk, uint256 recovered). */
export function decodeSimResult(hex: string): SimRaw {
  const h = hex.replace(/^0x/, "");
  if (h.length < 64 * 5) throw new Error(`honeypot sim returned too few bytes (${h.length / 2})`);
  const word = (i: number): bigint => BigInt("0x" + h.slice(i * 64, i * 64 + 64));
  return { valueIn: word(0), buyOk: word(1) !== 0n, bought: word(2), sellOk: word(3) !== 0n, recovered: word(4) };
}

export interface HoneypotResult {
  honeypotChecked: boolean;
  buyOk: boolean;
  sellSimFailed: boolean;
  roundTripLossBps?: number;
  sellTaxBps?: number;
  dex?: Dex;
  note: string;
}

const HIGH_LOSS_BPS = 1500;

export function interpret(raw: SimRaw, dex?: Dex): HoneypotResult {
  const tag = dex ? `[${dex}] ` : "";
  if (!raw.buyOk || raw.bought === 0n) {
    return { honeypotChecked: false, buyOk: raw.buyOk, sellSimFailed: false, dex, note: `${tag}could not buy (no ${dex ?? ""} liquidity for this token?) — sellability UNVERIFIED` };
  }
  const lossBps = raw.valueIn > 0n ? Number(((raw.valueIn - raw.recovered) * 10_000n) / raw.valueIn) : 0;
  if (!raw.sellOk) {
    return { honeypotChecked: true, buyOk: true, sellSimFailed: true, roundTripLossBps: lossBps, dex, note: `${tag}bought but SELL REVERTED — honeypot` };
  }
  const res: HoneypotResult = { honeypotChecked: true, buyOk: true, sellSimFailed: false, roundTripLossBps: lossBps, dex, note: `${tag}round-trip loss ~${(lossBps / 100).toFixed(1)}% (includes pool fees + slippage)` };
  if (lossBps >= HIGH_LOSS_BPS) res.sellTaxBps = lossBps;
  return res;
}

export interface HoneypotOptions {
  rpcCall: RpcCall;
  chain?: string;
  dex?: Dex;
  v2Router?: string;
  v3Router?: string;
  wrapped?: string;
  buyAmountWei?: bigint;
}

async function runOne(token: string, dex: "v2" | "v3", routers: { v2?: string; v3?: string; wrapped: string }, opts: HoneypotOptions): Promise<HoneypotResult> {
  const value = opts.buyAmountWei ?? DEFAULT_BUY_WEI;
  let data: string;
  if (dex === "v2") {
    if (!routers.v2) return { honeypotChecked: false, buyOk: false, sellSimFailed: false, dex, note: "[v2] no V2 router configured for this chain" };
    data = buildCreateData(routers.v2, token);
  } else {
    if (!routers.v3) return { honeypotChecked: false, buyOk: false, sellSimFailed: false, dex, note: "[v3] no V3 router configured for this chain" };
    data = buildCreateDataV3(routers.v3, token, routers.wrapped);
  }
  const tx = { from: SIM_FROM, value: toHex(value), data };
  const override = { [SIM_FROM]: { balance: toHex(FUND_WEI) } };
  let result: unknown;
  try {
    result = await opts.rpcCall("eth_call", [tx, "latest", override]);
  } catch (err) {
    return { honeypotChecked: false, buyOk: false, sellSimFailed: false, dex, note: `[${dex}] simulation could not run (RPC rejected it — state overrides supported?): ${(err as Error).message}` };
  }
  if (typeof result !== "string" || result === "0x") {
    return { honeypotChecked: false, buyOk: false, sellSimFailed: false, dex, note: `[${dex}] simulation reverted before returning (no liquidity / unsupported) — UNVERIFIED` };
  }
  return interpret(decodeSimResult(result), dex);
}

/** Run the live simulation for `token`. Throws only on an unknown chain. */
export async function simulateHoneypot(token: string, opts: HoneypotOptions): Promise<HoneypotResult> {
  const chain = opts.chain ? resolveChain(opts.chain) : resolveChain("ethereum");
  const routers = {
    v2: opts.v2Router ?? chain.v2Router,
    v3: opts.v3Router ?? chain.v3Router,
    wrapped: opts.wrapped ?? chain.wrappedNative,
  };
  const dex: Dex = opts.dex ?? "auto";
  const order: ("v2" | "v3")[] = dex === "auto" ? ["v2", "v3"] : [dex];

  let last: HoneypotResult | undefined;
  for (const d of order) {
    if (d === "v2" && !routers.v2) continue;
    if (d === "v3" && !routers.v3) continue;
    const r = await runOne(token, d, routers, opts);
    if (r.honeypotChecked) return r; // conclusive: a sell was actually tested
    last = r;
  }
  return last ?? { honeypotChecked: false, buyOk: false, sellSimFailed: false, note: `no ${dex} router configured for chain ${chain.name}` };
}
