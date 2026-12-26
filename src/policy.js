// AgentTill policy engine — the orchestrator sets policy, the agent cannot change it.
// Fail closed: any unknown merchant, over-cap amount, or exhausted session budget blocks payment
// BEFORE a signature exists.
export function evaluatePayment(policy, challenge, sessionSpentXlm) {
  const reasons = [];
  if (!policy.allowedMerchants.includes(challenge.payTo)) reasons.push("merchant_not_allowlisted");
  if (!(challenge.amountXlm > 0)) reasons.push("amount_not_positive");
  if (challenge.amountXlm > policy.perCallCapXlm) reasons.push("over_per_call_cap");
  if (sessionSpentXlm + challenge.amountXlm > policy.sessionCapXlm) reasons.push("over_session_cap");
  if (!challenge.taskId) reasons.push("missing_task_id");
  return { allowed: reasons.length === 0, reasons };
}
export const receiptMemo = (taskId) =>
  // Stellar text memo max 28 bytes: "at:" + first 24 hex chars of sha256(taskId) filled by caller in Node,
  // browser demo shows the same derivation. Kept dependency-free here.
  taskId.slice(0, 28);
