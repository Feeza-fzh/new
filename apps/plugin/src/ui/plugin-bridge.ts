// plugin-bridge.ts – typed message sender from UI to main thread.
// A-01, N-20, PRD 7.2: validate outgoing messages with shared Zod schema before posting.

import { UiToMainMessage, type UiToMain } from '@ddl/shared';

export function sendToMain(msg: UiToMain): void {
  const valid = UiToMainMessage.parse(msg);
  parent.postMessage({ pluginMessage: valid }, '*');
}
