// use-figma-file.ts – automatically detect the open Figma file, track live read-only document name,
// subscribe to canvas selection, and lazily resolve the file's backend workspace container.

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { formatApiError } from '../api/client.js';
import type { SelectionNodeItem } from '../api/decision-types.js';
import { ensureFileWorkspace, findFileWorkspace } from '../api/projects.js';
import { sendToMain } from '../plugin-bridge.js';
import { usePluginMessage } from './use-plugin-message.js';

export type FigmaFileState = {
  fileKey: string | null;
  fileName: string;
  fileReady: boolean;
  selectedNodes: SelectionNodeItem[];
  workspaceId: string | null;
  fileDecisionCount: number | null;
  workspaceReady: boolean;
  workspaceError: string | null;
  refreshWorkspace: () => Promise<void>;
  markFileHasDecisions: () => void;
  ensureWorkspace: () => Promise<{ ok: true; workspaceId: string } | { ok: false; error: string }>;
};

const FigmaFileContext = createContext<FigmaFileState | null>(null);

export { FigmaFileContext };

export function useFigmaFile(): FigmaFileState {
  const ctx = useContext(FigmaFileContext);
  if (ctx === null) {
    throw new Error('useFigmaFile must be used inside FigmaFileContext');
  }
  return ctx;
}

export function useFigmaFileState(options: {
  token: string | null;
  enabled: boolean;
}): FigmaFileState {
  const { token, enabled } = options;
  const [fileKey, setFileKey] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [fileReady, setFileReady] = useState(false);
  const [selectedNodes, setSelectedNodes] = useState<SelectionNodeItem[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [fileDecisionCount, setFileDecisionCount] = useState<number | null>(null);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const fileNameRef = useRef(fileName);
  fileNameRef.current = fileName;

  useEffect(() => {
    sendToMain({ type: 'file:info' });
    sendToMain({ type: 'selection:subscribe' });

    const refreshFileInfo = () => {
      sendToMain({ type: 'file:info' });
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshFileInfo();
      }
    };

    window.addEventListener('focus', refreshFileInfo);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', refreshFileInfo);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  usePluginMessage(
    'file:info',
    useCallback((msg) => {
      setFileKey(msg.fileKey);
      setFileName(msg.fileName);
      setFileReady(true);
    }, []),
  );

  usePluginMessage(
    'selection:changed',
    useCallback((msg) => {
      setSelectedNodes(msg.nodes);
    }, []),
  );

  const refreshWorkspace = useCallback(async () => {
    if (!enabled || token === null) {
      setWorkspaceId(null);
      setFileDecisionCount(null);
      setWorkspaceReady(false);
      setWorkspaceError(null);
      return;
    }
    if (!fileReady) {
      return;
    }
    if (!fileKey) {
      setWorkspaceId(null);
      setFileDecisionCount(0);
      setWorkspaceReady(true);
      setWorkspaceError(null);
      return;
    }

    setWorkspaceReady(false);
    setWorkspaceError(null);
    const res = await findFileWorkspace(fileKey, token);
    if (!res.ok) {
      setWorkspaceError(formatApiError(res));
      setWorkspaceReady(true);
      return;
    }
    const workspace = res.data.items[0] ?? null;
    setWorkspaceId(workspace?.id ?? null);
    setFileDecisionCount(workspace ? workspace.decisionCount : 0);
    setWorkspaceReady(true);
  }, [enabled, token, fileReady, fileKey]);

  useEffect(() => {
    void refreshWorkspace();
  }, [refreshWorkspace]);

  // Automatically reload workspace when internet connectivity returns after an offline error.
  useEffect(() => {
    if (!enabled || workspaceError === null) {
      return;
    }
    const handleOnline = () => {
      void refreshWorkspace();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [enabled, workspaceError, refreshWorkspace]);

  const ensureWorkspace = useCallback(async (): Promise<
    { ok: true; workspaceId: string } | { ok: false; error: string }
  > => {
    if (workspaceId !== null) {
      return { ok: true, workspaceId };
    }
    if (token === null) {
      return { ok: false, error: 'You are not signed in.' };
    }
    if (!fileKey) {
      return { ok: false, error: 'Unable to detect the open Figma file.' };
    }

    const res = await ensureFileWorkspace({ fileKey, fileName: fileNameRef.current }, token);
    if (!res.ok) {
      return { ok: false, error: formatApiError(res) };
    }
    setWorkspaceId(res.data.id);
    setWorkspaceReady(true);
    setWorkspaceError(null);
    return { ok: true, workspaceId: res.data.id };
  }, [workspaceId, token, fileKey]);

  const markFileHasDecisions = useCallback(() => {
    setFileDecisionCount((prev) => (prev !== null && prev > 0 ? prev : 1));
  }, []);

  return {
    fileKey,
    fileName,
    fileReady,
    selectedNodes,
    workspaceId,
    fileDecisionCount,
    workspaceReady,
    workspaceError,
    refreshWorkspace,
    markFileHasDecisions,
    ensureWorkspace,
  };
}
