/**
 * Pure risk verdict over gathered on-chain facts. Heuristic signals, NOT financial
 * advice. Unknown signals are treated as unknown — never silently "safe".
 */

export interface Facts {
  hasCode: boolean;
  ownerCanMint?: boolean;
  ownerCanPause?: boolean;
  ownerCanBlacklist?: boolean;
  ownerCanSetFees?: boolean;
  isProxy?: boolean;
  /** true = a simulated sell failed (classic honeypot). */
  sellSimFailed?: boolean;
  /** sell tax in basis points (100 = 1%). */
  sellTaxBps?: number;
  /** whether a honeypot buy/sell simulation was actually performed. */
  honeypotChecked: boolean;
}

export type Level = "safe" | "caution" | "danger";

export interface Verdict {
  level: Level;
  reasons: string[];
  signals: string[];
}

const RANK: Record<Level, number> = { safe: 0, caution: 1, danger: 2 };

export function assess(facts: Facts): Verdict {
  const reasons: string[] = [];
  const signals: string[] = [];
  let level: Level = "safe";
  const raise = (to: Level, reason: string) => {
    reasons.push(reason);
    if (RANK[to] > RANK[level]) level = to;
  };

  if (!facts.hasCode) {
    raise("danger", "no contract code at this address (not a deployed contract, or self-destructed)");
    return { level, reasons, signals };
  }

  if (facts.sellSimFailed) raise("danger", "a simulated sell failed — likely honeypot (you can buy but not sell)");
  if (facts.ownerCanBlacklist) raise("danger", "owner can blacklist addresses (can freeze your ability to sell)");
  if (facts.ownerCanMint) raise("danger", "owner can mint tokens (supply can be inflated / rugged)");

  if (typeof facts.sellTaxBps === "number") {
    if (facts.sellTaxBps > 1000) raise("danger", `sell tax very high (${(facts.sellTaxBps / 100).toFixed(1)}%)`);
    else if (facts.sellTaxBps > 500) raise("caution", `sell tax elevated (${(facts.sellTaxBps / 100).toFixed(1)}%)`);
    else signals.push(`sell tax ${(facts.sellTaxBps / 100).toFixed(1)}%`);
  }

  if (facts.ownerCanPause) raise("caution", "owner can pause transfers");
  if (facts.ownerCanSetFees) raise("caution", "owner can change fees/taxes after launch");
  if (facts.isProxy) raise("caution", "contract is an upgradeable proxy (logic can change)");

  if (!facts.honeypotChecked) {
    signals.push("honeypot buy/sell simulation was not run — treat sellability as unverified");
    if (level === "safe") level = "caution";
  }

  return { level, reasons, signals };
}
