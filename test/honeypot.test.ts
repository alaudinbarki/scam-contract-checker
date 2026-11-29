import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeSimResult, interpret, buildCreateData, simulateHoneypot, UNISWAP_V2_ROUTER } from "../src/honeypot.js";
import { HONEYPOT_SIM_BYTECODE } from "../src/honeypot-bytecode.js";
import type { RpcCall } from "../src/probe.js";

function w(n: bigint): string {
  return n.toString(16).padStart(64, "0");
}
function encodeReturn(valueIn: bigint, buyOk: boolean, bought: bigint, sellOk: boolean, recovered: bigint): string {
  return "0x" + w(valueIn) + w(buyOk ? 1n : 0n) + w(bought) + w(sellOk ? 1n : 0n) + w(recovered);
}
const BUY = 50_000_000_000_000_000n; // 0.05 ETH

test("buildCreateData = bytecode + abi-encoded (router, token)", () => {
  const data = buildCreateData(UNISWAP_V2_ROUTER, "0x1111111111111111111111111111111111111111");
  assert.ok(data.startsWith(HONEYPOT_SIM_BYTECODE));
  assert.ok(data.toLowerCase().endsWith("7a250d5630b4cf539739df2c5dacb4c659f2488d".padStart(64, "0") + "1111111111111111111111111111111111111111".padStart(64, "0")));
});

test("decodeSimResult parses the five ABI words", () => {
  const r = decodeSimResult(encodeReturn(BUY, true, 1234n, true, 49_700_000_000_000_000n));
  assert.equal(r.valueIn, BUY);
  assert.equal(r.buyOk, true);
  assert.equal(r.bought, 1234n);
  assert.equal(r.sellOk, true);
  assert.equal(r.recovered, 49_700_000_000_000_000n);
});

test("interpret: bought but sell reverted ⇒ honeypot (sellSimFailed)", () => {
  const h = interpret({ valueIn: BUY, buyOk: true, bought: 1000n, sellOk: false, recovered: 0n });
  assert.equal(h.honeypotChecked, true);
  assert.equal(h.sellSimFailed, true);
  assert.match(h.note, /honeypot|sell reverted/i);
});

test("interpret: clean round-trip ⇒ checked, not failed, small loss, no tax flag", () => {
  const h = interpret({ valueIn: BUY, buyOk: true, bought: 1000n, sellOk: true, recovered: 49_700_000_000_000_000n });
  assert.equal(h.honeypotChecked, true);
  assert.equal(h.sellSimFailed, false);
  assert.ok(h.roundTripLossBps !== undefined && h.roundTripLossBps < 100);
  assert.equal(h.sellTaxBps, undefined);
});

test("interpret: heavy round-trip loss ⇒ flagged as high sell tax", () => {
  const h = interpret({ valueIn: BUY, buyOk: true, bought: 1000n, sellOk: true, recovered: 40_000_000_000_000_000n }); // 20% loss
  assert.ok(h.sellTaxBps !== undefined && h.sellTaxBps >= 1500);
});

test("interpret: buy failed (no V2 liquidity) ⇒ UNVERIFIED, not flagged", () => {
  const h = interpret({ valueIn: BUY, buyOk: false, bought: 0n, sellOk: false, recovered: 0n });
  assert.equal(h.honeypotChecked, false);
  assert.equal(h.sellSimFailed, false);
  assert.match(h.note, /unverified|liquidity/i);
});

test("simulateHoneypot wires an eth_call with a state override and decodes it", async () => {
  let sawOverride = false;
  const rpc: RpcCall = async (method, params) => {
    assert.equal(method, "eth_call");
    const [tx, block, override] = params as [Record<string, unknown>, string, Record<string, unknown>];
    assert.equal(block, "latest");
    assert.ok(typeof (tx as { data: string }).data === "string");
    assert.equal((tx as { to?: string }).to, undefined, "must be a contract-creation call (no `to`)");
    sawOverride = override && typeof override === "object" && Object.keys(override).length > 0;
    assert.ok(sawOverride, "must fund the caller via state override");
    return encodeReturn(BUY, true, 1000n, false, 0n); // honeypot
  };
  const h = await simulateHoneypot("0x2222222222222222222222222222222222222222", { rpcCall: rpc });
  assert.equal(h.sellSimFailed, true);
});

test("simulateHoneypot: a reverted call (0x) ⇒ UNVERIFIED, never a false pass", async () => {
  const rpc: RpcCall = async () => "0x";
  const h = await simulateHoneypot("0x3333333333333333333333333333333333333333", { rpcCall: rpc });
  assert.equal(h.honeypotChecked, false);
  assert.equal(h.sellSimFailed, false);
});

// --- V3 + chain selector + auto (added with the V3 extension) ---
import { buildCreateDataV3, simulateHoneypot as sim } from "../src/honeypot.js";
import { HONEYPOT_SIM_V3_BYTECODE } from "../src/honeypot-bytecode.js";
import { resolveChain, CHAINS } from "../src/chains.js";

test("resolveChain returns known chains and throws on unknown", () => {
  assert.equal(resolveChain("ethereum").chainId, 1);
  assert.equal(CHAINS.ethereum.liveVerified, true);
  assert.throws(() => resolveChain("dogechain-xyz"), /unknown chain/i);
});

test("buildCreateDataV3 = v3 bytecode + abi(router, token, weth)", () => {
  const d = buildCreateDataV3("0x1111111111111111111111111111111111111111", "0x2222222222222222222222222222222222222222", "0x3333333333333333333333333333333333333333");
  assert.ok(d.startsWith(HONEYPOT_SIM_V3_BYTECODE));
  assert.ok(d.toLowerCase().endsWith("3".repeat(40).padStart(64, "0")));
});

test("dex=v3 runs the V3 simulator", async () => {
  const rpc: RpcCall = async (_m, params) => {
    const data = (params as [{ data: string }])[0].data;
    assert.ok(data.startsWith(HONEYPOT_SIM_V3_BYTECODE), "should use V3 bytecode");
    return encodeReturn(BUY, true, 1000n, true, 49_700_000_000_000_000n);
  };
  const h = await sim("0x4444444444444444444444444444444444444444", { rpcCall: rpc, dex: "v3" });
  assert.equal(h.honeypotChecked, true);
  assert.equal(h.dex, "v3");
});

test("dex=auto falls back from V2 (no liquidity) to V3", async () => {
  const rpc: RpcCall = async (_m, params) => {
    const data = (params as [{ data: string }])[0].data;
    if (data.startsWith(HONEYPOT_SIM_V3_BYTECODE)) return encodeReturn(BUY, true, 1000n, true, 49_700_000_000_000_000n); // v3 clean
    return encodeReturn(BUY, false, 0n, false, 0n); // v2 no liquidity
  };
  const h = await sim("0x5555555555555555555555555555555555555555", { rpcCall: rpc, dex: "auto" });
  assert.equal(h.honeypotChecked, true);
  assert.equal(h.dex, "v3", "auto should use V3 after V2 buy failed");
});

test("a chain with no V3 router + dex=v3 ⇒ UNVERIFIED (no config)", async () => {
  const rpc: RpcCall = async () => encodeReturn(BUY, true, 1n, true, 1n);
  const h = await sim("0x6666666666666666666666666666666666666666", { rpcCall: rpc, chain: "bsc", dex: "v3" });
  assert.equal(h.honeypotChecked, false);
  assert.match(h.note, /no V3 router/i);
});
