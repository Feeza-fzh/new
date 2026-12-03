---
name: add-plugin-message
description: "Wire a typed message between the Figma plugin main thread (apps/plugin/src/main) and the React UI (apps/plugin/src/ui). Use this skill whenever the plugin UI needs something from Figma (selection, file info, navigation, storage, opening a link, resizing) or the main thread needs to tell the UI something, and whenever you add or change a handler in messages.ts or a hook that posts to or listens for plugin messages, even if the task does not say 'message'. It gives the end-to-end order: shared Zod union, main-thread handler, UI sender, validation on both sides, mocked-Figma test."
---

# Add a plugin message

The Figma plugin runs in two places that cannot share code or memory.

- The **main thread** can use the Figma API and `clientStorage`. It has no network.
- The **UI** (an iframe running React) has the network. It cannot call the Figma API.

They talk only through messages. A message that is not checked on arrival is an unchecked input, so every message is parsed with Zod on the receiving side (A-01, N-20). This skill wires one message from the schema to the test.

## Before you start

- Read `docs/PRD.md` section 7.2, including its message table.
- Read `.agents/rules/06-architecture-and-folders.md` (A-01, A-02, A-03, A-04).
- Name the requirement ID the message serves (`FIG-1`, `FIG-4`, `DEC-3`, `UI-1`, ...). If you cannot, stop. Never add a message the PRD does not need (S-06).

## Step 1: Decide where the work belongs

| Need | Where it runs |
|---|---|
| Read selection, page names, file key | Main thread |
| Switch page, select a node, zoom to it | Main thread |
| Resize the plugin window (UI-1) | Main thread |
| Read or write the token or drafts (`clientStorage`) | Main thread |
| Open an external URL (checkout page, sign-in page) | Main thread |
| Call the backend API | UI, through `apps/plugin/src/ui/api` only |

If the work needs the network, it does not belong in a message handler on the main thread. Never add a `fetch` to `src/main` (A-01).

## Step 2: Check the PRD message table

PRD 7.2 lists these messages. Reuse them. Extend a payload only when a requirement needs it.

| Direction | Message | Payload |
|---|---|---|
| UI to main | `selection:subscribe` | none |
| UI to main | `file:info` | none |
| UI to main | `link:navigate` | `pageId`, `nodeId` |
| UI to main | `storage:get`, `storage:set` | `key`, `value` |
| UI to main | `open:external` | `url` |
| Main to UI | `selection:changed` | list of `nodeId`, `nodeName`, `nodeType`, `pageId`, `pageName` |
| Main to UI | `file:info` | `fileKey` (nullable), `fileName` |
| Main to UI | `navigate:result` | `ok` or `missing` |
| Main to UI | `storage:value` | `key`, `value` |

A new message type is allowed only when a requirement needs it and the table has no fit. Report it so the PRD table can be updated. Never edit the PRD (S-07).

## Step 3: Add the schema to the shared union

Put both unions in `packages/shared/src/schemas/plugin-messages.ts`. Both sides import the same file, so they cannot drift (A-04). `packages/shared` may hold only Zod schemas, types, and pure functions.

```ts
import { z } from 'zod';

export const UiToMainMessage = z.discriminatedUnion('type', [
  z.object({ type: z.literal('selection:subscribe') }),
  z.object({ type: z.literal('link:navigate'), pageId: z.string().min(1), nodeId: z.string().min(1) }),
  // add yours here
]);

export const MainToUiMessage = z.discriminatedUnion('type', [
  z.object({ type: z.literal('navigate:result'), result: z.enum(['ok', 'missing']) }),
  // add yours here
]);

export type UiToMain = z.infer<typeof UiToMainMessage>;
export type MainToUi = z.infer<typeof MainToUiMessage>;
```

Keep the `type` strings in the `area:action` form the PRD uses. Never hand-write a type that the schema already gives you (C-08).

## Step 4: Write the main-thread handler

File: `apps/plugin/src/main/messages.ts`, with the logic for the topic in its own file (`selection.ts`, `navigation.ts`, `storage.ts`).

Figma delivers a UI message to `figma.ui.onmessage`. Parse it first and drop anything invalid. Dropping silently is correct. A bad message must never throw or change state.

```ts
figma.ui.onmessage = async (raw: unknown) => {
  const parsed = UiToMainMessage.safeParse(raw);
  if (!parsed.success) return; // drop invalid messages
  const message = parsed.data;
  switch (message.type) {
    case 'link:navigate':
      return handleNavigate(message);
    // ...
  }
};

function send(message: MainToUi) {
  figma.ui.postMessage(MainToUiMessage.parse(message)); // validate outgoing too
}
```

Handler rules:

- Use the async Figma APIs, because the manifest is `documentAccess: dynamic-page` (L-04): `await figma.getNodeByIdAsync(id)` and `await figma.setCurrentPageAsync(page)`.
- Find a node's page by walking `parent` until the type is `PAGE`.
- Navigation: switch page, set `figma.currentPage.selection`, then `figma.viewport.scrollAndZoomIntoView`. If the node no longer exists, send `navigate:result` with `missing`. Never throw and never delete anything (N-28, FIG-4).
- `clientStorage` keys for drafts include the user ID and the project ID (DEC-3). Sign out deletes the token and all drafts (N-15).
- `open:external` calls `figma.openExternal`. Checkout and sign-in open in the browser. Never start checkout inside the plugin (N-06).
- Never write a secret to `clientStorage` except the session token the PRD names.

## Step 5: Write the UI sender and listener

Put the bridge in `apps/plugin/src/ui/hooks/`, for example `use-plugin-bridge.ts`. Components use the hook. They never call `parent.postMessage` directly.

```ts
// UI to main
parent.postMessage({ pluginMessage: UiToMainMessage.parse(message) }, '*');

// main to UI
window.onmessage = (event: MessageEvent) => {
  const parsed = MainToUiMessage.safeParse(event.data?.pluginMessage);
  if (!parsed.success) return; // drop invalid messages
  handle(parsed.data);
};
```

- The UI never imports or calls the Figma API (A-02).
- The UI never imports from `apps/web` (A-04).
- Clean up the listener when the component unmounts.

## Step 6: Test with a mocked `figma` global (T-08)

Tests live in `apps/plugin/tests/`. Use Vitest. Stub the global:

```ts
vi.stubGlobal('figma', { ui: { postMessage: vi.fn(), onmessage: null }, /* the parts you use */ });
```

Cover at least these cases:

1. A valid message runs the handler and posts the expected reply.
2. An invalid message is dropped. Nothing throws, nothing is posted, no state changes.
3. Every message the main thread posts passes `MainToUiMessage`.
4. Navigation to a missing node posts `navigate:result` with `missing` and changes no stored data.
5. For storage messages: the key includes the user ID and the project ID, and sign out removes the drafts.

Test the UI hook under jsdom: an invalid `pluginMessage` is ignored.

Use the `write-integration-test` skill for naming and for the failing-test proof (T-02).

## Finish

1. Confirm no `fetch` or backend URL exists under `apps/plugin/src/main`.
2. Confirm the manifest lists only the production API domain in `networkAccess.allowedDomains` (A-03). Do not change it for a message.
3. Add ID comments, for example `// FIG-4, A-01`.
4. List the message, the requirement ID, and the rules touched in your final report (D-05).