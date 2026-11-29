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
