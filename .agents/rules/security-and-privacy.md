---
trigger: always_on
description: "Security and privacy rules N-11 to N-22, N-39. User isolation, tokens, sessions, logging, rate limits, validation."
---
# 03 Security and privacy

Applies to anything touching accounts, sessions, tokens, requests, logs, or user content.
Breaking any rule below fails the task, even if the code works and the tests pass.

PRD: AUTH-1 to AUTH-5, WEB-1, sections 7.3, 7.6, 7.7, 7.8, 7.12.

## Rules

### Privacy of the log

- **N-11.** Keep every log private. Filter every query by the signed-in user's ID in the service layer. Never trust an ID that comes from the client alone. For another user's resource, return 404, never 403. [PRD 7.6, 7.8, C6]
- **N-12.** Never log decision text, notes, evidence, emails, passwords, or tokens. Log IDs, request IDs, and error codes only. Use one logger module that accepts a fixed set of fields. [PRD 7.8]
- **N-18.** `UsageEvent` rows hold user, project, type, and time only. Never store decision text or search text in them. Add no other analytics, tracker, or third-party SDK. [PRD 7.12, A27]
- **N-21.** Send no user content to any outside service. The AI pipeline is Phase 2 and forbidden. [C10, PRD 6]

### Accounts, tokens, and sessions

- **N-13.** Store session, device, reset, and email-verification tokens only as SHA-256 hashes. Show a raw token once. Hash passwords with argon2id and require 10 or more characters. Never store or log a plain password or raw token. [A2, PRD 7.3]
- **N-14.** Plugin routes use Bearer tokens and never cookies. Return CORS headers that allow a null origin and never allow credentials. Web pages use cookie sessions with `SameSite=Lax` and CSRF tokens. [PRD 7.8]
- **N-15.** Sessions last 30 days. Sign out deletes the local token and all saved drafts, and revokes the token on the server. "Sign out everywhere" and a password reset revoke every session of the account. [AUTH-3, AUTH-4, WEB-1, A4]
- **N-17.** Block checkout until the account's email is verified. [AUTH-5]
- **N-39.** Make a password reset link single-use and valid for 60 minutes. Make an email verification link single-use and valid for 24 hours. [AUTH-4, AUTH-5]

### Request handling

- **N-19.** Rate-limit every API route with PostgreSQL counters. Limits: 120 requests per minute per user on the authenticated API, 10 per minute per IP on auth endpoints, 5 per minute per user on export endpoints. [C13, A12, PRD 7.7]
- **N-20.** Validate every request body, query string, and plugin message with the shared Zod schemas. Reject failures with 400 `VALIDATION`. [PRD 7.8]
- **N-22.** Never return a stack trace. A 500 returns `INTERNAL` with a request ID. [PRD 7.6]