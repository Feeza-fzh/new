// storage.ts – clientStorage access owned by the main thread.
// AUTH-3, DEC-3, N-15, A-02: token and drafts (draft:{userId}:{projectId}) live in clientStorage.

import type { MainToUi } from '@ddl/shared';

const TOKEN_PREFIX = 'token:';

export async function readStorageValue(key: string): Promise<MainToUi> {
  const raw: unknown = await figma.clientStorage.getAsync(key);
  return {
    type: 'storage:value',
    key,
    value: raw === undefined ? null : raw,
  };
}

export async function writeStorageValue(key: string, value: unknown): Promise<void> {
  if (value === null || value === undefined) {
    await figma.clientStorage.deleteAsync(key);

    // N-15, AUTH-3: clearing a user token also removes all saved drafts for that user.
    if (key.startsWith(TOKEN_PREFIX)) {
      const userId = key.slice(TOKEN_PREFIX.length);
      if (userId.length > 0 && typeof figma.clientStorage.keysAsync === 'function') {
        const draftPrefix = `draft:${userId}:`;
        const allKeys = await figma.clientStorage.keysAsync();
        for (const existingKey of allKeys) {
          if (existingKey.startsWith(draftPrefix)) {
            await figma.clientStorage.deleteAsync(existingKey);
          }
        }
      }
    }
    return;
  }

  await figma.clientStorage.setAsync(key, value);
}
