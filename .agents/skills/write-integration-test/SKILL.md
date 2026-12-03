---
name: write-integration-test
description: "Write or change a Vitest test for this project, especially integration tests for server behavior in apps/web/tests, and any test that proves one of the N rules. Use this skill whenever a task adds or changes server behavior, touches a rule such as the free-limit race, webhook verification, user isolation, revision rows, or account deletion, or whenever you are about to write, edit, or run a test, which is nearly every task. It gives the ordered setup, the real-PostgreSQL rules, the concurrency and signed-webhook patterns, and the proof that a test fails when its rule is broken."
---

# Write an integration test

A green test only matters if it goes red when the rule breaks. This product's costly failures are quiet ones: a free-limit race, a missing user filter, an unverified webhook, a half-deleted account. Mocked tests hide exactly those bugs. So integration tests here run against a real PostgreSQL database, and every test is proven to fail when its rule is removed (T-02, T-03).

## Before you start

- List the rules and requirement IDs your task touches. Each touched N rule needs at least one test (T-02).
- Read `.agents/rules/08-testing.md` and `.agents/rules/05-safe-operations.md`.
- Use only Vitest (T-01).

## Where tests live

| Kind | Location |
|---|---|
| Server integration tests | `apps/web/tests/` |
| Shared schema and pure function tests | next to the code in `packages/shared` |
| Plugin main-thread and UI tests | `apps/plugin/tests/` (see the `add-plugin-message` skill) |

Put a Vitest config inside each app folder. Never create new top-level folders (A-11 layout in `06-architecture-and-folders.md`).

## Step 1: Set up the test database

Never mock Prisma or the database (N-36, T-03). Never run a test against a database that is not local and disposable (N-34).

1. Read the test database URL from its own variable, for example `DATABASE_URL_TEST`. Never reuse `DATABASE_URL`.
2. Add a guard in the global setup. Refuse to run unless the host is `localhost` or `127.0.0.1` and the database name ends in `_test`. A wrong URL must fail loudly before any write.
3. Apply the migrations with `prisma migrate deploy` in the global setup. This must include the hand-edited search column migration. Never use `prisma db push` (N-34).
4. If no local PostgreSQL is available, stop and report it. Never fake a green result with a mock (T-03).

## Step 2: Reset state between tests

Empty every table before each test so tests never depend on each other. For example, list the tables from `pg_tables` (excluding `_prisma_migrations`) and run one `TRUNCATE ... RESTART IDENTITY CASCADE`. Never truncate in a database that failed the guard in step 1.

## Step 3: Create fixtures

Write factory functions once in `apps/web/tests/fixtures/` and reuse them. Never copy setup between test files.

- `createUser({ plan, emailVerified })`
- `createProject({ userId })`
- `createDecision({ userId, projectId, status })`
- `createLink({ decisionId })`

Always create two users when you test access. User B must never see or change User A's data (N-11).

## Step 4: Test at the right layer

- **Business rules:** call the service function directly with a real `userId`.
- **Route behavior** (status codes, `ApiError` body, CORS, rate limits): call the exported route handler with a `new Request(...)`.
- Assert on the database after the call, not only on the response. Query the rows. A response can say success while a row is missing.

## Step 5: Use these patterns for the high-risk rules

### Free-limit race (T-04.1, N-02)

1. Seed a free user with 49 decisions.
2. Fire two creates at once with `Promise.allSettled`.
3. Assert exactly one succeeds and one fails with `PLAN_LIMIT` (HTTP 402).
4. Assert the decision count is 50 and a `LIMIT_HIT` usage event exists.
5. Repeat the whole test about 10 times with fresh state. A race can pass once by luck.

### User isolation (N-11)

Create a record as User A. Call every read and write for it as User B. Assert 404 each time, never 403 and never the data.

### Revisions (N-23)

After each mutation, query `DecisionRevision` and assert the `type`, the `changes` (`field`, `from`, `to`), and the `reason`. Add a case where the revision write fails and assert the main change rolled back.

### Supersede (T-04.2, N-25)

- A replacement in another project is rejected with `CONFLICT`.
- A decision replacing itself is rejected.
- A cycle (A replaces B, B replaces A) is rejected.
- Leaving `SUPERSEDED` clears `replacedById` and writes a revision.
- Deleting a decision that replaced another sets the older one to `REVISITED` with a "replacement deleted" revision.

### Webhook (T-05, N-03, N-04, N-38)

Never call live Flutterwave (T-06, N-05). Stub the outbound HTTP call to Flutterwave's verify endpoint. The database stays real.

Build signed fixtures. Sign the request with the test secret in the `verif-hash` header. Write one fixture builder and reuse it. Cover all of these:

| Case | Assert |
|---|---|
| Valid payment | Plan becomes Pro, `Payment` is `SUCCESSFUL`, one `WebhookEvent` row |
| Duplicate event | Nothing changes, still one `WebhookEvent` row |
| Bad signature | Rejected, plan unchanged, no `WebhookEvent` row |
| Amount, currency, or `tx_ref` mismatch | Plan unchanged |
| Failed payment | Plan unchanged, `Payment` is `FAILED` |
| Refund | Plan becomes Free, `Payment` is `REFUNDED` |

### Account deletion (T-04.3, N-09)

Stub the Flutterwave cancel call to fail. Assert HTTP 502, and that the user and every child row still exist. Then stub it to succeed and assert everything is gone.

### Scheduled jobs (N-08)

Call the job function with a `PAST_DUE` subscription older than 7 days and assert the user drops to Free. Run each job twice and assert the second run changes nothing.

### Cron route (N-19 area)

Call the route with a wrong or missing `CRON_SECRET` and assert 401 with no job effect.

## Step 6: Prove each test fails when the rule breaks (T-02)

For every N rule you touched:

1. Copy the file that enforces the rule, for example `cp service.ts service.ts.bak`.
2. Break the rule in the original: remove the row lock, drop the `userId` filter, skip the revision write, accept an unsigned webhook.
3. Run only that test file. Confirm it **fails**.
4. Restore the file from the copy (`mv service.ts.bak service.ts`). Run the test again. Confirm it **passes**.
5. Record the rule, the test name, and "failed when broken, passed when restored" for your final report.

Never leave a broken file in place. Never skip this step. A test you never saw fail proves nothing.

## Conventions

- Name each test after the behavior and include the ID, for example `it('N-02: second simultaneous save gets PLAN_LIMIT')`.
- Never use `.skip`, `.only`, or `xit`. Never delete or weaken a test to pass (N-35, T-09).
- Never hardcode a value just to satisfy an assertion (U-09).
- Keep the free-limit numbers in the test config. Do not duplicate literals (N-01).

## Coverage and commands

- Keep coverage at 80% or more on `packages/shared` and on `apps/web/src/server/services` (T-07). Run `pnpm test` with coverage and report the percentage.
- You cannot automate everything. For the manual Figma checklist (selection, cross-page navigation, a deleted node, a duplicated file, offline), say in your report that you could not run it.

## Finish

1. Run `pnpm test`. Report pass or fail and the coverage number. Never write "done" when anything failed.
2. In your final report, list each touched rule, the test name that covers it, and the result of the break-and-restore check (D-05, D-07).