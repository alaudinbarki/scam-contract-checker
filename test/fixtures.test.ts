import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { decodeSimResult, interpret } from "../src/honeypot.js";
import { assess, type Facts } from "../src/assess.js";

const here = dirname(fileURLToPath(import.meta.url));
const fx = JSON.parse(readFileSync(join(here, "..", "fixtures", "sim-returns.json"), "utf8")) as Record<string, { hex: string; expect: string }>;

/** Run a recorded sim return through the real pipeline, exactly as the CLI does. */
function verdictFromFixture(hex: string) {
  const h = interpret(decodeSimResult(hex));
  const facts: Facts = {
    hasCode: true,
    honeypotChecked: h.honeypotChecked,
    sellSimFailed: h.sellSimFailed,
    sellTaxBps: h.sellTaxBps,
  };
  return { h, v: assess(facts) };
}

test("RED path: a known-honeypot-shaped return → danger, 'sell reverted'", () => {
  const { h, v } = verdictFromFixture(fx.honeypot_sell_revert.hex);
  assert.equal(h.sellSimFailed, true);
  assert.equal(v.level, "danger");
  assert.match(v.reasons.join(" "), /honeypot|sell/i);
});

test("RED path: a heavy-sell-tax return → danger", () => {
  const { v } = verdictFromFixture(fx.high_sell_tax.hex);
  assert.equal(v.level, "danger");
});

test("GREEN path: a clean sellable return → honeypot does not flag it", () => {
  const { h, v } = verdictFromFixture(fx.clean_sellable.hex);
  assert.equal(h.sellSimFailed, false);
  assert.equal(h.honeypotChecked, true);
  assert.equal(v.level, "safe");
});

test("AMBER path: buy failed (no liquidity) → never a false safe", () => {
  const { h, v } = verdictFromFixture(fx.no_liquidity.hex);
  assert.equal(h.honeypotChecked, false);
  assert.notEqual(v.level, "safe");
});

test("every fixture decodes as valid sim output (structurally real)", () => {
  for (const [name, { hex }] of Object.entries(fx)) {
    if (name.startsWith("_")) continue;
    const raw = decodeSimResult(hex);
    assert.equal(raw.valueIn > 0n, true, `${name} valueIn`);
  }
});
