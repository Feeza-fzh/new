---
trigger: glob
globs: "**/tests/**, **/*.test.ts, **/*.test.tsx, **/vitest.config.ts"
description: "Testing rules T-01 to T-09. Vitest only, real PostgreSQL, tests for every touched N rule, webhook and race cases, coverage."
---
# 08 Testing

Applies to every task that adds or changes behavior.
Breaking any rule below fails the task, even if the code works and the tests are green.

PRD: sections 7.10, 7.8.

## Rules

- **T-01.** Write all tests with Vitest. Never add another test runner.
- **T-02.** For every rule N-01 to N-41 that your task touches, write at least one test that fails when the rule is broken. Name those rules in your final report.
- **T-03.** Run integration tests against a real PostgreSQL test database with the Prisma migrations applied. Never mock Prisma or the database. If no local PostgreSQL is available, stop and report. Do not fake a green result. [N-36]
- **T-04.** Write these three cases whenever you touch their area:
  1. Two simultaneous saves at 49 decisions leave the count at 50 and the second gets `PLAN_LIMIT`. [N-02]
  2. A supersede link that crosses projects is rejected. [N-25]
  3. Account deletion stops, deletes nothing, and returns 502 when the Flutterwave cancel call fails. [N-09]
- **T-05.** Write webhook tests with signed fixture events for: a valid payment, a duplicate event, a bad signature, an amount mismatch, and a failed payment. [N-03, N-04]
- **T-06.** Never call live Flutterwave from a test. Use fixtures or the sandbox with test keys. [N-05]
- **T-07.** Keep coverage at 80% or more on `packages/shared` and on `apps/web/src/server/services`. [PRD 7.10, A1]
- **T-08.** Test the plugin main thread against a mocked `figma` global. Test plugin UI logic with Vitest under jsdom. Test message parsing for invalid messages. [A-01]
- **T-09.** Never delete, skip, or weaken a test to pass. [N-35]

## Guidelines

- Name each test after the behavior it proves and include the requirement or rule ID.
- Keep a manual Figma checklist for what you cannot automate: selection updates, navigation across pages, a deleted node, a duplicated file, and the offline state. Report that you could not run it.