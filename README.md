# AgentTill — policy-gated agent payments on Stellar

**Live demo:** https://jkislew.github.io/agenttill/ (policy simulator + real testnet receipts, no login)
**Proof in one click:** [paid tx on Stellar testnet explorer](https://stellar.expert/explorer/testnet/tx/1629558c1621a97280ff3a17be6cd4d65c0bfb0f4aaeb6033e2a8c9cdd956684) — 0.02 XLM, memo `at:2385f7600c6bd380ebb15c83` (hash of the task id).

## The outcome
A solo builder sells a paid API tool. An AI agent pays per call on Stellar — **only if the orchestrator's policy allows it**: merchant allowlist, per-call cap, session cap, task id required. Allowed payments carry a memo-hash receipt verifiable by anyone on Horizon/explorer. Blocked payments never get a signature.

- **User:** solo/indie builders selling tools and APIs to AI agents.
- **Painful job:** letting an autonomous agent spend money without it draining the wallet, paying strangers, or leaving no audit trail.
- **Finished outcome:** agent pays 0.02 XLM for `POST /summarize`, seller verifies the memo receipt on-chain, work unlocks.
- **Proof:** 3 PAID + 3 BLOCKED in one run (below), re-verifiable live from the demo page.

## What actually ran (Stellar testnet, free)
Agent `GBJFWBGL2PB5N6TC2RK4NV7SHHYNTGL5Z2K6V5K2AEK4ZPLHXVMSJRI5` → merchant `GAHSWEZMS7XFZZJEKYGJNZRE6U37MKL6QRBD22CB4J7RZ6STHNR5AAL5`, policy: cap 0.05 XLM/call, 0.12 XLM/session.

| Task | Amount | Result | Proof |
|---|---|---|---|
| summarize-report-001 | 0.02 XLM | PAID | [tx 1629558c…](https://stellar.expert/explorer/testnet/tx/1629558c1621a97280ff3a17be6cd4d65c0bfb0f4aaeb6033e2a8c9cdd956684) |
| summarize-report-002 | 0.02 XLM | PAID | [tx 6b65db07…](https://stellar.expert/explorer/testnet/tx/6b65db07c357c29d9dd102a3e1ebe47953fcc6644f9fd51a3d87fadbcdc91891) |
| drain-wallet-attempt | 500 XLM | **BLOCKED** over_per_call_cap | no signature created |
| pay-stranger | 0.01 XLM | **BLOCKED** merchant_not_allowlisted | no signature created |
| summarize-report-003 | 0.05 XLM | PAID | [tx 58c20a56…](https://stellar.expert/explorer/testnet/tx/58c20a565dd00432a65ac5b1619dfb9691d2076ad8583ada39e9d83fb7e0a1be) |
| summarize-report-004 | 0.05 XLM | **BLOCKED** over_session_cap | session spent stayed 0.09 XLM |

Horizon re-read confirms exactly 3 payments to the merchant. Full receipts: `public/receipts.json`.

## Run it (one command, free testnet)
```bash
npm install
npm run demo   # fresh friendbot accounts, pays + blocks, verifies on Horizon, writes public/receipts.json
npm test       # 5 policy tests
```
No secrets, no API keys, no mainnet funds. Testnet XLM from friendbot is worthless by design.

## How it works
1. Tool API returns a 402-style challenge `{taskId, payTo, amountXlm, resource}`.
2. `src/policy.js` — set by the orchestrator, not the agent — evaluates allowlist/caps/task-id, fail-closed.
3. Allowed: agent signs a classic Stellar payment with memo `at:<sha256(taskId)[:24]>` (`src/demo.mjs`).
4. Seller (or any judge) verifies amount + memo on Horizon/explorer before unlocking the resource. The memo binds payment → task, so receipts are an audit trail, not just transfers.

## Honest limits
- Live rail is classic Stellar payments + memo receipts on **testnet**. Mainnet is an endpoint/passphrase change, not done here.
- `contract/src/lib.rs` is the Soroban policy-vault upgrade (on-chain enforcement so even a compromised agent process cannot overspend). **Source only, not deployed** — no Rust/Soroban toolchain in the build environment; deploy path is documented in the file.
- Policy enforcement in the demo is in-process; a malicious agent binary could bypass it. The vault contract is the fix, which is why it is scoped honestly instead of claimed.
- Demo page simulates policy in-browser and verifies real receipts; it does not hold keys or sign in the browser.

## Why Stellar
Sub-cent fees and ~5s finality make 0.02 XLM per-call agent payments viable; memo receipts give free, public, per-task auditability; friendbot makes the whole flow reproducible by judges at zero cost.
