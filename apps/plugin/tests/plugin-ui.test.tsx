// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/ui/App.js';
import {
  apiDelete,
  apiGet,
  apiPost,
  formatApiError,
  setUnauthorizedHandler,
} from '../src/ui/api/client.js';
import { usePluginMessage } from '../src/ui/hooks/use-plugin-message.js';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

type Mounted = {
  container: HTMLDivElement;
  unmount: () => Promise<void>;
};

async function renderNode(node: ReactNode): Promise<Mounted> {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  let root: Root | null = null;
  await act(async () => {
    root = createRoot(container);
    root.render(node);
  });
  return {
    container,
    unmount: async () => {
      await act(async () => {
        root?.unmount();
      });
      container.remove();
    },
  };
}

function dispatchMainMessage(pluginMessage: unknown): void {
  window.dispatchEvent(new MessageEvent('message', { data: { pluginMessage } }));
}

function jsonRes(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

describe('plugin UI bridge, API client, and screens (A-01, AUTH-2, AUTH-3, PRJ-1..5, UI-1, N-15, N-16, N-40, T-08)', () => {
  let cleanups: Array<() => Promise<void>> = [];

  beforeEach(() => {
    cleanups = [];
    vi.spyOn(window.parent, 'postMessage').mockImplementation(() => {});
  });

  afterEach(async () => {
    for (const fn of cleanups) {
      await fn();
    }
    setUnauthorizedHandler(null);
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('A-01, N-20, T-08: usePluginMessage drops invalid pluginMessage payloads and forwards valid ones', async () => {
    const received: unknown[] = [];

    function Harness() {
      usePluginMessage('file:info', (msg) => received.push(msg));
      return null;
    }

    const mounted = await renderNode(<Harness />);
    cleanups.push(mounted.unmount);

    await act(async () => {
      dispatchMainMessage(null);
      dispatchMainMessage({ type: 'unknown:msg' });
      dispatchMainMessage({ type: 'file:info', fileKey: 'fk-1', fileName: 'Design' });
    });

    expect(received).toEqual([{ type: 'file:info', fileKey: 'fk-1', fileName: 'Design' }]);
  });

  it('PRD 7.6, T-08: apiGet retries up to 3 times on failure; apiPost never retries writes; handles 204, 401, 426, 429', async () => {
    let getCalls = 0;
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith('/retry-ok')) {
        getCalls += 1;
        if (getCalls < 3) {
          throw new Error('network');
        }
        return jsonRes({ ok: true });
      }
      if (u.endsWith('/write-fail')) {
        expect(init?.method).toBe('POST');
        throw new Error('network');
      }
      if (u.endsWith('/del-204')) {
        return new Response(null, { status: 204 });
      }
      if (u.endsWith('/old-plugin')) {
        return jsonRes({ error: { code: 'UPGRADE_REQUIRED', message: 'Old plugin' } }, 426);
      }
      if (u.endsWith('/limited')) {
        return jsonRes({ error: { code: 'RATE_LIMITED', message: 'Slow down' } }, 429, {
          'Retry-After': '15',
        });
      }
      return jsonRes({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }, 401);
    });
    vi.stubGlobal('fetch', fetchMock);

    const getRes = await apiGet<{ ok: boolean }>('/retry-ok', 'tok');
    expect(getRes).toEqual({ ok: true, data: { ok: true } });
    expect(getCalls).toBe(3);

    const callsBeforeWrite = fetchMock.mock.calls.length;
    const postRes = await apiPost('/write-fail', { a: 1 }, 'tok');
    expect(postRes.ok).toBe(false);
    if (!postRes.ok) {
      expect(postRes.offline).toBe(true);
      expect(formatApiError(postRes)).toBe('You are offline');
    }
    expect(fetchMock.mock.calls.length - callsBeforeWrite).toBe(1);

    const delRes = await apiDelete<void>('/del-204', 'tok');
    expect(delRes.ok).toBe(true);

    const upgradeRes = await apiGet('/old-plugin', 'tok');
    expect(upgradeRes.ok).toBe(false);
    if (!upgradeRes.ok) {
      expect(formatApiError(upgradeRes)).toBe('Please reopen the plugin');
    }

    const rateRes = await apiPost('/limited', {}, 'tok');
    expect(rateRes.ok).toBe(false);
    if (!rateRes.ok) {
      expect(formatApiError(rateRes)).toContain('15s');
    }

    const onUnauth = vi.fn();
    setUnauthorizedHandler(onUnauth);
    await apiGet('/unauth', 'tok');
    expect(onUnauth).toHaveBeenCalledTimes(1);
  });

  it('AUTH-2, N-16: SignInScreen shows Log in button, opens web auth page on click, polls >= 2s, and signs in on approval', async () => {
    vi.useFakeTimers();
    let pollCount = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const u = String(url);
        if (u.endsWith('/api/v1/auth/device')) {
          return jsonRes(
            {
              deviceCode: 'dev-secret-code',
              userCode: 'ABCD2345',
              verifyUrl: 'http://localhost:3000/device?code=ABCD2345',
              expiresIn: 600,
              interval: 1, // Even if response suggests 1s, UI clamps to >= 2s (N-16).
            },
            201,
          );
        }
        if (u.endsWith('/api/v1/auth/device/poll')) {
          pollCount += 1;
          if (pollCount === 1) {
            return jsonRes({ status: 'PENDING' });
          }
          return jsonRes({
            status: 'APPROVED',
            token: 'session-tok-1',
            expiresAt: new Date(Date.now() + 86400000).toISOString(),
            user: {
              id: 'user-1',
              email: 'a@example.com',
              plan: 'FREE',
              emailVerified: false,
            },
          });
        }
        if (u.endsWith('/api/v1/projects')) {
          return jsonRes({ items: [] });
        }
        return jsonRes({}, 404);
      }),
    );

    const mounted = await renderNode(<App />);
    cleanups.push(mounted.unmount);

    // Main thread replies that no user is signed in yet.
    await act(async () => {
      dispatchMainMessage({ type: 'storage:value', key: 'ddl:currentUserId', value: null });
    });

    const loginBtn = Array.from(mounted.container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Log in'),
    );
    expect(loginBtn).toBeTruthy();
    await act(async () => {
      loginBtn?.click();
    });

    expect(window.parent.postMessage).toHaveBeenCalledWith(
      {
        pluginMessage: {
          type: 'open:external',
          url: 'http://localhost:3000/device?code=ABCD2345',
        },
      },
      '*',
    );
    expect(mounted.container.textContent).toContain('Waiting for browser sign-in...');
    expect(mounted.container.textContent).not.toContain('Complete sign-in in your browser');
    expect(mounted.container.textContent).not.toContain('Open login page again');
    expect(mounted.container.textContent).not.toContain('Start over');
    expect(mounted.container.textContent).not.toContain('ABCD2345');

    // At 1500ms, no poll must have fired yet (N-16: >= 2s).
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(pollCount).toBe(0);

    // At 2000ms -> PENDING; at 4000ms -> APPROVED.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500);
    });
    expect(pollCount).toBe(2);
    expect(mounted.container.textContent).toContain('+ New Project');
    expect(mounted.container.textContent).not.toContain('Create your first project');
    expect(mounted.container.querySelector('.plugin-projects-empty-list')).not.toBeNull();
    const gridToggle = mounted.container.querySelector(
      '[aria-label="Grid view"]',
    ) as HTMLButtonElement | null;
    expect(gridToggle).not.toBeNull();
    await act(async () => {
      gridToggle?.click();
    });
    expect(mounted.container.querySelector('.plugin-projects-empty-grid')).not.toBeNull();
  });

  it('PRJ-1..PRJ-5, BIL-1, N-40, N-15, UI-1: project list, different-file badge, relink, typed delete, and PLAN_LIMIT', async () => {
    const projects = [
      {
        id: 'proj-1',
        name: 'Checkout',
        description: null,
        type: 'WEB_APP',
        figmaFileKey: 'other-file-key',
        figmaFileName: 'Old File',
        decisionCount: 3,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const u = String(url);
        const method = init?.method ?? 'GET';
        if (u.endsWith('/api/v1/projects') && method === 'GET') {
          return jsonRes({ items: projects });
        }
        if (u.endsWith('/api/v1/projects') && method === 'POST') {
          return jsonRes(
            {
              error: {
                code: 'PLAN_LIMIT',
                message: 'Free plan project limit reached',
              },
            },
            402,
          );
        }
        if (u.endsWith('/api/v1/projects/proj-1') && method === 'GET') {
          return jsonRes(projects[0]);
        }
        if (u.endsWith('/api/v1/projects/proj-1') && method === 'PATCH') {
          return jsonRes({ ...projects[0], figmaFileKey: 'open-file-key' });
        }
        if (u.endsWith('/api/v1/projects/proj-1') && method === 'DELETE') {
          projects.splice(0, 1);
          return new Response(null, { status: 204 });
        }
        if (u.endsWith('/api/v1/auth/logout')) {
          return jsonRes({ ok: true });
        }
        return jsonRes({}, 404);
      }),
    );

    const mounted = await renderNode(<App />);
    cleanups.push(mounted.unmount);

    // Bootstrap signed-in session step by step so ProjectListScreen mounts before file:info arrives.
    await act(async () => {
      dispatchMainMessage({ type: 'storage:value', key: 'ddl:currentUserId', value: 'user-1' });
    });
    await act(async () => {
      dispatchMainMessage({ type: 'storage:value', key: 'token:user-1', value: 'tok-abc' });
    });
    await act(async () => {
      dispatchMainMessage({
        type: 'file:info',
        fileKey: 'open-file-key',
        fileName: 'Current File',
      });
    });

    // PRJ-2: Different file banner + Relink shown.
    expect(mounted.container.textContent).toContain('Checkout');
    expect(mounted.container.textContent).toContain('Different file');
    expect(mounted.container.textContent).toContain('Relink');

    // PRJ-5: Relink flow updates figmaFileKey to current open file.
    const relinkBtn = Array.from(mounted.container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Relink',
    );
    await act(async () => {
      relinkBtn?.click();
    });
    await act(async () => {
      dispatchMainMessage({
        type: 'file:info',
        fileKey: 'open-file-key',
        fileName: 'Current File',
      });
    });
    expect(mounted.container.textContent).toContain('Relink project');
    const confirmRelinkBtn = Array.from(mounted.container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Confirm relink',
    );
    await act(async () => {
      const first = projects[0];
      if (first) {
        projects[0] = { ...first, figmaFileKey: 'open-file-key', figmaFileName: 'Current File' };
      }
      confirmRelinkBtn?.click();
    });
    await act(async () => {
      dispatchMainMessage({
        type: 'file:info',
        fileKey: 'open-file-key',
        fileName: 'Current File',
      });
    });
    expect(mounted.container.textContent).not.toContain('Different file');

    // UI-1: no printed width buttons; manual drag resize handle adjusts width within 320..560px.
    expect(mounted.container.textContent).not.toContain('Width:');
    expect(mounted.container.textContent).not.toContain('320px');
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 400 });
    const resizeHandle = mounted.container.querySelector(
      '[aria-label="Resize plugin width"]',
    ) as HTMLDivElement | null;
    expect(resizeHandle).not.toBeNull();
    await act(async () => {
      resizeHandle?.dispatchEvent(
        new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 400 }),
      );
      resizeHandle?.dispatchEvent(
        new MouseEvent('pointermove', { bubbles: true, button: 0, clientX: 460 }),
      );
      resizeHandle?.dispatchEvent(
        new MouseEvent('pointermove', { bubbles: true, button: 0, clientX: 100 }),
      );
      resizeHandle?.dispatchEvent(
        new MouseEvent('pointermove', { bubbles: true, button: 0, clientX: 900 }),
      );
      resizeHandle?.dispatchEvent(
        new MouseEvent('pointerup', { bubbles: true, button: 0, clientX: 900 }),
      );
    });
    expect(window.parent.postMessage).toHaveBeenCalledWith(
      { pluginMessage: { type: 'ui:resize', width: 460 } },
      '*',
    );
    expect(window.parent.postMessage).toHaveBeenCalledWith(
      { pluginMessage: { type: 'ui:resize', width: 320 } },
      '*',
    );
    expect(window.parent.postMessage).toHaveBeenCalledWith(
      { pluginMessage: { type: 'ui:resize', width: 560 } },
      '*',
    );

    // Header has no "New project" button; Sign out is a styled button; List/Grid toggle switches layout.
    const headerButtons = Array.from(mounted.container.querySelectorAll('header button'));
    expect(headerButtons.some((b) => b.textContent === 'New project')).toBe(false);
    const headerSignOut = headerButtons.find((b) => b.textContent === 'Sign out');
    expect(headerSignOut?.className).toContain('plugin-btn-secondary');
    expect(mounted.container.querySelector('.plugin-projects-list')).not.toBeNull();
    const gridViewBtn = mounted.container.querySelector(
      '[aria-label="Grid view"]',
    ) as HTMLButtonElement | null;
    await act(async () => {
      gridViewBtn?.click();
    });
    expect(mounted.container.querySelector('.plugin-projects-grid')).not.toBeNull();

    // PRJ-1, PRJ-4, BIL-1: Create form validates empty name and shows plain PLAN_LIMIT without upgrade link.
    const newBtn = Array.from(mounted.container.querySelectorAll('button')).find(
      (b) => b.textContent === '+ New Project',
    );
    await act(async () => {
      newBtn?.click();
    });

    const saveBtn = () =>
      Array.from(mounted.container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Save project'),
      );
    await act(async () => {
      saveBtn()?.click();
    });
    expect(mounted.container.textContent).toContain('Project name is required');

    const nameInput = mounted.container.querySelector('#project-name') as HTMLInputElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(nameInput, 'Third Project');
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      saveBtn()?.click();
    });
    expect(mounted.container.textContent).toContain('Free plan project limit reached');
    expect(mounted.container.textContent?.toLowerCase()).not.toContain('upgrade');

    // Cancel back to list and test N-40 typed delete confirmation.
    const cancelBtn = Array.from(mounted.container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Cancel',
    );
    await act(async () => {
      cancelBtn?.click();
    });

    const deleteTrigger = Array.from(mounted.container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Delete',
    );
    await act(async () => {
      deleteTrigger?.click();
    });

    const confirmBtn = () =>
      Array.from(mounted.container.querySelectorAll('[role="dialog"] button')).find(
        (b) => b.textContent === 'Delete',
      ) as HTMLButtonElement | undefined;
    expect(confirmBtn()?.disabled).toBe(true);

    const confirmInput = mounted.container.querySelector(
      '[aria-label="Confirm project name"]',
    ) as HTMLInputElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(confirmInput, 'Checkout');
      confirmInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(confirmBtn()?.disabled).toBe(false);

    await act(async () => {
      confirmBtn()?.click();
    });
    expect(mounted.container.textContent).toContain('+ New Project');

    // N-15, AUTH-3: Sign out clears token storage.
    const signOutBtn = Array.from(mounted.container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Sign out',
    );
    await act(async () => {
      signOutBtn?.click();
    });
    expect(window.parent.postMessage).toHaveBeenCalledWith(
      { pluginMessage: { type: 'storage:set', key: 'token:user-1', value: null } },
      '*',
    );
  });
});
