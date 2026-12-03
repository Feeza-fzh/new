---
name: add-service-mutation
description: "Write a function in apps/web/src/server/services that changes data, such as creating, editing, deleting, linking, relinking, or changing the status of a project, decision, or Figma link, or deleting an account. Use this skill whenever a task touches project or decision writes, status changes, supersede, link add or remove, free-limit checks, or revision history, even if the task does not mention transactions or revisions. It gives the ordered recipe: scoped load, transition check, locked limit check on create, change, revision row, all in one transaction."
---

# Add a service mutation

Every write to projects, decisions, and links goes through one function in `apps/web/src/server/services`. That function is the only place the business rules are enforced (A-06). The route above it stays thin, and the UI above that is only a convenience.

Why one recipe: the failures here are quiet. A write that skips the revision row, the user scope, or the limit lock still passes a happy-path test. Each of those is a failed task in this project (N-02, N-11, N-23).

## Before you start

- Name the requirement IDs (`DEC-1`, `STA-3`, `EDT-2`, `FIG-7`, ...) and the rules you touch (N-02, N-11, N-23 to N-27, N-28).
- Read the matching rows in `docs/PRD.md` section 5 and the Prisma schema in section 10.
- Read `.agents/rules/02-money-and-plans.md` and `.agents/rules/04-decision-data-integrity.md`.

## The recipe

Do these steps in this order, inside one `db.$transaction`. The Prisma client comes from the one `server/db.ts` (A-09). Never call Prisma from a route or a component (A-05).

### 1. Take the user from the session

The function takes `{ userId, ...input }`. `userId` comes from the session. Never take it from the request body (N-11).

### 2. Load scoped to the user

Load every record with the user in the filter:

```ts
const decision = await tx.decision.findFirst({ where: { id, userId } });
if (!decision) throw new AppError('NOT_FOUND'); // 404, also for another user's record
```

Never use `findUnique({ where: { id } })` alone. A record owned by someone else must look exactly like a missing record (N-11).

### 3. Check the transition

Apply only the rules that fit your mutation.

**Status change** (STA-1, STA-2, STA-5, N-24, N-25):
- Any status may move to any other.
- A reason of 5 or more characters is required only when the status changes to `REVISITED` or `SUPERSEDED`. Editing other fields of a revisited decision needs no reason. Enforce this here, never in the Zod schema (N-24).
- Leaving `SUPERSEDED` sets `replacedById` to null and writes a revision row.

**Supersede** (STA-3, N-25). Only the supersede service function sets `replacedById`.
- The replacement is optional.
- It must be in the same project and owned by the same user.
- A decision cannot replace itself.
- Walk the `replacedById` chain from the replacement. If it reaches the decision, reject it. Reject with `CONFLICT` (409).

**Links** (FIG-2, FIG-5, FIG-7, N-28):
- At most 20 links per decision.
- Unique on `(decisionId, fileKey, nodeId)`. A duplicate is `CONFLICT`.
- Removing a link is an explicit user action. Never delete a link because its node is missing. Keep it and let the UI show "Node not found".

### 4. Check the free limit when you create (N-01, N-02)

Only create paths for projects and decisions need this. Lock the user row first, then count, then insert. A plain count then insert lets two fast saves pass.

```ts
await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
if (user.plan === 'FREE') {
  const count = await tx.decision.count({ where: { userId } });
  if (count >= config.freeLimits.decisions) throw new AppError('PLAN_LIMIT'); // 402
}
```

- Read the limits from configuration. Never write `50` or `2` in the code (N-01, L-09).
- Count across all the user's projects, not per project (A21).
- Projects work the same way with `config.freeLimits.projects`.
- Editing and deleting are never blocked by limits (N-07).

**Write `LIMIT_HIT` outside the transaction.** If you throw inside the transaction, anything written inside it rolls back, including the usage event. Catch the limit error after the transaction ends, write the event, then rethrow:

```ts
try {
  return await db.$transaction(async (tx) => { /* steps 2 to 6 */ });
} catch (error) {
  if (error instanceof AppError && error.code === 'PLAN_LIMIT') {
    await db.usageEvent.create({ data: { userId, projectId, type: 'LIMIT_HIT' } });
  }
  throw error;
}
```

Usage events hold user, project, type, and time only. Never put decision text in them (N-18).

### 5. Make the change

- Write only the fields the input contains. Text limits come from the shared Zod schema that the route already applied (N-30).
- Store timestamps in UTC (N-31).
- Deletes are real. Never add a soft-delete flag (N-27). Deleting a decision removes its links and revisions through the schema cascade. Deleting a project removes everything in it.
- If nothing changed, write nothing and add no revision.

### 6. Write the revision row in the same transaction (N-23)

For decisions, write one `DecisionRevision` row for every edit, status change, link add, link remove, and relink.

| Change | `type` | `changes` | `reason` |
|---|---|---|---|
| Create | `CREATED` | `[]` | none |
| Field edit | `EDITED` | `[{ field, from, to }]` for each changed field | none |
| Status change | `STATUS_CHANGED` | `[{ field: 'status', from, to }]` | the status reason |
| Link add | `LINK_ADDED` | the link fields | none |
| Link remove | `LINK_REMOVED` | the link fields | none |
| Relink | `LINK_RELINKED` | old and new node | none |

Use the one diff helper for `from` and `to`. Write it once in `server/services` and reuse it (A-09). Project edits have no revision row, because revisions belong to decisions.

If the revision write fails, the whole change must roll back. That is why they share a transaction.

## Special mutation: delete a decision (EDT-2, N-26)

If the decision replaced another decision, do this before deleting it, in the same transaction:

1. Load the older decision, scoped to the user.
2. Set its status to `REVISITED` and its `replacedById` to null.
3. Write a `STATUS_CHANGED` revision on the older decision with the reason `replacement deleted`.
4. Delete the decision.

## Special mutation: delete an account (ACC-2, N-09)

External calls cannot join a database transaction, so the order matters.

1. If the user has an active subscription, cancel it at Flutterwave through `server/payments` first. Never call Flutterwave from the service directly (A-08).
2. If the cancel call fails, delete nothing. Return HTTP 502.
   - PRD 7.6 has no separate 502 error code. Use `INTERNAL` with status 502 and list this gap under "Blocked or open questions" in your report.
3. If it succeeds, delete all user rows in one transaction. The schema cascades from `User`.

## Finish

1. Return a plain result shape. Never return a row with token hashes or the password hash.
2. Add short ID comments where a rule is enforced, for example `// STA-2, N-24`.
3. Write the tests with the `write-integration-test` skill. A mutation needs at least these: the happy path, another user's record returns 404, the revision row exists with the right `changes`, and a rolled-back failure leaves no partial write. Create paths also need the concurrent-saves test (T-04).
4. Name every touched rule in your final report (D-05).