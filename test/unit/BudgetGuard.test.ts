import * as assert from "node:assert/strict";
import { checkBudget } from "../../src/tts/BudgetGuard";
import type { BudgetLimits } from "../../src/tts/BudgetGuard";

const LIMITS: BudgetLimits = {
  confirmThreshold: 1500,
  perRequestCap: 5000,
  dailyBudget: 10000,
  monthlyBudget: 30000
};

describe("checkBudget", function () {
  it("blocks when ElevenLabs is not enabled", function () {
    const decision = checkBudget(10, false, LIMITS, { todayUsed: 0, monthUsed: 0 });
    assert.equal(decision.kind, "block");
    assert.equal(decision.kind === "block" && decision.reason, "notEnabled");
  });

  it("allows small requests within budget", function () {
    assert.deepEqual(checkBudget(500, true, LIMITS, { todayUsed: 0, monthUsed: 0 }), { kind: "allow" });
  });

  it("asks for confirmation above the threshold", function () {
    assert.deepEqual(checkBudget(2340, true, LIMITS, { todayUsed: 0, monthUsed: 0 }), { kind: "confirm", chars: 2340 });
  });

  it("blocks above the per-request cap", function () {
    const decision = checkBudget(5001, true, LIMITS, { todayUsed: 0, monthUsed: 0 });
    assert.equal(decision.kind === "block" && decision.reason, "perRequestCap");
  });

  it("blocks a 500-character request when 200 remain today (acceptance criterion E8-7)", function () {
    const decision = checkBudget(500, true, LIMITS, { todayUsed: 9800, monthUsed: 9800 });
    assert.equal(decision.kind === "block" && decision.reason, "dailyBudget");
    assert.ok(decision.kind === "block" && decision.message.includes("200"));
  });

  it("blocks when the monthly budget would be exceeded", function () {
    const decision = checkBudget(1000, true, LIMITS, { todayUsed: 0, monthUsed: 29500 });
    assert.equal(decision.kind === "block" && decision.reason, "monthlyBudget");
  });

  it("blocks when the ElevenLabs plan quota is too low", function () {
    const decision = checkBudget(1000, true, LIMITS, { todayUsed: 0, monthUsed: 0, providerRemaining: 999 });
    assert.equal(decision.kind === "block" && decision.reason, "providerQuota");
  });

  it("allows exactly reaching a limit", function () {
    assert.equal(checkBudget(1000, true, LIMITS, { todayUsed: 9000, monthUsed: 0 }).kind, "allow");
  });
});
