// selection-picker.tsx – display live Figma canvas frame selection and attach on detail view (FIG-1, FIG-2).

import type { SelectionNodeItem } from '../api/decision-types.js';
import { useFigmaFile } from '../hooks/use-figma-file.js';

type Props = {
  disabled?: boolean;
  actionLabel: string;
  excludeNodeIds?: string[];
  onAttachSelection: (nodes: SelectionNodeItem[]) => void;
};

export function SelectionPicker({
  disabled = false,
  actionLabel,
  excludeNodeIds = [],
  onAttachSelection,
}: Props) {
  const { selectedNodes } = useFigmaFile();

  const attachableNodes = selectedNodes.filter((n) => !excludeNodeIds.includes(n.nodeId));
  const selectionText =
    selectedNodes.length === 0
      ? 'Select a frame on the Figma canvas to link it.'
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
          disabled={disabled || attachableNodes.length === 0}
          onClick={() => onAttachSelection(attachableNodes)}
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
}
