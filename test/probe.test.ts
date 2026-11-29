import { test } from "node:test";
import assert from "node:assert/strict";
import { gatherFacts, EIP1967_IMPL_SLOT, type RpcCall } from "../src/probe.js";
import { selector } from "../src/keccak.js";

function mockRpc(code: string, implSlot: string): RpcCall {
  return async (method, params) => {
    if (method === "eth_getCode") return code;
    if (method === "eth_getStorageAt") {
      assert.equal((params as string[])[1], EIP1967_IMPL_SLOT);
      return implSlot;
    }
    throw new Error("unexpected method " + method);
  };
}

const ZERO_SLOT = "0x" + "0".repeat(64);

test("no code at address → hasCode false, honeypot not checked", async () => {
  const facts = await gatherFacts("0xabc", { rpcCall: mockRpc("0x", ZERO_SLOT) });
  assert.equal(facts.hasCode, false);
  assert.equal(facts.honeypotChecked, false);
});

test("bytecode with a mint selector → ownerCanMint; zero impl slot → not proxy", async () => {
  const code = "0x6080" + selector("mint(address,uint256)") + "00";
  const facts = await gatherFacts("0xabc", { rpcCall: mockRpc(code, ZERO_SLOT) });
  assert.equal(facts.hasCode, true);
  assert.equal(facts.ownerCanMint, true);
  assert.equal(facts.isProxy, false);
});

test("non-zero EIP-1967 impl slot → isProxy true", async () => {
  const code = "0x6080604052";
  const slot = "0x" + "0".repeat(24) + "1111111111111111111111111111111111111111";
  const facts = await gatherFacts("0xabc", { rpcCall: mockRpc(code, slot) });
  assert.equal(facts.isProxy, true);
});
