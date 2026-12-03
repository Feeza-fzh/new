---
name: build-plugin-screen
description: "Build or change a screen or component in the Figma plugin UI at apps/plugin/src/ui, such as sign-in, project list and form, decision form, decision log with search and filters, decision detail with history, the upgrade prompt, or the Different file and Node not found states. Use this skill whenever a task touches any React file under apps/plugin/src/ui, even for a small component, because the PRD sets rules for loading, errors, offline, empty states, drafts, confirmations, backend calls, and the 320 to 560 pixel width that are easy to miss."
---

# Build a plugin screen

The plugin UI is a React app inside a small Figma iframe. It shows data and collects input. It never decides business rules. The server decides who may do what, and what the limits are (A-06, N-01). A screen that works on the happy path can still break the product if it hides a limit, retries a write, loses a draft, or leaks a request.

## Before you start

- Name the requirement IDs the screen serves: `PRJ-1 to PRJ-5`, `DEC-1 to DEC-4`, `FIG-3 to FIG-7`, `STA-1 to STA-5`, `LOG-1 to LOG-6`, `DET-1`, `EXP-1 to EXP-3`, `BIL-2`, `UI-1`. If the screen serves none, stop (S-06).
- Read the matching rows in `docs/PRD.md` section 5, plus section 7.6 and 7.9.
- Read `.agents/rules/06-architecture-and-folders.md` and `.agents/rules/04-decision-data-integrity.md`.

## Scope fence

Build only screens the MVP names. Never add buttons, tabs, or empty-state hints for: AI drafting, sharing or teams, comments, analytics, import, offline mode, FigJam, or a reviewer role (S-03, S-04, S-05, S-02). Do not build the keyboard save shortcut (DEC-5) or the "decisions for the selected node" panel (FIG-6). Both are P2.

Account pages (sign-up, sign-in, device approval, checkout, account) are web pages in `apps/web`, not plugin screens. The plugin only shows a sign-in code and opens the browser (AUTH-2, BIL-2, N-06).

## Step 1: Place the files

Put code only in these folders under `apps/plugin/src/ui/`:

| Folder | Holds |
|---|---|
| `screens/` | One file per screen |
| `components/` | Reusable pieces |
| `hooks/` | State and the plugin bridge |
| `api/` | The only code that calls the backend |

- Never call `fetch` outside `ui/api` (A-01).
- Never call the Figma API from the UI. Ask the main thread through a message. Use the `add-plugin-message` skill when you need a new one (A-02).
- Never import from `apps/web` (A-04). Types and schemas come from `packages/shared`.
- Keep rules out of components. A component may show a check for convenience. The server enforces it (A-06, U-08).

## Step 2: Give every screen four states

Each screen that loads data needs all four:

1. **Loading.** Show it while a request runs.
2. **Error.** Show a message and, for reads, a retry action.
3. **Empty.** The PRD names two: a new project shows "Record your first decision". An empty search shows a "Clear filters" action (LOG-6).
4. **Content.**

## Step 3: Handle requests the PRD way (PRD 7.6)

- Retry a failed read up to 3 times with backoff. Never retry a write on your own.
- Disable the save button while a write runs. This prevents a double save.
- When the network fails, show "You are offline" and keep the draft.
- Send the `X-Plugin-Version` header and the Bearer token through the one client in `ui/api`.

Map error codes to the user's next step:

| Code | What the screen does |
|---|---|
| `VALIDATION` | Show the message next to each field in `fields` |
| `UNAUTHORIZED` | Clear the session and restart the sign-in flow |
| `PLAN_LIMIT` | Show the upgrade prompt. Do not retry. |
| `UPGRADE_REQUIRED` | Show "Please reopen the plugin" |
| `RATE_LIMITED` | Show a wait message using `Retry-After` |
| `NOT_FOUND` | Show that the item no longer exists, and go back to the list |
| `INTERNAL` | Show a generic error with the request ID. Never show a stack trace. |

## Step 4: Plan limits come from the server

- Never write `2` or `50` in the UI. Read the plan and limits from `GET /api/v1/billing/plan` (N-01, L-09).
- The upgrade button sends a message so the main thread calls `figma.openExternal` on the web upgrade page. Never build checkout, a card form, or a price calculation in the plugin (N-06, N-37).

## Step 5: Build the forms

**Decision form** (DEC-1 to DEC-4):

- Title is the only required field, 1 to 120 characters. Every other field is optional. Plain text only, up to 5,000 characters each (N-30). Never add rich text.
- Status defaults to Proposed. Date defaults to now and can be edited. Evidence links: up to 10, http or https only.
- A save with only a title must work. Do not add "recommended" gates.
- **Drafts (DEC-3).** Closing the plugin mid-entry restores the draft for 7 days. Save and load drafts only through the storage messages. The key includes the user ID and the project ID. Saving, discarding, or signing out clears the draft (N-15).
- **Status reason (STA-2).** When the user picks Revisited or Superseded, show a reason field of 5 or more characters and block save without it. Editing other fields of a revisited decision never asks for a reason. The server enforces this too (N-24).
- **Replacement (STA-3).** The replacement picker is optional, lists decisions of the same project, and never offers the decision itself.

**Project form** (PRJ-1): name required, 1 to 80 characters. Description up to 500. Type from the PRD list.

## Step 6: Build the log and the detail view

**Log** (LOG-1 to LOG-6):

- Newest first, with an oldest-first toggle. The API returns 25 per page with a cursor. Load more with the cursor.
- Search box, multi-select status filter, from and to date filter (either end may be empty), and the result count.
- A badge on every Revisited and Superseded item. A Superseded item links to its replacement.

**Detail** (DET-1, STA-4, FIG-3, FIG-4):

- Show title, context, decision made, rationale, alternatives, rejection reason, evidence, constraints, status, date, and Figma references. Hide empty fields.
- Show revision history, newest first. Each entry shows time, changed fields, and the old and new values.
- Each Figma reference shows page name, node name, and a type icon. Clicking one sends `link:navigate`. If the reply is `missing`, show "Node not found" and keep the link (N-28). Offer relink (FIG-5) and remove (FIG-7).
- If the open file differs from the project's file, show "Different file" and block new links until the user relinks the project or creates a new one (PRJ-2, PRJ-5).

**Export** (EXP-1 to EXP-3): call the export route through `ui/api`. Try to download the file. If download is blocked in the iframe, copy the same content to the clipboard (EXP-3).

## Step 7: Confirm destructive actions (N-40)

| Action | Required confirmation |
|---|---|
| Delete a decision | A confirm dialog |
| Delete a project | The user types the project name |

Never delete on a single click. Account deletion lives on the web account page, not in the plugin.

## Step 8: Fit the window (UI-1, A-10)

- The UI must work from 320 to 560 pixels wide. Use fluid layouts. Never set a fixed width above 320 pixels. Check both widths.
- Resizing the window is a main-thread call (`figma.ui.resize`). Send it through a message.
- No remote scripts, fonts, or images. Use system fonts and inline SVG icons. They silently fail inside the plugin sandbox.
- Keep the built plugin under 300 KB gzipped (D-03). Avoid large libraries. Check the size after you build.
- Typography: use only the plugin typography tokens. Body is 11px, captions 10px, titles 13px, and only the sign-in code is larger (mono, 20px). Weights are 400 and 600. Use system fonts with Inter first. Never load a remote font. Take text colors from the `--figma-color-*` variables, and keep `themeColors: true` on in `figma.showUI`.

## Step 9: Test

- Test UI logic with Vitest under jsdom (T-08). Cover the four states, the retry rule (reads retry, writes do not), draft restore and clear, the reason field for Revisited and Superseded, and the confirmations.
- Use the `write-integration-test` skill for naming and the failing-test proof.

## Finish

1. Build the plugin to one HTML file. Report its gzipped size.
2. Check the screen at 320 and at 560 pixels wide. If you cannot run a browser check, say so in your report. Do not claim it passed.
3. List the requirement IDs and the rules touched (N-01, N-06, N-15, N-24, N-28, N-40) in your final report.