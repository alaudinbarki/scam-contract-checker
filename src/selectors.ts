/**
 * Detect dangerous owner powers by scanning a contract's runtime bytecode for the
 * 4-byte selectors of known functions. This is a cheap heuristic first pass:
 * a selector substring can false-positive, and renamed/obfuscated powers can be
 * missed. The list is a curated starter set, easy to extend.
 */

import { selector } from "./keccak.js";

type Power = "ownerCanMint" | "ownerCanPause" | "ownerCanBlacklist" | "ownerCanSetFees";

const SIGNATURES: Record<Power, string[]> = {
  ownerCanMint: ["mint(address,uint256)", "mint(uint256)", "mint(address,uint256,bytes)"],
  ownerCanPause: ["pause()", "unpause()"],
  ownerCanBlacklist: [
    "blacklist(address)",
    "addBlackList(address)",
    "setBlacklist(address,bool)",
    "_blacklist(address,bool)",
    "setBots(address[],bool)",
  ],
  ownerCanSetFees: [
    "setFee(uint256)",
    "setFees(uint256,uint256)",
    "setTaxFeePercent(uint256)",
    "setSellTax(uint256)",
    "setTaxes(uint256,uint256)",
  ],
};

/** Precomputed selector → power map. */
export const DANGER_SELECTORS: Record<string, Power> = (() => {
  const map: Record<string, Power> = {};
  for (const power of Object.keys(SIGNATURES) as Power[]) {
    for (const sig of SIGNATURES[power]) map[selector(sig)] = power;
  }
  return map;
})();

export interface ScanResult {
  ownerCanMint: boolean;
  ownerCanPause: boolean;
  ownerCanBlacklist: boolean;
  ownerCanSetFees: boolean;
  matched: string[];
}

export function scanSelectors(bytecodeHex: string): ScanResult {
  const code = bytecodeHex.replace(/^0x/, "").toLowerCase();
  const res: ScanResult = {
    ownerCanMint: false,
    ownerCanPause: false,
    ownerCanBlacklist: false,
    ownerCanSetFees: false,
    matched: [],
  };
  for (const [sel, power] of Object.entries(DANGER_SELECTORS)) {
    if (code.includes(sel)) {
      res[power] = true;
      res.matched.push(sel);
    }
  }
  return res;
}
