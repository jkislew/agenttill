import { test } from "node:test";
import assert from "node:assert";
import { evaluatePayment } from "../src/policy.js";
const policy = { allowedMerchants: ["GMERCHANT"], perCallCapXlm: 0.05, sessionCapXlm: 0.12 };
test("allowed payment passes", () => {
  assert.equal(evaluatePayment(policy, { payTo: "GMERCHANT", amountXlm: 0.02, taskId: "t1" }, 0).allowed, true);
});
test("over per-call cap blocked (drain attempt)", () => {
  const v = evaluatePayment(policy, { payTo: "GMERCHANT", amountXlm: 500, taskId: "t2" }, 0);
  assert.equal(v.allowed, false); assert.ok(v.reasons.includes("over_per_call_cap"));
});
test("non-allowlisted merchant blocked", () => {
  const v = evaluatePayment(policy, { payTo: "GSTRANGER", amountXlm: 0.01, taskId: "t3" }, 0);
  assert.equal(v.allowed, false); assert.ok(v.reasons.includes("merchant_not_allowlisted"));
});
test("session cap blocks cumulative overspend", () => {
  const v = evaluatePayment(policy, { payTo: "GMERCHANT", amountXlm: 0.05, taskId: "t4" }, 0.09);
  assert.equal(v.allowed, false); assert.ok(v.reasons.includes("over_session_cap"));
});
test("missing task id blocked (no receipt, no pay)", () => {
  assert.equal(evaluatePayment(policy, { payTo: "GMERCHANT", amountXlm: 0.01 }, 0).allowed, false);
});
