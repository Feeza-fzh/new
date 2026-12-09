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

  let selectionText = 'Select one or more nodes on the canvas to link.';
  if (isDifferentFile) {
    selectionText =
      'Different file open. Relink this project or create a new project before adding Figma links.';
  } else if (selected.length > 0) {
    selectionText = selected.map((n) => n.nodeName || n.nodeId).join(', ');
  }

  return (
    <div className="plugin-surface-subtle">
      <div className="plugin-row-between">
        <span className="plugin-label">Figma selection ({selected.length})</span>
        {isDifferentFile && <span className="plugin-badge-warn">Different file</span>}
      </div>

      <p className="plugin-caption">{selectionText}</p>

      <div>
        <button
          type="button"
          className="plugin-btn-secondary plugin-btn-sm"
          disabled={disabled || isDifferentFile || selected.length === 0}
          onClick={() => onAttachSelection(selected)}
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
}
