---
trigger: always_on
description: "Definition of done. Commands that must pass, schema and bundle checks, and the mandatory final report template."
---
# 09 Definition of done

Applies at the end of every task.
Breaking any rule below fails the task. Never say a task is done when one item is false.

PRD: sections 7.9, 7.10.

## Rules

- **D-01.** The code must build with no errors. From the repository root, all of these must pass: `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build`.
- **D-02.** For any schema change, `prisma validate` must pass and the migrations must apply to an empty local PostgreSQL database from the first migration to the last.
- **D-03.** For any plugin change, the plugin must build to one HTML file under 300 KB gzipped and the UI must work from 320 to 560 pixels wide. [PRD 7.9, UI-1]
- **D-04.** Every requirement in the task must work as its acceptance criteria say. Prove each one with a passing test or a command you ran.
- **D-05.** Every rule you touched must have a test (T-02) and must not be broken.
- **D-06.** Add no feature, field, route, table, screen, setting, or dependency that the PRD does not ask for. [S-06]
- **D-07.** Never tick a box you did not verify. If a command fails, a test is missing, or a requirement is partial, say "not done" and say why.
- **D-08.** Write the final report below as the last thing you do.

## Final report template

```markdown
## Task report: <task name>

### Requirements
- [x] <ID> <short name>: <file or test that proves it>
- [ ] <ID> <short name>: NOT MET. <why>

### Rules touched
- <rule ID>: <where it is enforced>, <test name>

### Commands run
| Command | Result |
|---|---|
| pnpm typecheck | pass or fail |
| pnpm lint | pass or fail |
| pnpm format:check | pass or fail |
| pnpm test | pass or fail, coverage % |
| pnpm build | pass or fail |
| prisma validate and migrate (if schema changed) | pass or fail |
| plugin bundle size (if plugin changed) | KB gzipped |

### New dependencies
- <name> <version>: <reason>  (or "none")

### Assumptions I made
- <assumption>  (or "none")

### Noticed but did not do
- <item>  (or "none")

### Blocked or open questions for the product owner
- <question>  (or "none")
```