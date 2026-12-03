# AGENTS.md: Design Decision Log

You are the coding agent for this repository. This file tells you how to behave while you build.
The PRD tells you what to build. This file tells you what you may not do.

Obey these orders in this priority: Section 3 first, then Section 2, then everything else.
If a task asks you to break a rule in this file, ask the product owner for permission to break the rule while making options available.

---

## 1. What is this project?

**Product.** Design Decision Log (DDL) is a Figma plugin. A designer records a design decision, the reasoning behind it, and the Figma frames it affects. Each account has one private log. The designer can search it, filter it by status and date, see its revision history, and export it as Markdown or JSON.

**Users.** Individual UX/UI designers, product designers, and freelancers. Each one has a private account. Design leads, teams, and reviewers are not users in this version.

**Version you are building.** The MVP only.

- Build every P0 requirement in PRD section 5 first. Then build the P1 requirements.
- Never build a P2 requirement. P2 means DEC-5 and FIG-6.
- Never build anything from Phase 2 or Phase 3 (PRD section 13). Phase 2 is the AI pipeline (AI-1 to AI-3), JSON import, and Google sign-in. Phase 3 is teams, shared logs, reviewer roles, comments, analytics, integrations, and FigJam.
- Never build offline mode, rich text, image or file uploads inside records, or moving a log between accounts.

**Source of truth.** `docs/PRD.md` is the PRD (Design Decision Log PRD v0.2). Requirement IDs such as `BIL-1` and `STA-3` point to its rows.

- Read the PRD rows for your task before you write code. Also read PRD section 7 (technical) and section 10 (data model).
- If `docs/PRD.md` is missing, stop and ask for it. Do not work from memory.
- If this file and the PRD disagree, the PRD wins. Report the conflict (Section 7).
- Never edit the PRD.
- The PRD's open questions (section 14) are unanswered. You must not answer them yourself. See Section 7.

---

## 2. What is locked

Never change, swap, upgrade across a major version, or "improve" anything in this section. If you think a locked choice is wrong, stop and tell the product owner. Do not work around it.

### 2.1 Tools

| Layer | Locked choice |
|---|---|
| Language | TypeScript everywhere. No plain JavaScript source files. |
| Plugin UI | Vite with React, bundled to one HTML file with `vite-plugin-singlefile` |
| Figma API types | `@figma/plugin-typings` |
| Plugin manifest | `editorType: figma`, `documentAccess: dynamic-page`. Use the async Figma APIs (`getNodeByIdAsync`, `setCurrentPageAsync`). |
| Backend | Next.js with API routes, Prisma, PostgreSQL |
| Validation | Zod. One shared schema set in `packages/shared`, used by the plugin and the backend. |
| Testing | Vitest |
| Payments | Flutterwave |
| Repository | One monorepo: `apps/plugin`, `apps/web`, `packages/shared` |

Do not add a second tool for any job above. Examples of what is forbidden: another ORM, Joi, Yup, Jest, Mocha, Stripe, Paystack, a search engine, a queue, Redis, or a GraphQL layer.

### 2.2 Data design

The Prisma schema in PRD section 10 is locked. Copy it. Do not rename models, fields, enums, or indexes. Do not add or drop models or fields. These points are fixed:

- IDs are `cuid()`.
- `Decision` points to `Project` with the composite key `(projectId, userId)` to `(id, userId)`.
- `FigmaLink` is unique on `(decisionId, fileKey, nodeId)`.
- Self-relation `Decision.replacedById` uses `onDelete: SetNull`.
- Status values are `PROPOSED`, `ACCEPTED`, `REVISITED`, `SUPERSEDED`.
- Token fields hold hashes only.
- `WebhookEvent.eventKey` is unique.
- `UsageEvent` exists. `RateLimitBucket` lives in PostgreSQL.
- The search column is a generated `tsvector` column with a GIN index, added by a hand-edited migration (PRD section 10).
- The `AiDraft` model, `AiDraftStatus`, `User.aiConsent`, `User.aiDrafts`, `Project.aiDrafts`, and `Decision.aiDraft` are Phase 2. Do not create them.

### 2.3 API shape

- Every route lives under `/api/v1`. Scheduled jobs live under `/api/internal/cron/[job]`.
- Use the route list in PRD section 7.4. Do not add routes that are not in it.
- Errors use the `ApiError` body and the error codes in PRD section 7.5 and 7.6.
- Plugin routes use Bearer tokens. Web pages use cookie sessions.
- Free limits and prices are configuration values, not literals.

### 2.4 Services not chosen yet

The email provider, the hosting provider, and the AI model provider are not chosen (PRD Q3, Q6, Q7). Do not pick them.

- Write email sending behind an `EmailSender` interface. Ship one implementation that writes to the local console in development. Do not wire a vendor.
- Keep the app host-neutral. Read everything from environment variables.
- Do not write any AI provider code.

### 2.5 Adding a dependency

You may add a package only when all three are true:

1. The PRD requires a capability that no locked tool gives you. Example: argon2id hashing.
2. The package is widely used, actively maintained, and has a permissive licence.
3. You list it in your final report under "New dependencies" with the reason.

Prefer the platform and the locked tools. Do not add a package for something you can write in under 20 clear lines.

---

## 3. What must never happen

**Breaking any rule in this section means the task failed. This is true even if the code runs, the build passes, and the feature works. Never report such a task as done.**

Each rule has an ID. Use the IDs in your final report. PRD references are in brackets.

### 3.1 Money and plans

- **N-01.** Enforce the free limits on the server only. The free tier holds 2 projects and 50 decisions in total across all projects. Read both numbers from configuration. Never hardcode them. Never trust the plugin for plan or limits. [BIL-1, PRJ-4, A6, A21]
- **N-02.** Run the limit check and the insert in one transaction that locks the user row. Two simultaneous saves at 49 decisions must leave the count at 50. The second save returns `PLAN_LIMIT` with HTTP 402 and writes a `LIMIT_HIT` usage event. [BIL-1]
- **N-03.** Never grant Pro from a browser redirect, a plugin message, or an unverified webhook. In the webhook, check the `verif-hash` header against the stored secret. Then call Flutterwave's verify-transaction endpoint. Then confirm status, amount, currency, and `tx_ref` against the saved `Payment`. Only then set the plan. [BIL-3, PRD 7.8, PRD 8]
- **N-04.** Process each webhook event once. The `eventKey` is the event type, a colon, and the Flutterwave transaction ID. Store it with a unique constraint. A repeated event must change nothing. [A22]
- **N-05.** Use Flutterwave test keys in every environment except production. Never print, log, or commit a key or secret. Never put a secret in the plugin bundle. [PRD 7.11]
- **N-06.** Never start checkout inside the plugin. The plugin opens the web upgrade page in the browser. [BIL-2, C9]
- **N-07.** Never lock users out of their own data. A downgraded or past-due account keeps read, edit, delete, and export. Block only the creation of new projects and decisions, and only while counts are over the free limits. [PRD 8]
- **N-08.** End or expire Pro only through the two daily jobs `subscription-past-due` and `subscription-expire`. `PAST_DUE` keeps Pro for 7 days. Compute the period end as the previous period end plus one interval, by calendar addition. Never use the payment date plus one interval. [PRD 8 Scheduled jobs, A8]
- **N-09.** On account deletion, cancel the Flutterwave subscription first. If the cancel call fails, delete nothing and return 502. If it succeeds, delete all user rows in one transaction. [ACC-2]
- **N-10.** Never use floating point for money. Store amounts only in `Payment.amount` and `Payment.taxAmount` as `Decimal(12,2)`, as the schema says. Do all money arithmetic with Prisma `Decimal`. Never store card data of any kind. [PRD 10]

### 3.2 Users, privacy, and security

- **N-11.** Keep every log private. Filter every query by the signed-in user's ID in the service layer. Never trust an ID that comes from the client alone. Return 404, never 403, for another user's resource. [PRD 7.6, PRD 7.8, C6]
- **N-12.** Never log decision text, notes, evidence, emails, passwords, or tokens. Log IDs, request IDs, and error codes only. Use one logger module that accepts a fixed set of fields. [PRD 7.8]
- **N-13.** Store session, device, reset, and email-verification tokens only as SHA-256 hashes. Show a raw token once. Hash passwords with argon2id and require 10 or more characters. Never store or log a plain password or raw token. [A2, PRD 7.3]
- **N-14.** Plugin routes use Bearer tokens and never cookies. Return CORS headers that allow a null origin and never allow credentials. Web pages use cookie sessions with `SameSite=Lax` and CSRF tokens. [PRD 7.8]
- **N-15.** Sessions last 30 days. Sign out deletes the local token and all saved drafts, and revokes the token on the server. "Sign out everywhere" and a password reset revoke every session of the account. [AUTH-3, AUTH-4, WEB-1, A4]
- **N-17.** Block checkout until the account's email is verified. [AUTH-5]
- **N-18.** `UsageEvent` rows hold user, project, type, and time. Never store decision text or search text in them. Add no other analytics, tracker, or third-party SDK. [PRD 7.12, A27]
- **N-19.** Rate-limit every API route with the limits in PRD 7.7. Use the PostgreSQL counter with one upsert statement per request. [C13, A12]
- **N-20.** Validate every request body, query string, and plugin message with the shared Zod schemas. Reject failures with 400 `VALIDATION`. [PRD 7.8]
- **N-21.** Send no user content to any outside service. The AI pipeline is Phase 2 and is forbidden now. [C10, PRD 6]
- **N-22.** Never return a stack trace. A 500 returns `INTERNAL` with a request ID. [PRD 7.6]

### 3.3 Decision data

- **N-23.** Write a `DecisionRevision` row in the same transaction as every edit, status change, link add, link remove, and relink. [C3, STA-1, STA-4, EDT-1, FIG-5, FIG-7]
- **N-24.** Require a reason of 5 or more characters only when the status changes to `REVISITED` or `SUPERSEDED`. Check it in the service, not in the Zod schema. [STA-2]
- **N-25.** Allow any status to move to any other. Set a replacement only through `POST /api/v1/decisions/[id]/supersede`. The replacement is optional, must be in the same project, cannot be the decision itself, and cannot create a cycle. Leaving `SUPERSEDED` clears the replacement and writes a revision row. [STA-3, STA-5]
- **N-26.** When you delete a decision that replaced another, set the older decision to `REVISITED` and write a revision row with the reason "replacement deleted", all in one transaction. [EDT-2]
- **N-27.** Delete for real. Never soft-delete. Deleting a decision removes its links and revisions. Deleting a project removes everything in it. [EDT-2, PRJ-3, A19]
- **N-28.** Keep a Figma link even when its node is gone. Show "Node not found". Never delete a link because its node is missing. Each link stores `fileKey`, `pageId`, `nodeId`, `nodeName`, and `nodeType`. A decision holds at most 20 links and one link per file key and node ID. [FIG-2, FIG-4]
- **N-29.** Build every Figma URL with the single function in `packages/shared`. Never build one anywhere else. [PRD 7.5]
- **N-30.** Keep the field limits. Decision title is required, 1 to 120 characters. Project name is required, 1 to 80. Text fields are plain text up to 5,000 characters. A decision has at most 10 evidence links, http or https only. Every other decision field stays optional. [DEC-1, DEC-2, DEC-4, PRJ-1, A13, A14]
- **N-31.** Store every timestamp in UTC. [A20]
- **N-32.** Search with PostgreSQL full-text search on the generated column, using the `simple` configuration, through `$queryRaw`. Add no search library or service. [LOG-2, A24]
- **N-33.** Make exports carry the status reason, the replacing decision's title, and the Figma URL of every link. The JSON export carries `schemaVersion: 1` and passes the shared Zod export schema. [EXP-1, EXP-2]

### 3.4 Safe operation

- **N-34.** Never run a destructive command against a database that is not local and disposable. Never run `prisma db push`. Run `prisma migrate reset` only on a local test database and only when the task says so. Never edit a migration that has already run. Add a new migration. Hand-edit the search column migration as PRD section 10 describes.
- **N-35.** Never delete, skip, or weaken a test, a type, or a lint rule to make a build pass.
- **N-36.** Never mock Prisma or the database in integration tests. Use a real PostgreSQL test database. [PRD 7.10]

---

## 4. How is the work arranged?

### 4.1 Folder layout

This layout is fixed. Put each file where this tree says. Do not invent new top-level folders.

```text
/
├─ AGENTS.md
├─ docs/
│  └─ PRD.md                      # read-only copy of the PRD
├─ .nvmrc                         # Node.js Active LTS major version
├─ package.json                   # root scripts and workspaces
├─ pnpm-workspace.yaml
├─ tsconfig.base.json
├─ apps/
│  ├─ plugin/
│  │  ├─ manifest.json
│  │  ├─ vite.config.ts           # vite-plugin-singlefile
│  │  ├─ src/
│  │  │  ├─ main/                 # Figma main thread, no network
│  │  │  │  ├─ index.ts
│  │  │  │  ├─ selection.ts
│  │  │  │  ├─ navigation.ts
│  │  │  │  ├─ storage.ts         # clientStorage: token and drafts
│  │  │  │  └─ messages.ts        # typed message handlers
│  │  │  └─ ui/                   # React UI in the iframe
│  │  │     ├─ main.tsx
│  │  │     ├─ App.tsx
│  │  │     ├─ screens/
│  │  │     ├─ components/
│  │  │     ├─ hooks/
│  │  │     └─ api/               # the only code that calls the backend
│  │  └─ tests/
│  └─ web/
│     ├─ prisma/
│     │  ├─ schema.prisma
│     │  └─ migrations/
│     ├─ src/
│     │  ├─ app/                  # Next.js App Router
│     │  │  ├─ (pages)/           # sign-up, sign-in, device, billing, account
│     │  │  └─ api/
│     │  │     ├─ v1/**/route.ts  # thin route handlers
│     │  │     └─ internal/cron/[job]/route.ts
│     │  └─ server/
│     │     ├─ services/          # all business rules live here
│     │     ├─ payments/          # all Flutterwave code, one module
│     │     ├─ email/             # EmailSender interface and dev sender
│     │     ├─ jobs/              # scheduled job functions
│     │     ├─ rate-limit/
│     │     ├─ auth/
│     │     ├─ logger.ts
│     │     ├─ config.ts          # limits, prices, env parsing
│     │     └─ db.ts              # the one Prisma client
│     └─ tests/                   # Vitest integration tests, real PostgreSQL
└─ packages/
   └─ shared/
      └─ src/
         ├─ schemas/              # all Zod schemas and inferred types
         ├─ figma-url.ts
         ├─ errors.ts             # error codes and ApiError
         └─ index.ts
```

Use the App Router route handlers under `app/api` as the Next.js "API routes". Do not use the Pages Router.
Use pnpm workspaces. Root scripts you must create: `dev`, `build`, `typecheck`, `lint`, `format`, `format:check`, `test`.

### 4.2 Separation rules

- **A-01.** The plugin main thread never touches the network. Only `apps/plugin/src/ui/api` calls the backend. The main thread and the UI talk through typed messages. Parse every message with Zod on receipt and drop invalid ones. [PRD 7.1, 7.2]
- **A-02.** The main thread owns the Figma API and `clientStorage`. The UI never calls the Figma API. Drafts are keyed by user ID and project ID. [DEC-3, PRD 7.2]
- **A-03.** The manifest lists only the production API domain in `networkAccess.allowedDomains`. The development domain goes in `devAllowedDomains`. [C8]
- **A-04.** `apps/plugin` and `apps/web` never import from each other. Both import from `packages/shared`. `packages/shared` holds Zod schemas, types, and pure functions. It never imports Prisma, React, or Next.js.
- **A-05.** Only `apps/web/src/server` touches Prisma. Route handlers stay thin: parse input with Zod, call one service function, map the result or error to a response. No Prisma calls in route files or React components.
- **A-06.** Every business rule lives in `server/services`. That means limits, status changes, supersede, revisions, and deletion. The UI may show the same checks for convenience. The server always enforces them.
- **A-07.** Heavy or scheduled work runs only in the cron routes. Protect them with the `CRON_SECRET` header. Never run it inside a normal request. Never run it in the plugin. [PRD 7.11, A28]
- **A-08.** All Flutterwave code lives in `server/payments`, behind one module. The webhook route only verifies the call, stores the event, and hands it to a service. [R8]
- **A-09.** Keep one rate limiter module, one logger module, one Prisma client, and one Figma URL function. Never duplicate them.
- **A-10.** The plugin UI bundle must be one self-contained HTML file. No remote scripts, fonts, or images. Keep it under 300 KB gzipped. The UI must work from 320 to 560 pixels wide. [PRD 7.9, UI-1]
- **A-11.** Keep environments apart: local, staging, and production. Each has its own database and its own Flutterwave keys. [PRD 7.11]

---

## 5. How should the code look?

**Runtime and versions**

- Use the current Active LTS release of Node.js. As of November 2026 that is Node.js 26. Check the Node.js release schedule at the start of the project. Pin the major version in `.nvmrc` and in `engines` in `package.json`. Never use a Current, odd-numbered, or pre-release Node.js version.
- For every other tool, use the latest stable release at project start. Never use alpha, beta, canary, or release-candidate builds.
- Commit the lockfile. Install with `--frozen-lockfile`. Never upgrade a major version after the project starts.

**TypeScript**

- Turn on `strict` and `noUncheckedIndexedAccess`.
- Never use `any`. Use `unknown` and narrow it with Zod.
- Never use `@ts-ignore` or non-null `!`.
- Use ES modules, `import type` for types, and named exports. Use default exports only where Next.js requires them.
- Infer types from Zod schemas. Do not write a type by hand when a schema already describes it.

**Modern and clean**

- Use `async`/`await`, `const`, optional chaining, and the built-in `fetch`. No callbacks, no `var`, no lodash, no moment.
- Use function components and hooks in React. No class components.
- One file has one job. Keep files under 300 lines. Keep functions under about 40 lines and nesting under 3 levels. Use early returns. Never nest ternaries.
- Pass an options object when a function takes more than 3 parameters.
- Never create a `utils.ts` or `helpers.ts` dumping file. Name files after what they do.
- Delete dead code and commented-out code. Never leave a `TODO` that hides missing work. Report missing work instead.

**Names and comments**

- Use `camelCase` for variables and functions, `PascalCase` for types and React components, and `kebab-case` for file names. Keep enum values and Prisma names exactly as the schema writes them.
- Name things by what they mean in the PRD: `decision`, `revision`, `figmaLink`, `supersede`.
- Comment why, not what. Where code enforces a PRD requirement or a rule in Section 3, put its ID in a short comment, for example `// BIL-1, N-02`.

**Errors and logs**

- Never swallow an error. Throw a typed `AppError` that carries one `ApiError` code from PRD 7.6.
- Never leave `console.log` in committed code. Use the logger module.

**Tooling**

- Use ESLint with `typescript-eslint` and Prettier. Treat lint warnings as errors. Never add `eslint-disable` without a comment that names the reason.

**Tests**

- Write tests with Vitest. Name a test after the behavior it proves and include the requirement or rule ID.
- Every rule in Section 3 that your task touches needs at least one test that fails when the rule is broken.
- Keep coverage at 80% or more on `packages/shared` and on the services in `apps/web/src/server`. [PRD 7.10]

---

## 6. What counts as done?

A task is done only when every item below is true. If one item is false, the task is not done. Say so plainly.

1. The code builds with no errors. These commands all pass from the repository root: `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, and `pnpm build`.
2. For any schema change: `prisma validate` passes, and the migrations apply to an empty local PostgreSQL database from the first migration to the last.
3. For any plugin change: the plugin builds to one HTML file under 300 KB gzipped.
4. Every requirement in your task works as its acceptance criteria say. Each one is proven by a passing test or a command you ran.
5. You broke no rule in Section 3, and each rule your task touched has a test.
6. You added no feature, field, route, table, screen, setting, or dependency that the PRD does not ask for.
7. You wrote the report below.

If no local PostgreSQL is available, stop and report that. Do not mock the database to get a green result.

### Final report (mandatory, last thing you write)

Copy this template. Fill every line. Never tick a box you did not verify.

```markdown
## Task report: <task name>

### Requirements
- [x] <ID> <short name>: <file or test that proves it>
- [ ] <ID> <short name>: NOT MET. <why>

### Rules from section 3 that this task touched
- <N-ID>: <where it is enforced>, <test name>

### Commands run
| Command | Result |
|---|---|
| pnpm typecheck | pass or fail |
| pnpm lint | pass or fail |
| pnpm format:check | pass or fail |
| pnpm test | pass or fail, coverage % |
| pnpm build | pass or fail |
| prisma validate / migrate (if schema changed) | pass or fail |

### New dependencies
- <name> <version>: <reason>  (or "none")

### Assumptions I made
- <assumption>  (or "none")

### Noticed but did not do (out of scope)
- <item>  (or "none")

### Blocked or open questions for the product owner
- <question>  (or "none")
```

---

## 7. What does the agent do when unsure?

You must never add a feature, invent scope, or guess to fill a gap. Follow these steps in order.

1. **Re-read.** Read the PRD requirement row and this file again.
2. **Use the smallest literal reading.** Build only what the requirement text says. Do not add anything "to be safe" or "for later".
3. **Stop and ask first** when the doubt touches money, privacy, security, the data shape, a locked choice, or any rule in Section 3. Write no code for that part until you have an answer.
4. **Otherwise,** build only the clear part. Mark the unclear part BLOCKED in your report and list your question.

### Stop and report when

- A task needs a locked choice changed (Section 2).
- The PRD contradicts itself, or contradicts this file.
- Flutterwave's real behavior differs from the PRD (PRD risk R8). Do not code around it.
- A requirement cannot be built the way the PRD says. For two known cases, use the PRD's fallback and report it: `figma.fileKey` unreadable (use the UUID fallback in A5), and file download blocked in the plugin iframe (use copy to clipboard, EXP-3).

### Open questions you must not answer yourself

| PRD question | What you do |
|---|---|
| Q1 Google sign-in | Build email and password only. |
| Q2 Free limits, price, currencies | Use the defaults in A6 and A7 as configuration values. Support USD and NGN plans through configuration. |
| Q3 AI scope and provider | Build nothing for AI. |
| Q5 Public or private plugin | Do not decide. Do not touch listing assets. |
| Q6 Email provider | Use the `EmailSender` interface and the console sender. |
| Q7 Host and database | Stay host-neutral. Read all settings from environment variables. |

### Never do these, even when stuck

- Never pull a P2, Phase 2, or Phase 3 item forward because it looks easy.
- Never add a field, endpoint, table, screen, setting, flag, or dependency "just in case".
- Never patch around a design that does not fit. Never hack a workaround. If the structure in Section 4 does not fit the task, stop and ask. Do not invent your own layout.
- Never put business logic in a route handler or a React component to save time.
- Never copy and paste a block to make something work. Move shared logic into the one place it belongs.
- Never hardcode a value to pass a test. Never stub out the rule under test.
- Never silence an error, loosen a type, or weaken a test to get a green build.
- Never run a command whose effect you do not understand.
