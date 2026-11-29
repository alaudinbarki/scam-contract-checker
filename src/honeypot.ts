/**
 * Real honeypot simulation. Deploys the HoneypotSim contract via a single
 * `eth_call` with no `to` (contract creation), funded by a state-override on the
 * caller's balance, and value = a small buy amount. The constructor atomically
 * BUYS the token for ETH then tries to SELL it all back through Uniswap V2, and
 * returns the results — so one call tells us whether a sell is actually possible.
 *
 * Requirements (honest): an EVM JSON-RPC that supports `eth_call` state overrides
 * (Geth/Erigon/Alchemy/Infura/many public nodes do), Uniswap-V2-style liquidity,
 * and mainnet defaults (router/amount overridable). No third-party API — your RPC only.
 */

import type { RpcCall } from "./probe.js";
import { HONEYPOT_SIM_BYTECODE } from "./honeypot-bytecode.js";

// Uniswap V2 router (Ethereum mainnet). The contract reads WETH() from it.
export const UNISWAP_V2_ROUTER = "0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D";
const SIM_FROM = "0x000000000000000000000000000000000000d3a1"; // arbitrary caller
const DEFAULT_BUY_WEI = 50_000_000_000_000_000n; // 0.05 ETH
const FUND_WEI = 1_000_000_000_000_000_000n; // 1 ETH balance override

function toHex(n: bigint): string {
  return "0x" + n.toString(16);
}
function pad32(hexNo0x: string): string {
  return hexNo0x.toLowerCase().replace(/^0x/, "").padStart(64, "0");
}
function encodeAddress(addr: string): string {
  return pad32(addr.replace(/^0x/, ""));
}

/** creation bytecode + abi.encode(router, token) */
export function buildCreateData(router: string, token: string): string {
  return HONEYPOT_SIM_BYTECODE + encodeAddress(router) + encodeAddress(token);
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
  return {
    valueIn: word(0),
    buyOk: word(1) !== 0n,
    bought: word(2),
    sellOk: word(3) !== 0n,
    recovered: word(4),
  };
}

export interface HoneypotResult {
  honeypotChecked: boolean; // true only if we actually got to test a sell
  buyOk: boolean;
  sellSimFailed: boolean; // bought but could NOT sell → classic honeypot
  roundTripLossBps?: number; // (valueIn - recovered)/valueIn, incl. pool fees + slippage
  sellTaxBps?: number; // only set when the loss is clearly beyond fees (heuristic)
  note: string;
}

const HIGH_LOSS_BPS = 1500; // ~15% round-trip loss ⇒ treat as high tax (above fees/slippage)

export function interpret(raw: SimRaw): HoneypotResult {
  if (!raw.buyOk || raw.bought === 0n) {
    return {
      honeypotChecked: false,
      buyOk: raw.buyOk,
      sellSimFailed: false,
      note: "could not buy (no Uniswap-V2 liquidity for this token?) — sellability UNVERIFIED",
    };
  }
  const lossBps = raw.valueIn > 0n ? Number(((raw.valueIn - raw.recovered) * 10_000n) / raw.valueIn) : 0;
  if (!raw.sellOk) {
    return { honeypotChecked: true, buyOk: true, sellSimFailed: true, roundTripLossBps: lossBps, note: "bought but SELL REVERTED — honeypot" };
  }
  const res: HoneypotResult = {
    honeypotChecked: true,
    buyOk: true,
    sellSimFailed: false,
    roundTripLossBps: lossBps,
    note: `round-trip loss ~${(lossBps / 100).toFixed(1)}% (includes pool fees + slippage)`,
  };
  if (lossBps >= HIGH_LOSS_BPS) res.sellTaxBps = lossBps;
  return res;
}

export interface HoneypotOptions {
  rpcCall: RpcCall;
  router?: string;
  buyAmountWei?: bigint;
}

/** Run the live simulation for `token`. Throws only on an RPC transport error. */
export async function simulateHoneypot(token: string, opts: HoneypotOptions): Promise<HoneypotResult> {
  const router = opts.router ?? UNISWAP_V2_ROUTER;
  const value = opts.buyAmountWei ?? DEFAULT_BUY_WEI;
  const tx = { from: SIM_FROM, value: toHex(value), data: buildCreateData(router, token) };
  const override = { [SIM_FROM]: { balance: toHex(FUND_WEI) } };

  let result: unknown;
  try {
    result = await opts.rpcCall("eth_call", [tx, "latest", override]);
  } catch (err) {
    return {
      honeypotChecked: false,
      buyOk: false,
      sellSimFailed: false,
      note: `simulation could not run (RPC rejected it — state overrides supported?): ${(err as Error).message}`,
    };
  }
  if (typeof result !== "string" || result === "0x") {
    return { honeypotChecked: false, buyOk: false, sellSimFailed: false, note: "simulation reverted before returning (no liquidity / unsupported token) — UNVERIFIED" };
  }
  return interpret(decodeSimResult(result));
}
