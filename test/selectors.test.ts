import { test } from "node:test";
import assert from "node:assert/strict";
import { keccak256Hex, selector } from "../src/keccak.js";
import { scanSelectors, DANGER_SELECTORS } from "../src/selectors.js";

test("keccak256 matches known vectors (proves the implementation)", () => {
  assert.equal(keccak256Hex(""), "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470");
  // well-known ERC-20 selectors
  assert.equal(selector("transfer(address,uint256)"), "a9059cbb");
  assert.equal(selector("mint(address,uint256)"), "40c10f19");
  assert.equal(selector("pause()"), "8456cb59");
});

test("scanSelectors flags a mint selector embedded in bytecode", () => {
  const mintSel = selector("mint(address,uint256)"); // 40c10f19
  const code = "0x6080604052" + "63" + mintSel + "deadbeef";
  const r = scanSelectors(code);
  assert.equal(r.ownerCanMint, true);
  assert.ok(r.matched.includes(mintSel));
});

test("scanSelectors returns all-false for clean bytecode", () => {
  const r = scanSelectors("0x6080604052348015600f57600080fd");
  assert.equal(r.ownerCanMint, false);
  assert.equal(r.ownerCanPause, false);
  assert.equal(r.ownerCanBlacklist, false);
  assert.equal(r.ownerCanSetFees, false);
});

test("the danger-selector map is non-empty and 8-hex keyed", () => {
  const keys = Object.keys(DANGER_SELECTORS);
  assert.ok(keys.length >= 5);
  for (const k of keys) assert.match(k, /^[0-9a-f]{8}$/);
});
