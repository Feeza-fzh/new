---
trigger: always_on
description: "Decision data integrity rules N-23 to N-33, N-40. Revisions, status and supersede, deletes, Figma links, search, export."
---
# 04 Decision data integrity

Applies to anything touching projects, decisions, revisions, Figma links, search, or export.
Breaking any rule below fails the task, even if the code works and the tests pass.

PRD: DEC, FIG, STA, EDT, EXP, PRJ-3 requirements and PRD section 10.

## Rules

### History

- **N-23.** Write a `DecisionRevision` row in the same transaction as every edit, status change, link add, link remove, and relink. [C3, STA-1, STA-4, EDT-1, FIG-5, FIG-7]
- **N-24.** Require a reason of 5 or more characters only when the status changes to `REVISITED` or `SUPERSEDED`. Check it in the service, not in the Zod schema. [STA-2]
- **N-25.** Allow any status to move to any other. Set a replacement only through `POST /api/v1/decisions/[id]/supersede`. The replacement is optional, must be in the same project, cannot be the decision itself, and cannot create a cycle. Leaving `SUPERSEDED` clears the replacement and writes a revision row. [STA-3, STA-5]
- **N-26.** When you delete a decision that replaced another, set the older decision to `REVISITED` and write a revision row with the reason "replacement deleted", all in one transaction. [EDT-2]

### Deleting

- **N-27.** Delete for real. Never soft-delete. Deleting a decision removes its links and revisions. Deleting a project removes everything in it. [EDT-2, PRJ-3, A19]
- **N-40.** In the UI, require the confirmation the PRD names before a destructive action: a confirm dialog for a decision, the typed project name for a project, a typed confirmation for the account. [EDT-2, PRJ-3, ACC-2]

### Figma links

- **N-28.** Keep a Figma link even when its node is gone. Show "Node not found". Never delete a link because its node is missing. Each link stores `fileKey`, `pageId`, `nodeId`, `nodeName`, and `nodeType`. A decision holds at most 20 links and one link per file key and node ID. [FIG-2, FIG-4]
- **N-29.** Build every Figma URL with the single function in `packages/shared`. Never build one anywhere else. [PRD 7.5]

### Data shape and search

- **N-30.** Enforce the shared Zod limits on the server: title is required and 1 to 120 characters, project name is required and 1 to 80, text fields are plain text up to 5,000 characters, at most 10 evidence links, http or https only. Every other decision field stays optional. [DEC-1, DEC-2, DEC-4, PRJ-1, A13, A14]
- **N-31.** Store every timestamp in UTC. [A20]
- **N-32.** Search with PostgreSQL full-text search on the generated column, using the `simple` configuration, through `$queryRaw`. [LOG-2, A24]

### Export

- **N-33.** Make exports carry the status reason, the replacing decision's title, and the Figma URL of every link. The JSON export carries `schemaVersion: 1` and passes the shared Zod export schema. [EXP-1, EXP-2]