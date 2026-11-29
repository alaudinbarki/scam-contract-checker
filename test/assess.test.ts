import { test } from "node:test";
import assert from "node:assert/strict";
import { assess, type Facts } from "../src/assess.js";

const base: Facts = { hasCode: true, honeypotChecked: true };

test("clean contract with honeypot checked is safe", () => {
  const v = assess({ ...base });
  assert.equal(v.level, "safe");
});

test("no code at address is danger", () => {
  const v = assess({ ...base, hasCode: false });
  assert.equal(v.level, "danger");
  assert.match(v.reasons.join(" "), /no contract code/i);
});

test("failed sell simulation is danger (honeypot)", () => {
  const v = assess({ ...base, sellSimFailed: true });
  assert.equal(v.level, "danger");
  assert.match(v.reasons.join(" "), /honeypot|sell/i);
});

test("blacklist power is danger", () => {
  assert.equal(assess({ ...base, ownerCanBlacklist: true }).level, "danger");
});

test("unlimited mint is danger", () => {
  assert.equal(assess({ ...base, ownerCanMint: true }).level, "danger");
});

test("high sell tax is danger, moderate is caution", () => {
  assert.equal(assess({ ...base, sellTaxBps: 1500 }).level, "danger");
  assert.equal(assess({ ...base, sellTaxBps: 700 }).level, "caution");
  assert.equal(assess({ ...base, sellTaxBps: 100 }).level, "safe");
});

test("pause / setFees / proxy are caution", () => {
  assert.equal(assess({ ...base, ownerCanPause: true }).level, "caution");
  assert.equal(assess({ ...base, ownerCanSetFees: true }).level, "caution");
  assert.equal(assess({ ...base, isProxy: true }).level, "caution");
});

test("unknown honeypot status never yields safe — at most caution", () => {
  const v = assess({ hasCode: true, honeypotChecked: false });
  assert.notEqual(v.level, "safe");
  assert.match(v.signals.join(" "), /honeypot.*not|not.*checked/i);
});

test("highest severity wins and reasons accumulate", () => {
  const v = assess({ ...base, ownerCanBlacklist: true, ownerCanPause: true, isProxy: true });
  assert.equal(v.level, "danger");
  assert.ok(v.reasons.length >= 1);
});
