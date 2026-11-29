#!/usr/bin/env node
/**
 * rugcheck — instant rug/honeypot risk verdict for an EVM token/contract.
 *
 *   rugcheck <address> --rpc <https-json-rpc-url>
 *
 * Heuristic risk signals, NOT financial advice. Exits 1 on a "danger" verdict.
 */

import { gatherFacts } from "./probe.js";
import { assess, type Level } from "./assess.js";
import { makeRpcCall } from "./rpc.js";

const ICON: Record<Level, string> = { safe: "🟢", caution: "🟡", danger: "🔴" };

function getFlag(argv: string[], name: string): string | undefined {
  const i = argv.indexOf(name);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : undefined;
}

async function main(argv: string[]): Promise<void> {
  const address = argv.find((a) => /^0x[0-9a-fA-F]{40}$/.test(a));
  const rpc = getFlag(argv, "--rpc") ?? process.env.ETH_RPC_URL;
  if (!address || !rpc) {
    process.stderr.write("usage: rugcheck <0x-address> --rpc <https-json-rpc-url>\n");
    process.exit(2);
  }

  const facts = await gatherFacts(address, { rpcCall: makeRpcCall(rpc) });
  const v = assess(facts);

  process.stdout.write(`\n${ICON[v.level]}  ${v.level.toUpperCase()}  ${address}\n\n`);
  if (v.reasons.length) {
    process.stdout.write("Reasons:\n");
    for (const r of v.reasons) process.stdout.write(`  • ${r}\n`);
  }
  if (v.signals.length) {
    process.stdout.write("Notes:\n");
    for (const s of v.signals) process.stdout.write(`  · ${s}\n`);
  }
  process.stdout.write("\n(heuristic risk signals — not financial advice)\n");
  if (v.level === "danger") process.exit(1);
}

main(process.argv.slice(2)).catch((err) => {
  process.stderr.write(`rugcheck: ${(err as Error).message}\n`);
  process.exit(1);
});
