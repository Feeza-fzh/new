---
trigger: always_on
description: "What to do when unsure. Smallest literal reading, stop and ask on money, privacy, or locked choices, and the PRD open questions."
---
# 10 When unsure

Applies whenever a requirement is unclear, a rule seems to conflict, or the task seems to need something this folder forbids.
Breaking any rule below fails the task, even if the code works.

PRD: section 14 (open questions), A5, EXP-3, R8.

## Rules

- **U-01.** Never invent scope. Never add a feature, field, route, table, screen, setting, flag, or dependency "just in case".
- **U-02.** Follow these steps in order:
  1. Re-read the PRD requirement row and the rules files.
  2. Build only the smallest literal reading of the requirement.
  3. If the doubt touches money, privacy, security, the data shape, a locked choice, or any N rule, stop and ask before you write that code.
  4. Otherwise build only the clear part. Mark the unclear part BLOCKED in your final report and list your question.
- **U-03.** Stop and report when:
  - a task needs a locked choice changed;
  - the PRD contradicts itself or contradicts these rules;
  - Flutterwave's real behavior differs from the PRD (R8). Never code around it.
- **U-04.** Use the PRD fallback and report it in two known cases:
  - `figma.fileKey` is unreadable: use the UUID fallback in A5.
  - File download is blocked in the plugin iframe: use copy to clipboard (EXP-3).
- **U-05.** Never answer a PRD open question yourself. Use this table:

| PRD question | What you do |
|---|---|
| Q1 Google sign-in | Build email and password only. |
| Q2 Free limits, price, currencies | Use the defaults in A6 and A7 as configuration values. Support USD and NGN plans through configuration. |
| Q3 AI scope and provider | Build nothing for AI. |
| Q5 Public or private plugin | Do not decide. Do not touch listing assets. |
| Q6 Email provider | Use the `EmailSender` interface and the console sender. |
| Q7 Host and database | Stay host-neutral. Read all settings from environment variables. |
| Q4 Launch targets, Q10 Legal and tax, Q11 Beta recruiting | Not coding work. Do not touch. |

- **U-06.** Never pull a P2, Phase 2, or Phase 3 item forward because it looks easy.
- **U-07.** Never patch around a design that does not fit. If the structure in `06-architecture-and-folders.md` does not fit the task, stop and ask. Never invent your own layout.
- **U-08.** Never put business logic in a route handler or a React component to save time. Never copy and paste a block to make something work. Move shared logic to the one place it belongs.
- **U-09.** Never hardcode a value to pass a test. Never stub out the rule under test. Never silence an error or loosen a type to get a green build.