// AgentTill end-to-end demo on Stellar TESTNET (free, friendbot-funded).
// Scenario: a solo builder sells a paid API tool. An AI agent must pay per call.
// The agent can only pay if the orchestrator's policy allows it. Every allowed
// payment carries a memo receipt hash and is verifiable on Horizon / explorer.
import { Keypair, Horizon, TransactionBuilder, Networks, Operation, Asset, Memo, BASE_FEE } from "@stellar/stellar-sdk";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { evaluatePayment } from "./policy.js";

const horizon = new Horizon.Server("https://horizon-testnet.stellar.org");
const agent = Keypair.random();      // the AI agent's wallet (testnet only)
const merchant = Keypair.random();   // the tool seller
const stranger = Keypair.random();   // not allowlisted

const policy = {
  allowedMerchants: [merchant.publicKey()],
  perCallCapXlm: 0.05,
  sessionCapXlm: 0.12,
};
let sessionSpent = 0;
const receipts = [];

const memoFor = (taskId) => "at:" + createHash("sha256").update(taskId).digest("hex").slice(0, 24);

async function fund(kp) { await horizon.friendbot(kp.publicKey()).call(); }

async function pay(challenge) {
  const verdict = evaluatePayment(policy, challenge, sessionSpent);
  if (!verdict.allowed) {
    receipts.push({ ...challenge, status: "BLOCKED", reasons: verdict.reasons });
    console.log(`BLOCKED  ${challenge.taskId}  ${challenge.amountXlm} XLM  -> ${verdict.reasons.join(",")}`);
    return verdict;
  }
  const account = await horizon.loadAccount(agent.publicKey());
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.payment({ destination: challenge.payTo, asset: Asset.native(), amount: String(challenge.amountXlm) }))
    .addMemo(Memo.text(memoFor(challenge.taskId)))
    .setTimeout(60).build();
  tx.sign(agent);
  const res = await horizon.submitTransaction(tx);
  sessionSpent += challenge.amountXlm;
  const receipt = { ...challenge, status: "PAID", txHash: res.hash, memo: memoFor(challenge.taskId),
    explorer: `https://stellar.expert/explorer/testnet/tx/${res.hash}`, sessionSpentXlm: sessionSpent };
  receipts.push(receipt);
  console.log(`PAID     ${challenge.taskId}  ${challenge.amountXlm} XLM  tx ${res.hash}`);
  return receipt;
}

console.log("Funding testnet accounts via friendbot (free)...");
await fund(agent); await fund(merchant); await fund(stranger);
console.log("agent   ", agent.publicKey());
console.log("merchant", merchant.publicKey());

// 402-style challenges from the tool API
await pay({ taskId: "summarize-report-001", payTo: merchant.publicKey(), amountXlm: 0.02, resource: "POST /summarize" });
await pay({ taskId: "summarize-report-002", payTo: merchant.publicKey(), amountXlm: 0.02, resource: "POST /summarize" });
await pay({ taskId: "drain-wallet-attempt", payTo: merchant.publicKey(), amountXlm: 500, resource: "POST /summarize" }); // over cap
await pay({ taskId: "pay-stranger", payTo: stranger.publicKey(), amountXlm: 0.01, resource: "POST /summarize" });      // not allowlisted
await pay({ taskId: "summarize-report-003", payTo: merchant.publicKey(), amountXlm: 0.05, resource: "POST /summarize" });
await pay({ taskId: "summarize-report-004", payTo: merchant.publicKey(), amountXlm: 0.05, resource: "POST /summarize" }); // session cap

// Verify on-chain: re-read merchant payments from Horizon
const payments = await horizon.payments().forAccount(merchant.publicKey()).order("desc").limit(10).call();
const onChain = payments.records.filter(r => r.type === "payment").map(r => ({ hash: r.transaction_hash, amount: r.amount, from: r.from }));
console.log("\nMerchant payments visible on Horizon:", onChain.length);

const out = { network: "stellar-testnet", agent: agent.publicKey(), merchant: merchant.publicKey(),
  policy, sessionSpentXlm: sessionSpent, receipts, onChain, generatedAt: new Date().toISOString() };
writeFileSync(new URL("../public/receipts.json", import.meta.url), JSON.stringify(out, null, 2));
console.log("Wrote public/receipts.json");
