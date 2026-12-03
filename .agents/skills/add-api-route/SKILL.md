---
name: add-api-route
description: "Build or change an API route handler under /api/v1 or /api/internal/cron in apps/web, including cron job routes, the Flutterwave webhook route, and the device sign-in routes. Use this skill whenever a task adds, edits, or wires a route.ts file, implements an endpoint from PRD section 7.4, or creates a scheduled job entry point, even when the task only says 'add the endpoint for X'. It gives the exact build order: route-list check, shared Zod schema, authentication, rate limit, validation, one service call, error mapping, test."
---

# Add an API route

A route handler in this project is a thin adapter. It turns an HTTP request into one service call and turns the result back into HTTP. All business rules live in `apps/web/src/server/services` (A-05, A-06). If you catch yourself writing a rule inside `route.ts`, stop and move it to a service.

Why the order below matters: each step guards one failure the rules files treat as a failed task. Skipping a step usually leaves the route working and the product unsafe.

## Before you start

Read these. Do not work from memory.

- `docs/PRD.md` section 7.4 (route list), 7.5 (Zod shapes), 7.6 (errors), 7.7 (rate limits), 7.8 (security).
- `.agents/rules/03-security-and-privacy.md` and `.agents/rules/06-architecture-and-folders.md`.

## Step 1: Check the route is in the PRD list

1. Find the method and path in the PRD 7.4 table. Note its auth column.
2. Name the requirement ID it serves (for example `STA-3` for supersede). If you cannot name one, stop. Never add a route that is not in the table (L-08, S-06).
3. Confirm the path starts with `/api/v1`, or `/api/internal/cron/[job]` for scheduled jobs.

## Step 2: Write the shared Zod schemas first

Put request and response schemas in `packages/shared/src/schemas/` and export inferred types (C-08). The plugin and the backend must import the same schema.

- Reuse an existing schema from PRD 7.5 (`DecisionCreate`, `DecisionUpdate`, `DecisionListQuery`, `ProjectCreate`, `ApiError`). Never write a second schema for the same shape.
- Never add `links` or `replacedByDecisionId` to `DecisionUpdate`. Links change only through the links routes. A replacement changes only through the supersede route (N-25).
- Never put the status-reason rule in the schema. The service checks it (N-24).
- Add a new error code only if PRD 7.5 and 7.6 already list it.

## Step 3: Create the route file

Path: `apps/web/src/app/api/v1/<path>/route.ts`. Dynamic segments use `[id]`. Export one function per method (`GET`, `POST`, `PATCH`, `DELETE`). Use App Router route handlers, never the Pages Router (06 layout decisions).

## Step 4: Follow this handler order

Keep this order. The earlier steps are cheap and protect the later ones.

1. **Request ID.** Create one. Put it in every error body and log line.
2. **Version check (plugin routes only).** Read the `X-Plugin-Version` header. Below the minimum, return 426 with code `UPGRADE_REQUIRED`.
3. **Rate limit.** Use the one rate limiter module in `server/rate-limit` (A-09, N-19).
   - Auth endpoints: limit by IP, 10 per minute, before anything else.
   - Authenticated routes: authenticate first, then limit by user, 120 per minute.
   - Export routes: 5 per minute per user.
   - Device poll: 1 per 2 seconds per device code.
   - Over the limit: 429 with code `RATE_LIMITED` and a `Retry-After` header.
4. **Authenticate.**
   - Plugin routes: Bearer token only. Never read a cookie (N-14). Look up the SHA-256 hash of the token in `Session` (N-13). Missing, expired, or revoked: 401 `UNAUTHORIZED`.
   - Web routes: cookie session with `SameSite=Lax` plus a CSRF token on every state-changing method.
   - Public routes (sign-up, login, device start, password forgot and reset, email verify): no auth, IP rate limit only.
5. **Validate.** Parse the body, query string, and path parameters with the shared Zod schemas (N-20). On failure return 400 `VALIDATION` with a `fields` map. Never read raw `request.json()` values past this point.
6. **Call one service function.** Pass `userId` from the session, never from the body or query (N-11). One route calls one service function. If you need two, the service is missing a use case. Add it there.
7. **Map the result.** Return the shared response shape. Never return a Prisma row with `passwordHash` or token hashes.
8. **Map errors.** Catch `AppError` and convert it to the `ApiError` body. Catch everything else, log the request ID, and return 500 `INTERNAL` (C-05, N-22).

CORS for plugin routes: the plugin iframe has a null origin. Answer `OPTIONS` and add headers that allow that origin, and never allow credentials (N-14). Keep this in one helper under `server/auth/`. Do not copy it into each route.

## Status code table

| Status | Code | Use |
|---|---|---|
| 400 | `VALIDATION` | Zod parse failed |
| 401 | `UNAUTHORIZED` | Token missing, expired, revoked |
| 402 | `PLAN_LIMIT` | Free limit reached |
| 403 | `FORBIDDEN` | Consent missing or plan lacks the feature. Never for another user's resource. |
| 404 | `NOT_FOUND` | Missing, or owned by another user (N-11) |
| 409 | `CONFLICT` | Duplicate email, duplicate link, supersede cycle |
| 426 | `UPGRADE_REQUIRED` | Plugin version too old |
| 429 | `RATE_LIMITED` | Rate limit hit |
| 500 | `INTERNAL` | Anything unexpected. Request ID only, no stack trace. |

## Shape of a route (follow the order, not the names)

Import the real modules from this repo. The helper names below are placeholders.

```ts
// STA-3, N-11, N-19, N-20, N-22
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const requestId = newRequestId();
  try {
    assertPluginVersion(request);                       // 426
    const session = await authenticateBearer(request);  // 401
    await rateLimit({ key: `user:${session.userId}:api` }); // 429
    const input = SupersedeInput.parse(await request.json()); // 400
    const result = await supersedeDecision({            // one service call
      userId: session.userId,
      decisionId: params.id,
      ...input,
    });
    return json(result, { requestId });
  } catch (error) {
    return errorResponse(error, requestId);             // AppError -> ApiError, else 500
  }
}
```

## Special routes

**Cron routes** (`/api/internal/cron/[job]`, `POST`). The handler order differs because there is no user.

1. Read the `CRON_SECRET` header. Compare it with the configured secret using a constant-time comparison. Mismatch: 401. Never run the job (A-07).
2. Accept only these MVP job names: `subscription-past-due`, `subscription-expire`, `purge-short-lived`, `purge-webhooks`. Any other name: 404. Never add `purge-ai-drafts` (Phase 2).
3. Call the job function in `server/jobs`. Never put job logic in the route.
4. Return 200 with a small count summary. Jobs must be safe to run twice.
5. Never log decision text or emails in job output (N-12).

**Flutterwave webhook** (`POST /api/v1/billing/webhook`, auth is the signature). The route only checks the `verif-hash` header, stores the event, and hands it to a service in `server/payments` (A-08). The four verification steps in N-03 live in that service, not in the route. A bad signature changes nothing and stores nothing.

**Device sign-in routes.** A device code works once and expires after 10 minutes (N-16). The poll route enforces 1 request per 2 seconds per device code.

## Finish

1. Re-check the PRD 7.4 row: method, path, auth column, rate limit.
2. Write the tests with the `write-integration-test` skill. At minimum cover 400, 401, 404 for another user's resource, and 429. Add 426 for plugin routes and 401 for a bad `CRON_SECRET` on cron routes.
3. Put the requirement and rule IDs in short comments, for example `// BIL-3, N-03`.
4. Mention every touched rule in your final report (D-05).