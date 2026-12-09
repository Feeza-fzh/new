// use-decision-draft.ts – 7-day unsaved draft persistence keyed by userId and Figma fileKey (DEC-3, N-15, A-02).

import { useCallback, useEffect, useState } from 'react';
import type { DecisionStatus, EvidenceLink, FigmaLinkInput } from '@ddl/shared';
import { usePluginMessage } from './use-plugin-message.js';
import { sendToMain } from '../plugin-bridge.js';

export const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // DEC-3: 7 days

export type DecisionDraftData = {
  title: string;
  context: string;
  decisionMade: string;
  rationale: string;
  alternatives: string;
  rejectionReason: string;
  evidence: string;
  constraints: string;
  status: DecisionStatus;
  decidedAtDate: string;
  evidenceLinks: EvidenceLink[];
  links: FigmaLinkInput[];
};

type StoredDraft = DecisionDraftData & { savedAt: number };

export function draftKey(userId: string, fileKey: string): string {
  return `draft:${userId}:${fileKey}`;
}

export function useDecisionDraft(options: {
  enabled: boolean;
  userId: string | null;
  fileKey: string | null;
  onRestore: (draft: DecisionDraftData) => void;
}) {
  const { enabled, userId, fileKey, onRestore } = options;
  const [loaded, setLoaded] = useState(!enabled);
  const [restored, setRestored] = useState(false);

  const key = userId && fileKey ? draftKey(userId, fileKey) : null;

  useEffect(() => {
    if (!enabled || !key) {
      setLoaded(true);
      return;
    }
    setLoaded(false);
    sendToMain({ type: 'storage:get', key });
  }, [enabled, key]);

  usePluginMessage(
    'storage:value',
    useCallback(
      (msg) => {
        if (!enabled || !key || msg.key !== key) {
          return;
        }
        const raw = msg.value as Partial<StoredDraft> | null;
        if (raw && typeof raw === 'object' && typeof raw.savedAt === 'number') {
          if (Date.now() - raw.savedAt < DRAFT_TTL_MS && typeof raw.title === 'string') {
            onRestore({
              title: raw.title,
              context: raw.context ?? '',
              decisionMade: raw.decisionMade ?? '',
              rationale: raw.rationale ?? '',
              alternatives: raw.alternatives ?? '',
              rejectionReason: raw.rejectionReason ?? '',
              evidence: raw.evidence ?? '',
              constraints: raw.constraints ?? '',
              status: raw.status ?? 'PROPOSED',
              decidedAtDate: raw.decidedAtDate ?? new Date().toISOString().slice(0, 10),
              evidenceLinks: Array.isArray(raw.evidenceLinks) ? raw.evidenceLinks : [],
              links: Array.isArray(raw.links) ? raw.links : [],
            });
            setRestored(true);
          } else {
            sendToMain({ type: 'storage:set', key, value: null });
          }
        }
        setLoaded(true);
      },
      [enabled, key, onRestore],
    ),
  );

  const saveDraft = useCallback(
    (data: DecisionDraftData) => {
      if (!enabled || !loaded || !key) {
        return;
      }
      const payload: StoredDraft = { ...data, savedAt: Date.now() };
      sendToMain({ type: 'storage:set', key, value: payload });
    },
    [enabled, loaded, key],
  );

  const clearDraft = useCallback(() => {
    if (!key) {
      return;
    }
    setRestored(false);
    sendToMain({ type: 'storage:set', key, value: null });
  }, [key]);

  return { draftLoaded: loaded, draftRestored: restored, saveDraft, clearDraft };
}
