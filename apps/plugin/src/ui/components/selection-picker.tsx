// selection-picker.tsx – display live Figma canvas selection and attach nodes (FIG-1, FIG-2).

import type { SelectionNodeItem } from '../api/decision-types.js';
import { useFigmaFile } from '../hooks/use-figma-file.js';

type Props = {
  disabled?: boolean;
  actionLabel: string;
  onAttachSelection: (nodes: SelectionNodeItem[]) => void;
};

export function SelectionPicker({ disabled = false, actionLabel, onAttachSelection }: Props) {
  const { selectedNodes } = useFigmaFile();

  const selectionText =
    selectedNodes.length === 0
      ? 'Select one or more frames or nodes on the canvas to link.'
      : selectedNodes.map((n) => n.nodeName || n.nodeId).join(', ');

  return (
    <div className="plugin-surface-subtle">
      <div className="plugin-row-between">
        <span className="plugin-label">Figma selection ({selectedNodes.length})</span>
      </div>

      <p className="plugin-caption">{selectionText}</p>

      <div>
        <button
          type="button"
          className="plugin-btn-secondary plugin-btn-sm"
          disabled={disabled || selectedNodes.length === 0}
          onClick={() => onAttachSelection(selectedNodes)}
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
}
