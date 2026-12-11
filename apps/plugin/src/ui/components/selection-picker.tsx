// selection-picker.tsx – select frames from the open Figma file or attach live canvas frame selection (FIG-1, FIG-2).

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
  const { selectedNodes, availableFrames } = useFigmaFile();

  const selectableFrames = availableFrames.filter((f) => !excludeNodeIds.includes(f.nodeId));
  const selectionText =
    selectedNodes.length === 0
      ? 'Select a frame on the canvas or choose one from this file.'
      : selectedNodes.map((n) => n.nodeName || n.nodeId).join(', ');

  return (
    <div className="plugin-surface-subtle">
      {availableFrames.length > 0 && (
        <div className="plugin-field">
          <label htmlFor="frame-picker-select" className="plugin-caption">
            Frames in this file ({availableFrames.length})
          </label>
          <select
            id="frame-picker-select"
            aria-label="Choose a frame from this Figma file"
            className="plugin-select"
            disabled={disabled || selectableFrames.length === 0}
            value=""
            onChange={(e) => {
              const chosen = selectableFrames.find((f) => f.nodeId === e.target.value);
              if (chosen) {
                onAttachSelection([chosen]);
              }
            }}
          >
            <option value="">
              {selectableFrames.length === 0
                ? 'All file frames already linked'
                : 'Choose a frame from this file...'}
            </option>
            {selectableFrames.map((frame) => (
              <option key={frame.nodeId} value={frame.nodeId}>
                {frame.nodeName || frame.nodeId} ({frame.pageName})
              </option>
            ))}
          </select>
        </div>
      )}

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
