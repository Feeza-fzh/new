---
trigger: always_on
description: "Money and plan rules N-01 to N-10, N-37, N-38. Free limits, Flutterwave webhooks, subscriptions, refunds, account deletion."
---
# 02 Money and plans

Applies to anything touching plans, limits, checkout, webhooks, subscriptions, refunds, or account deletion.
Breaking any rule below fails the task, even if the code works and the tests pass.

PRD: BIL-1 to BIL-4, ACC-2, section 8, section 7.8.

## Rules

- **N-01.** Enforce the free limits on the server only. A free account holds 2 projects and 50 decisions in total across all its projects. Read both numbers from configuration. Never hardcode them. Never trust the plugin for plan or limits. [BIL-1, PRJ-4, A6, A21]
- **N-02.** Make the limit check race-safe. Run the check and the insert in one transaction that locks the user row. Two simultaneous saves at 49 decisions must leave the count at 50. The second save returns `PLAN_LIMIT` with HTTP 402 and writes a `LIMIT_HIT` usage event. [BIL-1]
- **N-03.** Never grant Pro from a browser redirect, a plugin message, or an unverified webhook. In the webhook route:
  1. Check the `verif-hash` header against the stored secret.
  2. Call Flutterwave's verify-transaction endpoint.
  3. Confirm status, amount, currency, and `tx_ref` against the saved `Payment`.
  4. Only then set the plan. [BIL-3, PRD 7.8, PRD 8]
- **N-04.** Process each webhook event once. The `eventKey` is the event type, a colon, and the Flutterwave transaction ID. Store it in `WebhookEvent` under the unique constraint. A repeated event must change nothing. [A22]
- **N-05.** Use Flutterwave test keys in every environment except production. Never print, log, or commit a key or secret. Never put a secret in the plugin bundle. [PRD 7.11]
- **N-06.** Never start checkout inside the plugin. The plugin opens the web upgrade page in the browser. [BIL-2, C9]
- **N-07.** Never lock users out of their own data. A downgraded or past-due account keeps read, edit, delete, and export. Block only the creation of new projects and decisions, and only while counts are over the free limits. [PRD 8]
- **N-08.** Change a plan to expire or end Pro only inside the two daily jobs `subscription-past-due` and `subscription-expire`. `PAST_DUE` keeps Pro for 7 days. Compute the period end as the previous period end plus one interval, by calendar addition. Never use the payment date plus one interval. [PRD 8 Scheduled jobs, A8]
- **N-09.** On account deletion, cancel the Flutterwave subscription first. If the cancel call fails, delete nothing and return 502. If it succeeds, delete all user rows in one transaction. [ACC-2]
- **N-10.** Never use floating point for money. Store amounts only in `Payment.amount` and `Payment.taxAmount` as `Decimal(12,2)`. Do all money arithmetic with Prisma `Decimal`. Never store card data of any kind. [PRD 10]
- **N-37.** Set price, amount, and currency on the server from the configured plan when you create checkout. Never accept an amount, price, or currency from the client. [BIL-2, PRD 8]
- **N-38.** When a verified refund webhook arrives, set the plan to Free and update the `Payment` to `REFUNDED`, in one transaction. [PRD 8 Refunds]