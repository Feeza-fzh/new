Design Decision Log: Product Requirements Document

Version 0.2 | November 22, 2026 | Status: revised after review (see Appendix A)

- Design Decision Log is a Figma plugin that records design decisions, the reasoning behind them, and the frames they affect.

- The MVP serves solo designers with a private log, status tracking, search, and export, sold on a freemium plan.

- The stack is TypeScript, Vite with React, Next.js, Prisma, PostgreSQL, Zod, Vitest, and Flutterwave.

Assumptions carry IDs such as A1 and are listed in section 12. A tag like (A6) points to that list. Numeric targets are proposed defaults (A1).

# 1. Product summary

Design Decision Log (DDL) is a Figma plugin for UX/UI and product designers. A designer selects a frame, records what they decided and why, and saves it to a private project log. The log is searchable, filterable by status and date, and exportable.

| **Item** | **Value** |
| --- | --- |
| Platform | Figma plugin, Figma Design files only |
| Primary user | One designer with a private account |
| Core object | A decision record linked to one or more Figma nodes |
| Storage | PostgreSQL behind a Next.js API |
| Business model | Freemium with one paid plan, billed through Flutterwave |
| Not in MVP | Teams, comments, analytics, AI, external integrations, FigJam |

Core workflow: Create project, record decision, add rationale and evidence, link Figma reference, track status, review decision history.

Value: every decision stays tied to the frame it shaped. A designer answers 'why is it like this?' without searching chats and comments.

In the MVP, a log has one reader: its owner. Handover and design reviews happen through Markdown and JSON export. Shared logs are a Phase 3 hypothesis. The team tests it by sending exports to reviewers and watching what they do.

# 2. Problem statement

Designers make dozens of decisions per project. They base them on research, usability findings, principles, technical limits, stakeholder feedback, and judgment. The reasoning ends up in Figma comments, chat threads, meeting notes, and memory. None of these point to the frame the decision shaped.

| **Problem** | **Effect on the designer** | **Addressed by** |
| --- | --- | --- |
| Reasoning is scattered across tools | The designer cannot find why a choice was made | LOG-2, DET-1 |
| Past debates repeat | The designer re-argues choices they already settled | LOG-2, STA-4, EXP-1 |
| Choices are hard to defend in reviews | The designer has a weak answer to 'why this?' | DEC-1, DEC-2, EXP-1 |
| Context is lost in handover | The next designer works without the reasoning | EXP-1, EXP-2 (export only in the MVP) |
| Rejected alternatives and trade-offs vanish | The same options get explored again | DEC-2 |
| Old decisions are hard to revisit when requirements change | The designer cannot see what a change affects | STA-1 to STA-4, FIG-3 |
| Decisions are detached from the design | Reasoning does not point to frames | FIG-2, FIG-4 |

Evidence status: this section rests on the author's experience and is untested. Before build, interview 10 designers (see V1 in section 12).

# 3. Goals and non-goals

## Goals

| **ID** | **Goal** | **Measure** | **Target (A1)** |
| --- | --- | --- | --- |
| G1 | Make logging fast | Median time to save a title-only decision, in 8 moderated usability sessions before launch | Under 20 seconds |
| G2 | Preserve reasoning | Share of decisions with a rationale | 70% or more |
| G3 | Keep decisions tied to the design | Share of decisions with at least one linked node | 60% or more |
| G4 | Make retrieval easy | Search p95 latency, and time to find a known decision | Under 500 ms, under 30 seconds |
| G5 | Reduce repeated debates | One-question email survey at day 30 (A26): 'Since you started logging, did you re-argue a settled decision less, the same, or more?' | 50% answer 'less' |
| G6 | Make change traceable | Status and field changes that write a revision row | 100% |

## Non-goals for the MVP

- Team workspaces, shared logs, and design lead review flows.

- Real-time collaboration and comments.

- Analytics dashboards.

- AI features. They arrive in Phase 2.

- Integrations with Jira, Notion, Slack, or other tools.

- FigJam and Dev Mode support.

- Offline mode.

- Rich text, images, and file uploads inside records.

- Moving a log between accounts. Handover uses export only (A16).

# 4. User personas

## Amara Okafor, in-house product designer

- **Context:** She is the only designer on a fintech squad. She ships weekly and talks to engineers daily.

- **Goals:** Log a decision in under two minutes. Defend choices in sprint reviews.

- **Pain points:** Her reasoning sits in Slack threads. Engineers ask why a flow changed and she cannot find the answer.

- **Moment of use:** After a usability test, she changes the transfer confirmation screen. She selects the frame, types the decision and rationale, adds the test finding as evidence, and saves. It takes 90 seconds.

## Tunde Bello, freelance UX designer

- **Context:** He runs three client projects at once. Each client reviews work in bursts.

- **Goals:** Keep one record per client project. Show clients why he chose a layout.

- **Pain points:** A client questions an onboarding layout six weeks later. He cannot remember the alternatives.

- **Moment of use:** He opens the project log, searches 'onboarding', reads the rejected alternatives, and exports the project to Markdown for the client.

- **Customer type:** Expected Pro customer. He reaches the free limit in the first week.

## Ngozi Eze, design lead

- **Context:** She reviews work from four designers. In the MVP she reads exported logs. A reviewer role comes later.

- **Goals:** See the reasoning behind a design before she approves it.

- **Pain points:** Designers present screens without the thinking behind them.

- **Moment of use:** She reads an exported Markdown log, sees a Superseded decision with its reason, and asks the designer about the replacement.

## Sam Adeyemi, junior designer taking over a project

- **Context:** Sam joins a project halfway. The previous designer left an export.

- **Goals:** Understand past choices before changing anything.

- **Pain points:** Old files have frames but no reasoning. Sam risks undoing settled decisions.

- **Moment of use:** Sam reads the exported log, finds an Accepted decision on navigation with its trade-offs, and keeps the pattern.

# 5. Functional requirements

P0 means required for MVP launch. P1 means targeted for the MVP and may slip to a point release. P2 means a later phase.

## Accounts and sign-in

| **ID** | **Requirement** | **Priority** | **Acceptance criteria** |
| --- | --- | --- | --- |
| AUTH-1 | Sign up with email and password. | P0 | A valid email and a password of 10 or more characters create an account. A duplicate email returns 409. The password is stored as an argon2id hash (A2). |
| AUTH-3 | Keep the session between plugin runs. | P0 | Reopening the plugin within 30 days needs no sign-in (A4). Sign out deletes the local token and all saved drafts, and revokes the token on the server. |
| AUTH-4 | Reset a password by email. | P1 | The reset link works once and expires after 60 minutes. Reset revokes all sessions (A3). |
| AUTH-5 | Verify email before checkout. | P1 | New accounts get a verification link that works once and expires after 24 hours. Checkout is blocked until the email is verified. |
| WEB-1 | Provide the web pages: sign-up, sign-in, device approval, upgrade and checkout, and account. | P0 | The device approval page shows the account email. The account page shows plan, renewal date, export, delete, and a 'Sign out everywhere' button that revokes every session of the account. |

## Projects

| **ID** | **Requirement** | **Priority** | **Acceptance criteria** |
| --- | --- | --- | --- |
| PRJ-1 | Create a project with name (required, 1-80 chars), description (0-500 chars), type (Web app, Mobile app, Design system, Marketing site, Other), and Figma file. | P0 | Saving without a name shows an inline error. A saved project appears in the list at once. |
| PRJ-2 | Link the project to the open Figma file. | P0 | The project stores the file key (A5). If the open file's key differs from the stored key, the plugin shows 'Different file' and blocks new links until the user relinks the project or creates a new one. |
| PRJ-3 | List, open, edit, and delete projects. | P0 | Deleting a project needs typed confirmation of its name. It removes the project's decisions, revisions, and links. |
| PRJ-4 | Enforce the plan limit on projects. | P0 | A free user creating a third project gets error PLAN_LIMIT and sees the upgrade prompt (A6). |
| PRJ-5 | Relink the project to the open file. | P1 | The user confirms. The project's file key updates. Links keep their page ID and node ID. Links whose node is missing show 'Node not found'. |

## Decision records

| **ID** | **Requirement** | **Priority** | **Acceptance criteria** |
| --- | --- | --- | --- |
| DEC-1 | Create a decision with only a title. | P0 | Title is required (1-120 chars). Every other field is optional. Status defaults to Proposed. Date defaults to now and can be edited. |
| DEC-2 | Record context, decision made, rationale, alternatives considered, reason for rejection, supporting evidence, and constraints and trade-offs. | P0 | Each field accepts plain text up to 5,000 characters with line breaks (A13). |
| DEC-3 | Keep unsaved drafts. | P0 | Closing the plugin mid-entry and reopening it restores the draft for 7 days. Drafts are stored under the user ID and project ID. Saving, discarding, or signing out clears them. |
| DEC-4 | Add evidence links. | P1 | Up to 10 links per decision, each with an optional label. Only http and https URLs pass validation (A14). |
| DEC-5 | Save with Ctrl or Cmd plus Enter. | P2 | The shortcut saves a valid form and shows a confirmation. |

## Figma association

| **ID** | **Requirement** | **Priority** | **Acceptance criteria** |
| --- | --- | --- | --- |
| FIG-1 | Show the current selection. | P0 | The UI shows the count and names of selected nodes. It updates within 300 ms of a selection change. |
| FIG-2 | Link selected nodes to a decision. | P0 | A decision holds up to 20 links (A14). Each link stores file key, page ID, node ID, node name, and node type. Linking the same node twice to one decision is rejected. |
| FIG-3 | Show linked references in the record. | P0 | Each reference shows page name, node name, and a type icon. |
| FIG-4 | Navigate to a linked node. | P0 | Clicking a reference switches to its page, selects the node, and zooms to it. If the node is gone, the record shows 'Node not found', keeps the name snapshot, and keeps the link. |
| FIG-5 | Relink a missing node. | P1 | The user selects a new node and confirms. The link updates and a revision row records the change. |
| FIG-6 | Show decisions linked to the selected node. | P2 | Selecting a linked node lists its decisions (A17). |
| FIG-7 | Remove a link from a decision. | P0 | The link row is deleted and a LINK_REMOVED revision is written. |

## Status and history

| **ID** | **Requirement** | **Priority** | **Acceptance criteria** |
| --- | --- | --- | --- |
| STA-1 | Set a status of Proposed, Accepted, Revisited, or Superseded. | P0 | Every status change writes a revision row with time, old status, and new status. |
| STA-2 | Require a reason for Revisited and Superseded. | P0 | Saving is blocked without a reason of 5 or more characters when the status changes to Revisited or Superseded. Edits that leave the status unchanged need no reason. The reason shows in the history. |
| STA-3 | Link a superseded decision to its replacement. | P0 | The user may pick the replacing decision from the same project. The pick is optional. The old record shows 'Superseded by' and the new one shows 'Replaces'. A decision cannot replace itself. Cycles are rejected. |
| STA-4 | Show revision history. | P0 | The detail view lists edits and status changes, newest first. Each entry shows time, changed fields, old value, and new value. |
| STA-5 | Move between statuses freely. | P0 | Any status can change to any other. Leaving Superseded clears the replacement link and writes a revision row. |

## Decision log

| **ID** | **Requirement** | **Priority** | **Acceptance criteria** |
| --- | --- | --- | --- |
| LOG-1 | List decisions in chronological order. | P0 | Newest first by default, with an oldest-first toggle. The API returns 25 items per request using a cursor. |
| LOG-2 | Search decisions. | P0 | Search covers the title and all text fields with PostgreSQL full-text search. Prefix matching works. p95 latency is under 500 ms for 1,000 decisions (A15). |
| LOG-3 | Filter by status. | P0 | The user picks one or more statuses. The result count shows. |
| LOG-4 | Filter by date. | P0 | The user sets a from date and a to date on the decision date. Either end can stay empty. |
| LOG-5 | Mark revisited and superseded decisions. | P0 | Each Revisited and Superseded item shows a badge. Superseded items link to their replacement. |
| LOG-6 | Show useful empty states. | P1 | A new project shows a 'Record your first decision' prompt. Empty search results show a 'Clear filters' action. |

## Detail, edit, and export

| **ID** | **Requirement** | **Priority** | **Acceptance criteria** |
| --- | --- | --- | --- |
| DET-1 | Show a decision detail view. | P0 | The view shows title, context, decision made, rationale, alternatives, rejection reason, evidence, constraints, status, date, and Figma references. Empty fields stay hidden. |
| EDT-1 | Edit any decision field. | P0 | Saving writes a revision row that lists each changed field. |
| EDT-2 | Delete a decision. | P0 | A confirm dialog is required. Deletion removes the decision, its links, and its revisions. If it replaced another decision, that decision's status becomes Revisited and a revision row records 'replacement deleted'. |
| EXP-1 | Export a project as Markdown. | P0 | One file lists decisions oldest first with all non-empty fields, status, status reason, the title of the replacing decision, date, and for each link the page name, node name, and Figma URL. |
| EXP-2 | Export a project as JSON. | P0 | The file holds the same data plus the revision list. It includes schemaVersion 1 and passes the shared Zod export schema. |
| EXP-3 | Copy an export to the clipboard. | P1 | The button copies the same content when file download is blocked in the plugin iframe. |

## Billing and account

| **ID** | **Requirement** | **Priority** | **Acceptance criteria** |
| --- | --- | --- | --- |
| BIL-1 | Enforce free limits on the server. | P0 | Free accounts hold 2 projects and 50 decisions in total (A6, A21). The API returns PLAN_LIMIT with HTTP 402 beyond that and writes a LIMIT_HIT usage event. The limit check and the insert run in one transaction that locks the user row. Two simultaneous saves at 49 decisions leave the count at 50, and the second save returns PLAN_LIMIT. Existing data stays readable and editable. |
| BIL-2 | Start checkout from the plugin. | P0 | The upgrade button opens the web checkout in the default browser. |
| BIL-3 | Update the plan from webhooks. | P0 | A verified successful payment sets the plan to Pro within 30 seconds. Duplicate events change nothing (A22). |
| BIL-4 | Manage and cancel the subscription on the web. | P1 | The account page shows plan, renewal date, and a cancel action. Cancel keeps Pro until period end. |
| ACC-1 | Export all account data. | P0 | A JSON file includes all projects, decisions, revisions, and links. |
| ACC-2 | Delete the account. | P0 | Typed confirmation is required. The server cancels any active subscription at Flutterwave first. If that call fails, deletion stops and the API returns 502. If it succeeds, all user rows go in one transaction. |

## Plugin interface

| **ID** | **Requirement** | **Priority** | **Acceptance criteria** |
| --- | --- | --- | --- |
| UI-1 | Fit the Figma plugin window. | P1 | The UI works from 320 to 560 pixels wide and resizes with figma.ui.resize. |

# 6. AI processing pipeline (Phase 2)

This section is Phase 2 scope. The MVP ships none of it. It is paid only. The model never writes a decision on its own. A designer confirms every output.

| **ID** | **Feature** | **Behavior** |
| --- | --- | --- |
| AI-1 | Draft from a note | The designer types a short note. The system returns a filled draft record. |
| AI-2 | Missing-field hints | The system lists empty fields that would help a later review, such as rationale or alternatives. |
| AI-3 | Duplicate check | The system flags up to 5 earlier decisions in the same project that answer the same question. |

## Inputs

- Note: plain text, up to 2,000 characters.

- Selected node metadata: names, types, and page name. No pixels and no images.

- Project name and project type.

- Up to 5 candidate decisions from the same project. Full-text search picks them using an OR query on the note's 8 most distinctive words.

## Steps

- The plugin sends POST /api/ai/drafts with the project ID, the note, and node metadata.

- The server checks plan, monthly quota (A11), rate limit, and input size.

- The server checks the account's AI consent flag. Without consent the API returns 403 and the plugin shows a consent dialog.

- The server removes email addresses and phone numbers from the note.

- The server builds an OR query from the note's 8 most distinctive words, runs full-text search, ranks by ts_rank, and keeps the top 5 candidate decisions.

- The server calls the model through the provider adapter with the fixed system prompt and the delimited inputs (A10).

- The server parses the reply with AiDraftSchema. On failure it retries once and includes the validation error. A second failure ends the request.

- The server stores an AiDraft row with status PENDING, token counts, prompt version, and latency.

- The plugin shows the draft in the normal record form. Each AI-filled field carries an 'AI suggested' label.

- The designer edits and saves. Only then the server creates the Decision and marks the AiDraft ACCEPTED or EDITED. Discarding marks it REJECTED.

## Prompts at a high level

- **System prompt:** You assist a designer who documents decisions. Use only facts in the note. Never invent research, quotes, or evidence. Leave a field empty when the note does not support it. Reply with JSON that matches the schema and nothing else.

- **Duplicate prompt:** Given the new draft and the candidate decisions, return the IDs of candidates that settle the same question. Give a one-line reason for each.

- Prompts live in versioned files. Each AiDraft row stores the prompt version.

## Output shape

import { z } from 'zod';

 

export const AiDraftSchema = z.object({

  title: z.string().max(120),

  context: z.string().max(5000).optional(),

  decisionMade: z.string().max(5000).optional(),

  rationale: z.string().max(5000).optional(),

  alternatives: z.string().max(5000).optional(),

  rejectionReason: z.string().max(5000).optional(),

  constraints: z.string().max(5000).optional(),

  missingFields: z.array(

    z.enum(['context', 'decisionMade', 'rationale', 'alternatives', 'rejectionReason', 'evidence', 'constraints'])

  ),

  duplicateCandidates: z

    .array(z.object({ decisionId: z.string(), reason: z.string().max(200) }))

    .max(5),

});

## Failure handling

| **Case** | **Behavior** |
| --- | --- |
| Provider timeout | One 25 second budget covers each request. The server retries only when the first attempt failed within 10 seconds. Set the route's maxDuration to 30. On timeout, return error AI_UNAVAILABLE. The plugin shows 'Try again'. No quota is used. |
| Invalid JSON after one retry | Return error AI_UNAVAILABLE. No quota is used. |
| Monthly quota reached | Return 429 with code AI_QUOTA. The plugin shows the reset date. |
| Five provider failures in one minute | A circuit breaker blocks AI calls for 5 minutes. The rest of the plugin keeps working. |
| Candidate search returns nothing | Skip the duplicate check and return an empty list. |

## Cost control

- Each Pro account gets 100 drafts per month (A11).

- Quota counts AiDraft rows in the calendar month that hold a valid output. Failed calls and cache hits do not count.

- Input cap: 8,000 tokens. Output cap: 800 tokens.

- The server caches a response by input hash for 24 hours.

- The server logs token counts per user and per day.

- An environment flag turns off all AI calls at once.

## Privacy

- AI use is opt-in. The consent flag lives on the account.

- The server sends data only when the designer requests a draft.

- The provider contract must bar training on submitted data. This is a selection rule for the provider (A10).

- No frame images leave the plugin.

- AiDraft rows are deleted with the account and purged after 90 days.

## Demand check before build

The day-30 email survey asks a second question: 'Would you pay USD 6 per month for AI drafting from a short note? Yes, maybe, or no.' The team builds AI-1 only if 20% or more answer yes (V2).

# 7. Technical requirements

## 7.1 Architecture

The repository is one monorepo (A18).

| **Package** | **Contents** |
| --- | --- |
| apps/plugin | Main thread code in TypeScript. The UI is Vite with React, bundled to one HTML file with vite-plugin-singlefile. Figma types come from @figma/plugin-typings. |
| apps/web | Next.js app with API routes, Prisma client, and web pages for sign-in, device approval, checkout, and account. |
| packages/shared | Zod schemas and inferred types used by the plugin and the web app. |

The plugin UI talks to the API over HTTPS. The main thread never touches the network.

## 7.2 Plugin main thread and UI messaging

Figma runs plugin code in a sandbox with no network access. The UI runs in an iframe with network access. The two sides exchange messages.

- The manifest sets editorType to figma and documentAccess to dynamic-page. The main thread uses async calls such as getNodeByIdAsync and setCurrentPageAsync.

- The manifest lists only the production API domain in networkAccess.allowedDomains. A dev domain goes in devAllowedDomains.

- Every message is a member of a Zod discriminated union. The receiving side parses it and drops invalid messages.

- The main thread owns clientStorage. It stores the session token and unsaved drafts. Drafts are keyed by user ID and project ID and are deleted on sign out.

- The main thread finds a node's page by walking up its parents until the type is PAGE.

| **Direction** | **Message** | **Payload** |
| --- | --- | --- |
| UI to main | selection:subscribe | none |
| UI to main | file:info | none |
| UI to main | link:navigate | pageId, nodeId |
| UI to main | storage:get, storage:set | key, value |
| UI to main | open:external | url |
| Main to UI | selection:changed | array of nodeId, nodeName, nodeType, pageId, pageName |
| Main to UI | file:info | fileKey (nullable), fileName |
| Main to UI | navigate:result | ok or missing |
| Main to UI | storage:value | key, value |

## 7.3 Auth flow

- The plugin calls POST /api/auth/device. The server returns deviceCode, userCode, verifyUrl, expiresIn (600), and interval (2).

- The plugin opens verifyUrl in the browser through the main thread and shows the userCode.

- The user signs in on the web page.

- The plugin polls POST /api/auth/device/poll with the deviceCode every 2 seconds.

- After approval the server returns a session token once. It stores only the SHA-256 hash.

- The main thread saves the token in clientStorage. The UI sends it as a Bearer token.

- The token expires after 30 days (A4). The plugin then restarts the flow.

The deviceCode is 32 random bytes. Approval needs a signed-in web session with a CSRF token.

## 7.4 API routes

Every route below sits under the /api/v1 prefix. The plugin sends an X-Plugin-Version header on every request. Below the minimum version, the API returns 426 with code UPGRADE_REQUIRED and the plugin shows 'Please reopen the plugin'.

| **Method** | **Route** | **Purpose** | **Auth** |
| --- | --- | --- | --- |
| POST | /api/auth/signup | Create account | None |
| POST | /api/auth/login | Web sign-in | None |
| POST | /api/auth/logout | Revoke session | Session |
| POST | /api/auth/logout-all | Revoke every session of the account | Web session |
| POST | /api/auth/email/verify | Verify email address | Verification token |
| POST | /api/auth/device | Start device flow | None |
| POST | /api/auth/device/poll | Poll for token | Device code |
| POST | /api/auth/device/approve | Approve code | Web session |
| POST | /api/auth/password/forgot | Send reset email | None |
| POST | /api/auth/password/reset | Set new password | Reset token |
| GET, POST | /api/projects | List, create | Bearer |
| GET, PATCH, DELETE | /api/projects/[id] | Read, edit, delete | Bearer |
| GET, POST | /api/projects/[id]/decisions | List with search and filters, create | Bearer |
| GET, PATCH, DELETE | /api/decisions/[id] | Read, edit, delete | Bearer |
| GET | /api/decisions/[id]/revisions | Revision history | Bearer |
| POST | /api/decisions/[id]/links | Add Figma links | Bearer |
| PATCH, DELETE | /api/links/[id] | Relink, remove | Bearer |
| POST | /api/decisions/[id]/supersede | Mark replaced by another decision | Bearer |
| GET | /api/projects/[id]/export | Markdown or JSON export (format query) | Bearer |
| GET | /api/account/export | Full account export | Bearer |
| DELETE | /api/account | Delete account | Bearer |
| GET | /api/billing/plan | Current plan and limits | Bearer |
| POST | /api/billing/checkout | Create Flutterwave payment | Web session |
| POST | /api/billing/webhook | Flutterwave events | Signature |
| POST | /api/billing/cancel | Cancel subscription | Web session |
| POST | /api/ai/drafts | Phase 2 draft | Bearer |
| POST | /api/internal/cron/[job] | Run a scheduled job | CRON_SECRET header |

## 7.5 Shared Zod shapes

import { z } from 'zod';

 

export const DecisionStatus = z.enum(['PROPOSED', 'ACCEPTED', 'REVISITED', 'SUPERSEDED']);

const text = z.string().max(5000);

 

export const FigmaLinkInput = z.object({

  fileKey: z.string().min(1),

  pageId: z.string().min(1),

  nodeId: z.string().min(1),

  nodeName: z.string().max(200),

  nodeType: z.string().max(40),

});

 

export const EvidenceLink = z.object({

  url: z.string().url().refine((u) => /^https?:\/\//.test(u)),

  label: z.string().max(100).optional(),

});

 

export const DecisionCreate = z.object({

  title: z.string().trim().min(1).max(120),

  context: text.optional(),

  decisionMade: text.optional(),

  rationale: text.optional(),

  alternatives: text.optional(),

  rejectionReason: text.optional(),

  evidence: text.optional(),

  evidenceLinks: z.array(EvidenceLink).max(10).default([]),

  constraints: text.optional(),

  decidedAt: z.string().datetime().optional(),

  status: DecisionStatus.default('PROPOSED'),

  links: z.array(FigmaLinkInput).max(20).default([]),

});

 

export const DecisionUpdate = DecisionCreate.omit({ links: true })

  .partial()

  .extend({

    statusReason: z.string().trim().min(5).max(1000).optional(),

  });

 

export const DecisionListQuery = z.object({

  q: z.string().trim().max(200).optional(),

  status: z.array(DecisionStatus).optional(),

  from: z.coerce.date().optional(),

  to: z.coerce.date().optional(),

  order: z.enum(['asc', 'desc']).default('desc'),

  cursor: z.string().optional(),

  limit: z.coerce.number().int().min(1).max(50).default(25),

});

 

export const ProjectType = z.enum(['WEB_APP', 'MOBILE_APP', 'DESIGN_SYSTEM', 'MARKETING_SITE', 'OTHER']);

 

export const ProjectCreate = z.object({

  name: z.string().trim().min(1).max(80),

  description: z.string().max(500).optional(),

  type: ProjectType.default('OTHER'),

  figmaFileKey: z.string().min(1).optional(),

  figmaFileName: z.string().max(200).optional(),

});

 

export const ApiError = z.object({

  error: z.object({

    code: z.enum([

      'VALIDATION', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT',

      'PLAN_LIMIT', 'RATE_LIMITED', 'UPGRADE_REQUIRED', 'INTERNAL',

    ]),

    message: z.string(),

    fields: z.record(z.string()).optional(),

  }),

});

 

export const ExportJson = z.object({

  schemaVersion: z.literal(1),

  exportedAt: z.string().datetime(),

  project: ProjectCreate.extend({ id: z.string() }),

  decisions: z.array(

    DecisionCreate.extend({

      id: z.string(),

      replacedByDecisionId: z.string().nullable(),

      replacedByTitle: z.string().nullable(),

      statusReason: z.string().nullable(),

      links: z.array(FigmaLinkInput.extend({ figmaUrl: z.string().url() })),

      revisions: z.array(z.object({

        at: z.string().datetime(),

        changedFields: z.array(z.string()),

        reason: z.string().nullable(),

      })),

    })

  ),

});

Three rules go with these shapes. First, the service checks statusReason, not the schema. It requires a reason only when the status changes to Revisited or Superseded. Second, a decision changes its replacement only through POST /api/decisions/[id]/supersede, and it changes its links only through the links routes. Third, one function in packages/shared builds the Figma URL for a link: https://www.figma.com/design/{fileKey}/?node-id={nodeId}, with ':' in the node ID replaced by '-'. The exports use it (EXP-1, EXP-2). Phase 2 adds the AI_QUOTA and AI_UNAVAILABLE error codes.

## 7.6 Error handling

| **HTTP status** | **Code** | **When** |
| --- | --- | --- |
| 400 | VALIDATION | Zod parse fails. The body lists the failing fields. |
| 401 | UNAUTHORIZED | Token missing, expired, or revoked. The plugin restarts sign-in. |
| 402 | PLAN_LIMIT | A free limit blocks the write. |
| 403 | FORBIDDEN | Consent is missing or the plan lacks the feature. Resources owned by other users return 404. |
| 404 | NOT_FOUND | The resource does not exist. The API returns 404 for other users' resources too. |
| 409 | CONFLICT | Duplicate email, duplicate link, or a supersede cycle. |
| 426 | UPGRADE_REQUIRED | The plugin version is below the minimum. The plugin shows 'Please reopen the plugin'. |
| 429 | RATE_LIMITED | A limit is reached. The response carries a Retry-After header. Phase 2 adds AI_QUOTA. |
| 500 | INTERNAL | Unexpected error. The body holds a request ID, never a stack trace. |

The plugin retries failed GET requests up to 3 times with backoff. It never retries writes on its own. It disables the save button while a write runs. When the network fails, it shows 'You are offline' and keeps the draft.

## 7.7 Rate limits (A12)

| **Scope** | **Limit** |
| --- | --- |
| Authenticated API, per user | 120 requests per minute |
| Auth endpoints, per IP | 10 requests per minute |
| Device poll, per device code | 1 request per 2 seconds |
| Export endpoints, per user | 5 requests per minute |

The app stores fixed-window counters in PostgreSQL so the limits hold across serverless instances. Each request runs one upsert statement: INSERT ... ON CONFLICT (key, windowStart) DO UPDATE SET count = count + 1 RETURNING count. The team revisits this if API p95 passes its target.

## 7.8 Security

- Passwords use argon2id (A2). Session, device, and reset tokens are stored as SHA-256 hashes.

- All traffic uses HTTPS.

- The plugin iframe has a null origin. Bearer-token API routes return CORS headers that allow it and never allow credentials. Web pages use cookie sessions with SameSite Lax and CSRF tokens.

- Every query filters by the signed-in user's ID in the service layer. No route trusts an ID from the client alone.

- Zod parses every request body, query, and message.

- The webhook route checks the verif-hash header against the stored secret. It then verifies the transaction with Flutterwave before it changes any plan.

- Logs never hold decision text, notes, or tokens.

- CI runs a dependency audit on every pull request.

## 7.9 Performance targets (A15)

| **Area** | **Target** |
| --- | --- |
| Plugin cold start to first render | Under 2 seconds |
| Plugin UI bundle | Under 300 KB gzipped |
| API read p95 | Under 300 ms |
| Search p95 at 1,000 decisions | Under 500 ms |
| Selection update in the UI | Under 300 ms |
| Export of 500 decisions | Under 3 seconds |

## 7.10 Testing plan with Vitest

- **Unit tests:** Zod schemas, status transition rules, supersede cycle check, plan limit logic, Markdown and JSON export builders, and link snapshot logic.

- **Integration tests:** API routes against a real PostgreSQL test database with Prisma migrations applied. Cover the device auth flow, plan limits, search and filters, revision writes, and account deletion. Add three cases: two simultaneous saves at 49 decisions leave the count at 50, a supersede link that crosses projects is rejected, and account deletion stops when the Flutterwave cancel call fails.

- **Webhook tests:** Signed fixture events cover valid payment, duplicate event, bad signature, amount mismatch, and failed payment.

- **Plugin tests:** Main thread handlers run against a mocked figma global. UI logic runs under Vitest with jsdom.

- **Manual Figma checklist:** Selection updates, navigation across pages, a deleted node, a duplicated file, and the offline state. The team runs it before each release.

- **Gates:** Typecheck, lint, and tests run on every pull request. Coverage on packages/shared and API services stays at 80% or higher (A1).

## 7.11 Operations

- **Environments:** local, staging, and production. Each has its own database and its own Flutterwave keys. Only production uses live keys.

- **Error tracking:** covers the web app and the plugin UI.

- **Alerts:** fire when a WebhookEvent stays unprocessed for 5 minutes, or when the API 5xx rate passes 1% in an hour.

- **Backups:** the team backs up the database daily and tests a restore once per quarter (A19).

- **Scheduled jobs:** run from the host's cron. The cron calls POST /api/internal/cron/{job} with a CRON_SECRET header (A28). Section 8 lists the jobs.

## 7.12 Usage events

The API writes one UsageEvent row when a user opens a decision (DECISION_VIEWED), runs a search (SEARCH_RUN), runs an export (EXPORT_RUN), or hits a plan limit (LIMIT_HIT). A row holds the user, the project, the type, and the time. It never holds decision text (A27). Rows are deleted with the account. Section 11 uses these rows.

# 8. Business model

## Plans

| **Feature** | **Free** | **Pro** |
| --- | --- | --- |
| Projects | 2 (A6) | Unlimited |
| Decisions in total | 50 (A6, A21) | Unlimited |
| Search, filters, status, history | Yes | Yes |
| Markdown and JSON export | Yes | Yes |
| AI drafting (Phase 2) | No | 100 drafts per month (A11) |

Price (A7): USD 6 per month or USD 60 per year. If the team sells in NGN, it sets NGN prices in configuration. Each currency and interval needs its own Flutterwave payment plan, so the system holds up to four plans: monthly and yearly in each currency.

## Billing flow with Flutterwave

- The user clicks Upgrade in the plugin. The plugin opens the web upgrade page in the browser.

- The user signs in if needed, then picks an interval and a currency.

- The server calls POST /api/billing/checkout. It creates a unique tx_ref, saves a PENDING payment attempt, and requests a Flutterwave hosted payment with the matching payment plan ID.

- The user pays on the Flutterwave page and returns to the web app.

- Flutterwave sends a charge webhook. The server checks the verif-hash header and saves the event under its eventKey (A22). The eventKey is the event type, a colon, and the Flutterwave transaction ID.

- The server calls Flutterwave's verify transaction endpoint. It checks status, amount, currency, and tx_ref. Only then it sets the plan to Pro and stores the period end.

- The return page runs the same verify step, so the user sees Pro at once. The shared function is idempotent.

- Each renewal charge sends a new webhook. The server extends the period end.

The team confirms endpoint names and payloads against the current Flutterwave documentation before building (see risk R8).

## Failed payments, cancellation, and downgrade

- A daily job sets the status to PAST_DUE when a renewal is unpaid at the period end (see Scheduled jobs below). Pro stays on for 7 days (A8). The app emails the user on day 0 and day 5.

- If no payment succeeds in 7 days, a daily job drops the account to Free.

- Cancel keeps Pro until the period end. The server also cancels the subscription at Flutterwave.

- Account deletion cancels the subscription at Flutterwave first (ACC-2).

- A downgraded account keeps all data. The user can read, edit, delete, and export. Creating new projects or decisions stays blocked until counts fall under the free limits.

## Refunds (A9)

- A user may request a refund within 7 days of a payment by emailing support.

- The team issues the refund through Flutterwave. A refund webhook sets the plan to Free.

- Renewal charges are refunded only for billing errors.

## Taxes (A25)

Prices are tax inclusive. Nigerian VAT may apply to digital services sold to local customers. Tax registration and remittance sit outside this PRD. The team takes advice before launch. The Payment table stores the gross amount and an optional tax amount.

## Scheduled jobs

Jobs run from the host's cron (A28). Period end equals the previous period end plus one interval, by calendar addition. It never equals the payment date plus one interval.

| **Job** | **Schedule** | **What it does** |
| --- | --- | --- |
| subscription-past-due | Daily | Sets a Subscription to PAST_DUE and stamps pastDueSince when currentPeriodEnd has passed and no successful Payment covers the period. Sends the day-0 email. |
| subscription-expire | Daily | Moves PAST_DUE subscriptions older than 7 days to CANCELED and sets User.plan to FREE. Sends the day-5 reminder to subscriptions that are still PAST_DUE. |
| purge-short-lived | Daily | Deletes RateLimitBucket rows older than 1 day, expired DeviceCode rows, and expired or revoked Session rows. |
| purge-webhooks | Daily | Deletes WebhookEvent payloads older than 90 days. |
| purge-ai-drafts (Phase 2) | Daily | Deletes AiDraft rows older than 90 days. |

## Break-even

Break-even equals monthly fixed cost (host, database, email, domain) divided by net price per Pro user after Flutterwave fees and tax. The team fills in the figures after Q7 and Q9. Phase 2 adds AI cost per Pro user, capped at USD 0.60 per month.

# 9. Risks

| **ID** | **Type** | **Risk** | **Likelihood** | **Impact** | **Mitigation** |
| --- | --- | --- | --- | --- | --- |
| R1 | Product | Designers skip logging because it feels like extra work. | High | High | Title-only save (DEC-1), draft restore (DEC-3), a keyboard shortcut (DEC-5), and the activation metric in section 11. |
| R2 | Product | Solo-only scope limits value and word of mouth. | Medium | Medium | Offer Markdown and JSON export now. Plan shared logs for Phase 3. Interview 10 designers before build (V1) and again after launch. |
| R3 | Product | Free limits are too tight or too loose. | Medium | Medium | Keep limits in configuration. Review conversion and churn 60 days after launch (A6). |
| R4 | Technical | The plugin cannot read figma.fileKey. | Medium | High | Run the week 0 spike (V3). Use the fallback in A5 if the key is missing. |
| R5 | Technical | Node IDs change or nodes vanish after copy, paste, or deletion. | High | Medium | Keep a name snapshot (FIG-2), show 'Node not found' (FIG-4), and allow relink (FIG-5). |
| R6 | Technical | The plugin iframe blocks file downloads. | Medium | Low | Offer copy to clipboard (EXP-3). |
| R7 | Platform | Figma changes plugin APIs, manifest rules, or review rules. | Medium | High | Pin the typings version. Follow the Figma changelog. Keep the main-thread surface small. Allow extra time for Community review. |
| R8 | Platform | Flutterwave endpoints, webhook payloads, or currency support differ from this PRD's assumptions. | Medium | High | Build against the Flutterwave sandbox in week 1. Keep payments behind one service module. Add a reconciliation script that compares Payment rows with Flutterwave records. |
| R9 | Business | Few free users become paid users. | High | High | Track conversion. Test prices. Use Phase 2 AI as the paid driver. |
| R10 | Technical | A data leak exposes confidential client design reasoning. | Low | High | Follow section 7.8. Encrypt the database at rest through the host. Take daily backups. Keep content out of logs. |
| R11 | Business | Card payments fail for some Nigerian users. | Medium | Medium | Sell in NGN if the open question allows. Show clear payment errors. Offer a support email. |
| R12 | Technical | Serverless functions exhaust PostgreSQL connections. | Medium | Medium | Use a pooled connection string and one shared Prisma client per instance. |
| R13 | Legal | Users store client secrets. Phase 2 AI sends notes to a provider. | Medium | High | Make AI opt-in. Redact contact details. Choose a provider that bars training on submitted data. State this in the privacy policy. |
| R14 | Product | Figma ships a native decision log. | Low | High | Compete on status lifecycle, revision history, and export. Watch Figma releases. |
| R15 | Business | Flutterwave live-mode approval takes longer than planned. | Medium | High | Apply in week 0. Keep billing behind a feature flag. Launch after approval. |
| R16 | Technical | A stolen session token exposes a designer's decisions for up to 30 days. | Low | High | Add 'Sign out everywhere' to the account page (WEB-1). Revoke all sessions on password reset (AUTH-4). |
| R17 | Delivery | One developer is a single point of failure for the plan. | Medium | High | Document the repo. Cap scope at P0 and P1. Use the contingency in section 13. |

# 10. Prisma data model

The schema below targets PostgreSQL. Models and fields marked Phase 2 stay out of the MVP migration. The team adds them in the Phase 2 migration.

generator client {

  provider = "prisma-client-js"

}

 

datasource db {

  provider = "postgresql"

  url      = env("DATABASE_URL")

}

 

enum DecisionStatus {

  PROPOSED

  ACCEPTED

  REVISITED

  SUPERSEDED

}

 

enum ProjectType {

  WEB_APP

  MOBILE_APP

  DESIGN_SYSTEM

  MARKETING_SITE

  OTHER

}

 

enum PlanTier {

  FREE

  PRO

}

 

enum BillingInterval {

  MONTHLY

  YEARLY

}

 

enum Currency {

  USD

  NGN

}

 

enum SubscriptionStatus {

  ACTIVE

  PAST_DUE

  CANCELED

}

 

enum PaymentStatus {

  PENDING

  SUCCESSFUL

  FAILED

  REFUNDED

}

 

enum SessionKind {

  PLUGIN

  WEB

}

 

enum DeviceCodeStatus {

  PENDING

  APPROVED

  CONSUMED

}

 

enum RevisionType {

  CREATED

  EDITED

  STATUS_CHANGED

  LINK_ADDED

  LINK_REMOVED

  LINK_RELINKED

}

 

enum UsageEventType {

  DECISION_VIEWED

  SEARCH_RUN

  EXPORT_RUN

  LIMIT_HIT

}

 

// Phase 2 migration. Do not ship in the MVP.

enum AiDraftStatus {

  PENDING

  ACCEPTED

  EDITED

  REJECTED

}

 

model User {

  id             String          @id @default(cuid())

  email          String          @unique

  passwordHash   String

  emailVerifiedAt DateTime?

  plan           PlanTier        @default(FREE)

  createdAt      DateTime        @default(now())

  updatedAt      DateTime        @updatedAt

  sessions       Session[]

  deviceCodes    DeviceCode[]

  passwordResets PasswordReset[]

  projects       Project[]

  revisions      DecisionRevision[]

  subscription   Subscription?

  payments       Payment[]

  usageEvents    UsageEvent[]

}

 

model Session {

  id         String      @id @default(cuid())

  userId     String

  user       User        @relation(fields: [userId], references: [id], onDelete: Cascade)

  kind       SessionKind

  tokenHash  String      @unique

  createdAt  DateTime    @default(now())

  expiresAt  DateTime

  revokedAt  DateTime?

  lastUsedAt DateTime?

 

  @@index([userId])

}

 

model DeviceCode {

  id             String           @id @default(cuid())

  deviceCodeHash String           @unique

  userCode       String           @unique

  status         DeviceCodeStatus @default(PENDING)

  userId         String?

  user           User?            @relation(fields: [userId], references: [id], onDelete: Cascade)

  createdAt      DateTime         @default(now())

  expiresAt      DateTime

  lastPolledAt   DateTime?

 

  @@index([expiresAt])

}

 

model PasswordReset {

  id        String    @id @default(cuid())

  userId    String

  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  tokenHash String    @unique

  expiresAt DateTime

  usedAt    DateTime?

  createdAt DateTime  @default(now())

 

  @@index([userId])

}

 

model Project {

  id            String      @id @default(cuid())

  userId        String

  user          User        @relation(fields: [userId], references: [id], onDelete: Cascade)

  name          String

  description   String?

  type          ProjectType @default(OTHER)

  figmaFileKey  String?

  figmaFileName String?

  createdAt     DateTime    @default(now())

  updatedAt     DateTime    @updatedAt

  decisions     Decision[]

 

  @@unique([id, userId])

  @@index([userId, createdAt])

}

 

model Decision {

  id              String         @id @default(cuid())

  projectId       String

  project         Project        @relation(fields: [projectId, userId], references: [id, userId], onDelete: Cascade)

  userId          String

  title           String

  context         String?        @db.Text

  decisionMade    String?        @db.Text

  rationale       String?        @db.Text

  alternatives    String?        @db.Text

  rejectionReason String?        @db.Text

  evidence        String?        @db.Text

  evidenceLinks   Json           @default("[]")

  constraints     String?        @db.Text

  status          DecisionStatus @default(PROPOSED)

  decidedAt       DateTime       @default(now())

  replacedById    String?

  replacedBy      Decision?      @relation("Supersede", fields: [replacedById], references: [id], onDelete: SetNull)

  replaces        Decision[]     @relation("Supersede")

  searchVector    Unsupported("tsvector")?

  createdAt       DateTime       @default(now())

  updatedAt       DateTime       @updatedAt

  links           FigmaLink[]

  revisions       DecisionRevision[]

 

  @@index([projectId, decidedAt(sort: Desc), id])

  @@index([projectId, status])

  @@index([userId])

}

 

model FigmaLink {

  id         String   @id @default(cuid())

  decisionId String

  decision   Decision @relation(fields: [decisionId], references: [id], onDelete: Cascade)

  fileKey    String

  pageId     String

  nodeId     String

  nodeName   String

  nodeType   String

  createdAt  DateTime @default(now())

  updatedAt  DateTime @updatedAt

 

  @@unique([decisionId, fileKey, nodeId])

  @@index([fileKey, nodeId])

}

 

model DecisionRevision {

  id         String       @id @default(cuid())

  decisionId String

  decision   Decision     @relation(fields: [decisionId], references: [id], onDelete: Cascade)

  userId     String

  user       User         @relation(fields: [userId], references: [id], onDelete: Cascade)

  type       RevisionType

  changes    Json         @default("[]")

  reason     String?

  createdAt  DateTime     @default(now())

 

  @@index([decisionId, createdAt])

}

 

model Subscription {

  id                String             @id @default(cuid())

  userId            String             @unique

  user              User               @relation(fields: [userId], references: [id], onDelete: Cascade)

  provider          String             @default("flutterwave")

  flwPlanId         String

  flwSubscriptionId String?

  interval          BillingInterval

  currency          Currency

  status            SubscriptionStatus

  currentPeriodEnd  DateTime

  cancelAtPeriodEnd Boolean            @default(false)

  pastDueSince      DateTime?

  createdAt         DateTime           @default(now())

  updatedAt         DateTime           @updatedAt

}

 

model Payment {

  id              String          @id @default(cuid())

  userId          String

  user            User            @relation(fields: [userId], references: [id], onDelete: Cascade)

  txRef           String          @unique

  flwTransactionId String?        @unique

  amount          Decimal         @db.Decimal(12, 2)

  taxAmount       Decimal?        @db.Decimal(12, 2)

  currency        Currency

  interval        BillingInterval

  status          PaymentStatus   @default(PENDING)

  paidAt          DateTime?

  refundedAt      DateTime?

  createdAt       DateTime        @default(now())

 

  @@index([userId, createdAt])

}

 

model WebhookEvent {

  id          String    @id @default(cuid())

  provider    String    @default("flutterwave")

  eventKey    String    @unique

  type        String

  payload     Json

  receivedAt  DateTime  @default(now())

  processedAt DateTime?

}

 

model RateLimitBucket {

  key         String

  windowStart DateTime

  count       Int      @default(0)

 

  @@id([key, windowStart])

  @@index([windowStart])

}

 

model UsageEvent {

  id        String         @id @default(cuid())

  userId    String

  user      User           @relation(fields: [userId], references: [id], onDelete: Cascade)

  projectId String?

  type      UsageEventType

  createdAt DateTime       @default(now())

 

  @@index([userId, createdAt])

  @@index([type, createdAt])

}

 

// Phase 2 migration. Do not ship in the MVP.

model AiDraft {

  id            String        @id @default(cuid())

  userId        String

  user          User          @relation(fields: [userId], references: [id], onDelete: Cascade)

  projectId     String

  project       Project       @relation(fields: [projectId], references: [id], onDelete: Cascade)

  decisionId    String?       @unique

  decision      Decision?     @relation(fields: [decisionId], references: [id], onDelete: SetNull)

  inputHash     String

  status        AiDraftStatus @default(PENDING)

  promptVersion String

  model         String?

  inputTokens   Int?

  outputTokens  Int?

  latencyMs     Int?

  output        Json

  createdAt     DateTime      @default(now())

 

  @@index([userId, createdAt])

  @@index([inputHash])

}

The Phase 2 migration also adds User.aiConsent, User.aiDrafts, Project.aiDrafts, and Decision.aiDraft, which point at the AiDraft model.

## Search column migration

Prisma cannot create a generated column. After prisma migrate dev --create-only, edit the migration so it adds the column and its index with this SQL:

ALTER TABLE "Decision" ADD COLUMN "searchVector" tsvector

  GENERATED ALWAYS AS (

    to_tsvector('simple',

      coalesce("title", '') || ' ' || coalesce("context", '') || ' ' ||

      coalesce("decisionMade", '') || ' ' || coalesce("rationale", '') || ' ' ||

      coalesce("alternatives", '') || ' ' || coalesce("rejectionReason", '') || ' ' ||

      coalesce("evidence", '') || ' ' || coalesce("constraints", ''))

  ) STORED;

 

CREATE INDEX "Decision_searchVector_idx" ON "Decision" USING GIN ("searchVector");

The API reads this column with $queryRaw. It builds prefix queries such as to_tsquery('simple', 'onboard:*').

## Design notes

| **Choice** | **Reason** |
| --- | --- |
| User.plan caches the plan | Limit checks (BIL-1) stay fast. Subscription stays the source of truth. The webhook updates both in one transaction. |
| Decision.userId repeats the project owner | Limit counts and ownership checks need no join. A composite foreign key on projectId and userId makes the database enforce that both match the project owner. |
| Supersede uses a self-relation, replacedById | One row per replacement (STA-3). SetNull on delete lets EDT-2 set the older decision to Revisited in the same transaction. |
| Revision.changes is a JSON list of field, from, and to | Revisions keep working when fields change. The history view (STA-4) needs no joins. |
| FigmaLink is its own table | A decision links to many nodes. The unique key on decision, file key, and node ID blocks duplicates (FIG-2). Node IDs repeat across files, so the file key belongs in the key. The fileKey and nodeId index supports FIG-6. |
| evidenceLinks is JSON on Decision | The list holds 10 items at most and no query reads it alone (DEC-4). |
| searchVector is a generated column with a GIN index | It meets the search target in LOG-2. |
| Session, device, and reset tokens are stored as hashes | A database leak does not leak usable tokens. |
| WebhookEvent.eventKey is unique | Duplicate Flutterwave events do nothing (A22). |
| Payment holds gross and tax amounts | It supports the tax note in section 8 (A25). |
| RateLimitBucket uses a composite key | Fixed-window counters work across serverless instances. A daily job deletes old rows. |
| Pagination index on projectId, decidedAt, id | Cursor pages stay fast (LOG-1). The cursor encodes decidedAt and id. |
| Cascade deletes from User and Project | They meet ACC-2 and PRJ-3. |
| AiDraft keeps output and token counts | Phase 2 cost tracking and the 90-day purge need them. The model ships in the Phase 2 migration, not the MVP. |
| User.emailVerifiedAt | AUTH-5 blocks checkout until the email is verified. |
| UsageEvent holds type, project, and time only | It measures retrieval and limit hits (section 11) without storing decision text (A27). |

# 11. Success metrics

**North star:** Weekly documented projects. A documented project has 3 or more decisions created or edited in the week. It shows that designers keep using the log, not just try it. It counts writing. The retrieval rate below counts reading, which is the other half of the product promise.

| **Metric** | **Definition** | **Formula** | **Data source** | **Target (A1)** |
| --- | --- | --- | --- | --- |
| Weekly documented projects (north star) | Projects with 3 or more decisions created or edited in a calendar week | Count of projects meeting the rule | Decision and DecisionRevision tables | 100 by day 90 after public launch |
| Activation rate | New accounts that save a first decision within 24 hours of sign-up | Activated accounts divided by new accounts | User and Decision tables | 40% |
| Link rate (G3) | Decisions with at least one Figma link | Decisions with a link divided by all decisions created | Decision and FigmaLink tables | 60% |
| Rationale rate (G2) | Decisions with a non-empty rationale | Decisions with rationale divided by all decisions created | Decision table | 70% |
| Week-4 retention | Accounts from a sign-up week that create or edit a decision in the fourth week after sign-up | Retained accounts divided by the cohort size | User, Decision, DecisionRevision tables | 25% |
| Free-to-paid conversion | Activated accounts created 30 to 60 days ago that hold an active Pro plan | Pro accounts divided by activated accounts in the window | User, Decision, and Subscription tables | 3% |
| Lifecycle use rate | Projects older than 30 days with 5 or more decisions that hold at least one Revisited or Superseded decision | Projects with the status divided by eligible projects | Decision table | 30% |
| Retrieval rate | Weekly documented projects where the owner runs a search or opens a decision recorded 7 or more days earlier | Those projects divided by weekly documented projects | UsageEvent and Decision tables | 50% |
| Limit-hit rate | Activated accounts that receive PLAN_LIMIT within 30 days | Accounts with a LIMIT_HIT event divided by activated accounts | UsageEvent table | 20% to 40% |

Two goals use other sources. G1 (time to save a title-only decision) comes from moderated usability tests with 8 designers before launch. G5 (fewer repeated debates) comes from a one-question email survey at day 30 (A26). G4 search latency comes from API timing logs. G6 holds by design because every change writes a revision row.

## Guardrails

- API 5xx rate stays under 1% per day.

- Unprocessed webhook events older than 5 minutes: 0.

- Refunds stay under 5% of payments.

- Search p95 stays under 500 ms.

## Limit rule

Under 10% limit-hit rate means the free limits are too loose. Over 50% together with week-4 retention below target means raise the limits to 3 projects and 100 decisions.

# 12. Assumptions

Three lists follow. The first holds decisions from the brief. The second holds every assumption this PRD adds. The third holds the assumptions the team must test before build. A tag such as (A6) in the text points to the second list.

## Confirmed in the brief

| **ID** | **Assumption** |
| --- | --- |
| C1 | Records live in PostgreSQL behind the Next.js API. Plugin storage only caches the session. |
| C2 | The MVP has no offline mode. |
| C3 | Every edit and status change writes a revision row. A superseded decision links to its replacement. |
| C4 | A Figma link stores file key, page ID, node ID, and a name snapshot. A missing node shows 'Node not found'. |
| C5 | The product supports Figma Design files only. FigJam is out of scope. |
| C6 | Each account has a private log. Design leads act as read-only reviewers in later phases. |
| C7 | Sign-in uses a browser flow with a short-lived code that the plugin polls. The MVP uses email and password. |
| C8 | The plugin manifest lists the backend domain in its allowed network domains. |
| C9 | Pricing is freemium with free caps and one paid plan billed monthly or yearly through Flutterwave. Checkout happens on the web. Webhooks update the plan. Failed payments get a grace period, then the account drops to Free with data readable. |
| C10 | The AI pipeline is Phase 2 and paid only. A designer confirms every AI output. |
| C11 | Export covers Markdown and JSON, one project at a time. Users can export all data and delete their account. |
| C12 | The log is paginated. Search uses PostgreSQL full-text search. |
| C13 | All API routes have per-user rate limits. |

## Added by this PRD

| **ID** | **Assumption** |
| --- | --- |
| A1 | ASSUMPTION: All numeric targets, limits, and effort estimates are proposed defaults. The team has not validated them. |
| A2 | ASSUMPTION: Passwords use argon2id with a 10-character minimum. |
| A3 | ASSUMPTION: A transactional email provider with an HTTP API sends reset and billing emails. No provider is chosen. |
| A4 | ASSUMPTION: Session tokens last 30 days and live in clientStorage. |
| A5 | ASSUMPTION: The project stores figma.fileKey when the plugin can read it. If it cannot, the plugin writes a UUID into root plugin data and uses that as the file identity. In that fallback mode, a duplicated file shares the project with the original. This is accepted. |
| A6 | ASSUMPTION: Free accounts hold 2 projects and 50 decisions in total. |
| A7 | ASSUMPTION: Pro costs USD 6 per month or USD 60 per year. NGN prices come from configuration. |
| A8 | ASSUMPTION: A failed renewal keeps Pro on for a 7-day grace period. |
| A9 | ASSUMPTION: Refunds are available for 7 days after a payment. |
| A10 | ASSUMPTION: The AI provider sits behind an adapter interface. No provider is chosen. |
| A11 | ASSUMPTION: Each Pro account gets 100 AI drafts per month. |
| A12 | ASSUMPTION: The rate limits in section 7.7 apply, stored as fixed-window counters in PostgreSQL. |
| A13 | ASSUMPTION: Decision text fields hold plain text up to 5,000 characters. |
| A14 | ASSUMPTION: A decision holds up to 20 Figma links and up to 10 evidence links. |
| A15 | ASSUMPTION: The performance targets in section 7.9 apply. |
| A16 | ASSUMPTION: Handover between accounts uses export in the MVP. JSON import arrives in Phase 2. |
| A17 | ASSUMPTION: Showing decisions for a selected node (FIG-6) is added scope at priority P2. |
| A18 | ASSUMPTION: The repository is a monorepo with apps/plugin, apps/web, and packages/shared. The web app runs on any Node.js host with managed PostgreSQL. |
| A19 | ASSUMPTION: Deleted data leaves the live database at once. Backups roll off within 35 days. |
| A20 | ASSUMPTION: Timestamps are stored in UTC and shown in the designer's local time zone. |
| A21 | ASSUMPTION: The free decision limit counts decisions across all of a user's projects. |
| A22 | ASSUMPTION: The server processes each webhook event once. The event key makes repeats harmless. |
| A23 | ASSUMPTION: Alternatives and rejection reasons are free-text fields, not structured lists. |
| A24 | ASSUMPTION: Search uses the 'simple' text search configuration. It does not stem words, so it works across languages. |
| A25 | ASSUMPTION: Prices include tax. Tax registration and remittance are outside this PRD. |
| A26 | ASSUMPTION: The day-30 survey is an email the team sends. It is not in the requirement list. It asks two questions: the G5 question and the AI demand question in section 6. |
| A27 | ASSUMPTION: UsageEvent rows store user, project, type, and time only. They never store decision text. |
| A28 | ASSUMPTION: The chosen host can run scheduled jobs by calling an HTTP route with a secret header. |

## Assumptions to test before build

| **ID** | **Assumption** | **Test** | **Pass mark** |
| --- | --- | --- | --- |
| V1 | Designers log decisions during real work | 10 interviews plus a 5-day trial of the plugin spike | 7 of 10 log 3 or more decisions |
| V2 | Designers will pay | Fake upgrade button and survey in the beta | 15% say they would pay the Pro price |
| V3 | The plugin can read figma.fileKey | Week 0 spike in a public-plugin build | Key returned, or the fallback in A5 is accepted |
| V4 | Flutterwave recurring plans work in USD and NGN, and renewals reach us | Sandbox plus one live test payment | Renewal webhook arrives in both currencies |
| V5 | File download works in the plugin iframe | Week 0 spike | Works, or EXP-3 becomes P0 |
| V6 | Figma Community review takes under 3 weeks | Submit the beta build early | Approval received (A1) |

# 13. Phased roadmap

Estimates assume one full-time developer (A1).

| **Phase** | **Scope** | **Exit criteria** | **Effort** |
| --- | --- | --- | --- |
| MVP | All P0 and P1 requirements in section 5: accounts and device sign-in, projects, decisions, Figma links and navigation, status and history, log with search and filters, export, free limits, Flutterwave checkout and webhooks, account export and deletion. | All P0 tests pass. No open P0 or P1 bugs. 20 beta designers each log 5 or more decisions. One real payment completes end to end and reconciles. Search meets the p95 target. The manual Figma checklist passes. Assumption tests V1 to V6 pass or have an accepted fallback. | About 16 calendar weeks |
| Phase 2 | P2 items (DEC-5, FIG-6). The AI pipeline (AI-1 to AI-3), built only if the demand check in section 6 passes. JSON import. Google sign-in if the open question says yes. Price and limit tuning. | AI drafts are accepted or edited in 40% or more of requests. AI cost per Pro user stays under USD 0.60 per month. Import round-trips an export without loss. Free-to-paid conversion reaches the section 11 target. | 8 to 10 weeks |
| Phase 3 | Team workspaces and roles. Shared logs and log transfer between accounts. A reviewer role for design leads. Comments on decisions. Basic analytics. One external integration at a time, starting with the one users ask for most. FigJam support. | 10 paying teams. A team plan with per-seat billing in production. Reviewers open 60% of shared decisions within 7 days. Phase 3 adds a SHARED_DECISION_OPENED event type to UsageEvent. | 14 to 18 weeks |

## MVP schedule

| **Step** | **Calendar weeks** |
| --- | --- |
| Before build: designer interviews, spike (V1, V3, V5), start the Flutterwave live application | 1 |
| Repo setup, shared Zod package, database, CI | 1 |
| Accounts, device sign-in, sessions, rate limits, web pages | 2.5 |
| Projects, decisions, log, search, filters | 3 |
| Figma selection, linking, navigation, relink | 2 |
| Status lifecycle, revisions, export | 1.5 |
| Closed beta with billing off. The team builds billing, webhooks, plan limits, and cron jobs in parallel | 3 |
| Hardening, launch, contingency | 2 |
| **Total** | **About 16** |

# 14. Open questions

| **#** | **Question** | **Decision it blocks** | **Suggested default** | **Owner** | **Needed by** |
| --- | --- | --- | --- | --- | --- |
| Q1 | Do we also support Google sign-in? | Auth scope and web sign-in pages (AUTH-1 to AUTH-3). | Email and password only in the MVP. Add Google in Phase 2. | Product owner | Before the accounts work package |
| Q2 | What are the free tier limits, the paid price, and the currencies (NGN, USD, or both)? | BIL-1, section 8, and the setup of Flutterwave payment plans. | Use A6 and A7. Sell in both currencies and set the NGN price in configuration. | Product owner | Before billing work starts |
| Q3 | Is AI in the MVP or in Phase 2, and which model provider is used? | Section 6 scheduling and the provider adapter (A10). | Phase 2. Pick a provider that bars training on submitted data and returns JSON reliably. | Product owner | Before Phase 2 |
| Q4 | What are the launch targets (installs, paying users)? | Targets in section 11 and the price review (R3, R9). | Use the section 11 targets until the team sets its own. | Product owner | Before billing work starts |
| Q5 | Is the plugin public on Figma Community or private at launch? | Review timeline, listing assets, and support setup (R7). | Run a beta with 20 to 50 designers, then list publicly. | Product owner | Before week 1 |
| Q6 | Which transactional email provider sends reset and billing emails? | AUTH-4, AUTH-5, and the failed-payment reminders (A3). | Any provider with an HTTP API. | Product owner | Before the accounts work package |
| Q7 | Where do the web app and database run? | Connection pooling, backups, cron, and the deployment pipeline (A18, A28, R12). | A Node.js host with managed PostgreSQL, daily backups, and scheduled HTTP calls. | Product owner | Before the accounts work package |
| Q8 | Can the plugin read figma.fileKey in the chosen publish mode? | PRJ-2 and the file identity design (A5, R4). | Run the week 0 spike. Use the UUID fallback if the key is missing. | Product owner | Before week 1 |
| Q9 | Which currencies does the Flutterwave account support for subscriptions? | The number of payment plans and the checkout page (R8). | Create USD and NGN plans in the sandbox first. | Product owner | Before week 1 |
| Q10 | Which privacy policy, terms, data protection registration (for example under Nigeria's data protection law), and tax steps apply? | Beta launch and the Community listing (A25, R13). | Ask a lawyer and an accountant. Finish both policies before the beta and the tax advice before the first live payment. | Product owner | Before the beta |
| Q11 | How will the team recruit 20 beta designers? | The beta exit criteria in section 13. | Invite from your own design network and communities. Start a waitlist in week 1. | Product owner | Week 1 |

# Appendix A: Changes from version 0.1

This version applies every correction from the review. Each row names the lapse, the change, and where it landed.

| **Lapse** | **Change** | **Where** |
| --- | --- | --- |
| L1 | Stated that a log has one reader and that sharing happens by export | Section 1 |
| L2 | Corrected the problem-to-requirement mapping and added an evidence note | Section 2 |
| L3 | Aligned the G1 and G5 measures with how they are measured | Section 3 |
| L4 | Export now carries status reason, replacing decision, and Figma URLs | EXP-1, EXP-2, section 7.5 |
| L5 | Marked Tunde as the expected Pro customer and added limit-hit tracking | Section 4, section 11 |
| L6 | Defined status transitions and moved the reason check to the service | STA-2, STA-3, STA-5 |
| L7 | Added email verification, web pages, and emailVerifiedAt | AUTH-5, WEB-1, section 10 |
| L8 | Made the free-limit check atomic | BIL-1, section 7.10 |
| L9 | Added project relink and link removal, and documented the fallback case | PRJ-5, FIG-7, A5 |
| L10 | Drafts clear on sign out. Added a plugin window size requirement | DEC-3, AUTH-3, UI-1 |
| L11 | Fixed the AI duplicate search, quota counting, and timeouts | Section 6 |
| L12 | Added a demand check before building AI | Section 6, section 13 |
| L13 | Fixed the 403 and 404 contradiction | Section 7.6 |
| L14 | Removed the duplicate supersede and links paths from DecisionUpdate | Section 7.5 |
| L15 | Added API versioning, environments, alerts, backups, and cron | Sections 7.4, 7.11 |
| L16 | Added daily jobs that set PAST_DUE and end Pro | Section 8 |
| L17 | Defined the webhook eventKey and payload purge | Section 8 |
| L18 | Account deletion cancels the Flutterwave subscription first | ACC-2 |
| L19 | Added a break-even formula | Section 8 |
| L20 | Added risks R15 to R17 | Section 9 |
| L21 | Added fileKey to the FigmaLink unique key | Section 10 |
| L22 | Added a composite foreign key to Decision | Section 10 |
| L23 | Labeled AI models as Phase 2 and removed them from the MVP schema | Sections 7.5, 10 |
| L24 | Added UsageEvent and the retrieval rate metric | Sections 7.12, 10, 11 |
| L25 | Fixed the conversion denominator and added guardrails | Section 11 |
| L26 | Added assumptions to test before build | Section 12 |
| L27 | Replaced the MVP schedule with a 16 week plan that includes the beta | Section 13 |
| L28 | Made the Phase 3 exit measurable | Section 13 |
| L29 | Added owners and dates to open questions, revised Q10, added Q11 | Section 14 |

	Design Decision Log PRD v0.2	Page
