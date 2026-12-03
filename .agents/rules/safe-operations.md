---
trigger: always_on
description: "Safe operations rules N-34 to N-36, N-41. Destructive commands, migrations, and never weakening tests, types, or lint."
---
# 05 Safe operations

Applies to every terminal command, migration, seed script, and test run.
Breaking any rule below fails the task, even if the code works and the build is green.

PRD: sections 7.10, 7.11, 10.

## Rules

- **N-34.** Never run a destructive command against a database that is not local and disposable.
  - Before any `prisma migrate`, seed, or reset, read `DATABASE_URL`. If the host is not `localhost` or `127.0.0.1`, stop and ask.
  - Never run `prisma db push`.
  - Run `prisma migrate reset` only on a local test database and only when the task says so.
  - Never edit a migration that has already run. Add a new migration.
  - Hand-edit the search column migration as PRD section 10 describes.
- **N-35.** Never delete, skip, or weaken a test, a type, or a lint rule to make a build pass. That includes `.skip`, `.only`, `@ts-ignore`, and loosening `strict`.
- **N-36.** Never mock Prisma or the database in integration tests. Use a real PostgreSQL test database. [PRD 7.10]
- **N-41.** Never run a command whose effect you do not understand. Never run commands that delete files outside the repository.