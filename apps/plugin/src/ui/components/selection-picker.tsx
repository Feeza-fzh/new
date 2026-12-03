// selection-picker.tsx – display live Figma selection and attach nodes (FIG-1, FIG-2, PRJ-2).

import { useCallback, useEffect, useState } from 'react';
import type { SelectionNodeItem } from '../api/decision-types.js';
import { usePluginMessage } from '../hooks/use-plugin-message.js';
import { sendToMain } from '../plugin-bridge.js';

type Props = {
  isDifferentFile: boolean;
  disabled?: boolean;
  actionLabel: string;
  onAttachSelection: (nodes: SelectionNodeItem[]) => void;
};

export function SelectionPicker({
  isDifferentFile,
  disabled = false,
  actionLabel,
  onAttachSelection,
}: Props) {
  const [selected, setSelected] = useState<SelectionNodeItem[]>([]);

  useEffect(() => {
    sendToMain({ type: 'selection:subscribe' });
  }, []);

  usePluginMessage(
    'selection:changed',
    useCallback((msg) => {
      setSelected(msg.nodes);
    }, []),
  );

  return (
    <div className="plugin-card">
      <div className="plugin-row">
        <span className="plugin-label">Figma selection ({selected.length})</span>
        {isDifferentFile && <span className="plugin-badge-warn">Different file</span>}
      </div>

      {isDifferentFile ? (
        <p className="plugin-caption">
          Different file open. Relink this project or create a new project before adding Figma
          links.
        </p>
      ) : selected.length === 0 ? (
        <p className="plugin-caption">Select one or more nodes on the canvas to link.</p>
      ) : (
        <p className="plugin-caption">{selected.map((n) => n.nodeName || n.nodeId).join(', ')}</p>
      )}

      <div>
        <button
          type="button"
          className="plugin-btn-secondary"
          disabled={disabled || isDifferentFile || selected.length === 0}
          onClick={() => onAttachSelection(selected)}
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
}
