#!/usr/bin/env node
/**
 * rugcheck — instant rug/honeypot risk verdict for an EVM token/contract.
 *
 *   rugcheck <address> --rpc <url> [--honeypot] [--chain ethereum] [--dex auto]
 *                      [--v2-router 0x..] [--v3-router 0x..] [--wrapped 0x..]
 *
 * --honeypot runs a REAL buy+sell simulation (Uniswap V2 and/or V3; needs an RPC
 * that supports eth_call state overrides). --chain selects the DEX/wrapped config
 * (ethereum|base|arbitrum|optimism|polygon|bsc); --dex picks v2|v3|auto. Heuristic
 * risk signals, NOT financial advice. Exits 1 on a "danger" verdict.
 */

import { gatherFacts } from "./probe.js";
import { assess, type Level } from "./assess.js";
import { makeRpcCall } from "./rpc.js";
import { simulateHoneypot, type Dex } from "./honeypot.js";
import { resolveChain } from "./chains.js";

const ICON: Record<Level, string> = { safe: "🟢", caution: "🟡", danger: "🔴" };

function getFlag(argv: string[], name: string): string | undefined {
  const i = argv.indexOf(name);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : undefined;
}

async function main(argv: string[]): Promise<void> {
  const address = argv.find((a) => /^0x[0-9a-fA-F]{40}$/.test(a));
  const rpc = getFlag(argv, "--rpc") ?? process.env.ETH_RPC_URL;
  if (!address || !rpc) {
    process.stderr.write("usage: rugcheck <0x-address> --rpc <https-json-rpc-url> [--honeypot]\n");
    process.exit(2);
  }

  const rpcCall = makeRpcCall(rpc);
  const facts = await gatherFacts(address, { rpcCall });

  let honeypotNote: string | undefined;
  if (argv.includes("--honeypot")) {
    const chainName = getFlag(argv, "--chain") ?? "ethereum";
    const dex = (getFlag(argv, "--dex") as Dex | undefined) ?? "auto";
    const chain = resolveChain(chainName); // throws on unknown chain
    if (!chain.liveVerified) {
      process.stderr.write(`[rugcheck] note: '${chain.name}' DEX config is a provided default (not live-verified here). Confirm router/wrapped match your RPC, or override with --v2-router/--v3-router/--wrapped.\n`);
    }
    const h = await simulateHoneypot(address, {
      rpcCall,
      chain: chainName,
      dex,
      v2Router: getFlag(argv, "--v2-router"),
      v3Router: getFlag(argv, "--v3-router"),
      wrapped: getFlag(argv, "--wrapped"),
    });
    facts.honeypotChecked = h.honeypotChecked;
    facts.sellSimFailed = h.sellSimFailed;
    if (h.sellTaxBps !== undefined) facts.sellTaxBps = h.sellTaxBps;
    honeypotNote = `honeypot sim (${chainName}/${dex}): ${h.note}`;
  }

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
  if (honeypotNote) process.stdout.write(`  · ${honeypotNote}\n`);
  process.stdout.write("\n(heuristic risk signals — not financial advice)\n");
  if (v.level === "danger") process.exit(1);
}

main(process.argv.slice(2)).catch((err) => {
  process.stderr.write(`rugcheck: ${(err as Error).message}\n`);
  process.exit(1);
});
