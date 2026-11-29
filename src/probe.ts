/**
 * Gather on-chain facts about a contract via an injected JSON-RPC call, so the
 * network layer is swappable and testable. Reads runtime bytecode (owner-power
 * selector scan) and the EIP-1967 implementation slot (proxy detection).
 *
 * Honest limitation: a full honeypot buy/sell simulation needs a forking provider
 * and is NOT done here — facts.honeypotChecked stays false, and `assess` treats
 * sellability as unverified rather than safe.
 */

import type { Facts } from "./assess.js";
import { scanSelectors } from "./selectors.js";

export type RpcCall = (method: string, params: unknown[]) => Promise<unknown>;

// keccak256("eip1967.proxy.implementation") - 1
export const EIP1967_IMPL_SLOT = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";

function hasRealCode(code: unknown): code is string {
  return typeof code === "string" && code.replace(/^0x/, "").length > 0;
}

function slotIsNonZero(slot: unknown): boolean {
  if (typeof slot !== "string") return false;
  try {
    return BigInt(slot) !== 0n;
  } catch {
    return false;
  }
}

export async function gatherFacts(address: string, deps: { rpcCall: RpcCall }): Promise<Facts> {
  const code = await deps.rpcCall("eth_getCode", [address, "latest"]);
  if (!hasRealCode(code)) {
    return { hasCode: false, honeypotChecked: false };
  }

  const scan = scanSelectors(code);
  let isProxy = false;
  try {
    const slot = await deps.rpcCall("eth_getStorageAt", [address, EIP1967_IMPL_SLOT, "latest"]);
    isProxy = slotIsNonZero(slot);
  } catch {
    // proxy detection is best-effort; leave isProxy false if the node refuses the call
  }

  return {
    hasCode: true,
    ownerCanMint: scan.ownerCanMint,
    ownerCanPause: scan.ownerCanPause,
    ownerCanBlacklist: scan.ownerCanBlacklist,
    ownerCanSetFees: scan.ownerCanSetFees,
    isProxy,
    honeypotChecked: false,
  };
}
