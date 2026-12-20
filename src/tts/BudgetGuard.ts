export type BudgetDecision =
  | { kind: "allow" }
  | { kind: "confirm"; chars: number }
  | { kind: "block"; reason: BlockReason; message: string };

export type BlockReason =
  | "notEnabled"
  | "perRequestCap"
  | "dailyBudget"
  | "monthlyBudget"
  | "providerQuota";

export interface BudgetLimits {
  confirmThreshold: number;
  perRequestCap: number;
  dailyBudget: number;
  monthlyBudget: number;
}

export interface BudgetUsage {
  todayUsed: number;
  monthUsed: number;
  /** Characters remaining on the ElevenLabs plan, when known. */
  providerRemaining?: number;
}

/**
 * Decides whether an ElevenLabs request may run (requirements section 12.4).
 * Pure function: no I/O, so every rule is unit-tested without touching the API.
 */
export function checkBudget(
  chars: number,
  enabled: boolean,
  limits: BudgetLimits,
  usage: BudgetUsage
): BudgetDecision {
  if (!enabled) {
    return { kind: "block", reason: "notEnabled", message: "ElevenLabs is not enabled for this session or block." };
  }
  if (chars > limits.perRequestCap) {
    return {
      kind: "block",
      reason: "perRequestCap",
      message: "Block is " + chars + " characters; the per-request cap is " + limits.perRequestCap + "."
    };
  }
  if (usage.todayUsed + chars > limits.dailyBudget) {
    return {
      kind: "block",
      reason: "dailyBudget",
      message: "Daily budget has " + Math.max(0, limits.dailyBudget - usage.todayUsed) + " characters left; this block needs " + chars + "."
    };
  }
  if (usage.monthUsed + chars > limits.monthlyBudget) {
    return {
      kind: "block",
      reason: "monthlyBudget",
      message: "Monthly budget has " + Math.max(0, limits.monthlyBudget - usage.monthUsed) + " characters left; this block needs " + chars + "."
    };
  }
  if (usage.providerRemaining !== undefined && chars > usage.providerRemaining) {
    return {
      kind: "block",
      reason: "providerQuota",
      message: "ElevenLabs plan has " + usage.providerRemaining + " characters left; this block needs " + chars + "."
    };
  }
  if (chars > limits.confirmThreshold) {
    return { kind: "confirm", chars };
  }
  return { kind: "allow" };
}
