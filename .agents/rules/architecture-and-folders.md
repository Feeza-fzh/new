---
trigger: glob
globs: "**/apps/**, **/packages/**, **/pnpm-workspace.yaml, **/tsconfig.base.json"
description: "Folder layout and separation rules A-01 to A-11. Plugin main thread and UI, shared package, services, payments, jobs."
---
# 06 Architecture and folders

Applies to every task that creates, moves, or imports code.
Breaking any rule below fails the task, even if the code works.

PRD: sections 7.1, 7.2, 7.11, 8 (Scheduled jobs), 10.

## Layout decisions

- Use pnpm workspaces.
- Use the Next.js App Router. Route handlers under `app/api` are the "API routes" the PRD means. Never use the Pages Router.
- Root scripts you must create: `dev`, `build`, `typecheck`, `lint`, `format`, `format:check`, `test`.

## Folder layout

Put each file where this tree says. Add files only inside the listed folders. Never create a new top-level folder.

```text
/
├─ AGENTS.md
├─ docs/PRD.md                    # read-only copy of the PRD
├─ .nvmrc
├─ package.json
├─ pnpm-workspace.yaml
├─ tsconfig.base.json
├─ apps/
│  ├─ plugin/
│  │  ├─ manifest.json
│  │  ├─ vite.config.ts
│  │  ├─ src/main/                # Figma main thread, no network
│  │  │  ├─ index.ts
│  │  │  ├─ selection.ts
│  │  │  ├─ navigation.ts
│  │  │  ├─ storage.ts            # clientStorage: token and drafts
│  │  │  └─ messages.ts
│  │  ├─ src/ui/                  # React UI in the iframe
│  │  │  ├─ main.tsx
│  │  │  ├─ App.tsx
│  │  │  ├─ screens/
│  │  │  ├─ components/
│  │  │  ├─ hooks/
│  │  │  └─ api/                  # the only code that calls the backend
│  │  └─ tests/
│  └─ web/
│     ├─ prisma/ (schema.prisma, migrations/)
│     ├─ src/app/
│     │  ├─ (pages)/              # sign-up, sign-in, device, billing, account
│     │  └─ api/
│     │     ├─ v1/**/route.ts
│     │     └─ internal/cron/[job]/route.ts
│     ├─ src/server/
│     │  ├─ services/             # all business rules
│     │  ├─ payments/             # all Flutterwave code
│     │  ├─ email/                # EmailSender interface and dev sender
│     │  ├─ jobs/
│     │  ├─ rate-limit/
│     │  ├─ auth/
│     │  ├─ logger.ts
│     │  ├─ config.ts
│     │  └─ db.ts
│     └─ tests/
└─ packages/shared/src/
   ├─ schemas/
   ├─ figma-url.ts
   ├─ errors.ts
   └─ index.ts
```

## Rules

- **A-01.** The plugin main thread never touches the network. Only `apps/plugin/src/ui/api` calls the backend. The main thread and the UI talk through typed messages. Parse every message with Zod on receipt and drop invalid ones. [PRD 7.1, 7.2]
- **A-02.** The main thread owns the Figma API and `clientStorage`. The UI never calls the Figma API. Key drafts by user ID and project ID. [DEC-3, PRD 7.2]
- **A-03.** List only the production API domain in `networkAccess.allowedDomains`. Put the development domain in `devAllowedDomains`. [C8]
- **A-04.** `apps/plugin` and `apps/web` never import from each other. Both import from `packages/shared`. `packages/shared` holds Zod schemas, types, and pure functions. It never imports Prisma, React, or Next.js.
- **A-05.** Only `apps/web/src/server` touches Prisma. Route handlers stay thin: parse input with Zod, call one service function, map the result or error to a response. Never call Prisma from a route file or a React component.
- **A-06.** Put every business rule in `server/services`: limits, status changes, supersede, revisions, deletion. The UI may repeat a check for convenience. The server always enforces it.
- **A-07.** Run heavy or scheduled work only in the cron routes, protected by the `CRON_SECRET` header. Never run it inside a normal request or in the plugin. [PRD 7.11, A28]
- **A-08.** Keep all Flutterwave code in `server/payments`. The webhook route only verifies the call, stores the event, and hands it to a service. [R8]
- **A-09.** Keep one rate limiter module, one logger module, one Prisma client, and one Figma URL function. Never duplicate them.
- **A-10.** Build the plugin UI as one self-contained HTML file. No remote scripts, fonts, or images. [PRD 7.1]
- **A-11.** Keep environments apart: local, staging, production. Each has its own database and its own Flutterwave keys. [PRD 7.11]