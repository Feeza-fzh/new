// decision-filter-bar.tsx – live frame scope selector, search, status chips, date range, and sort (LOG-1..LOG-4, FIG-6).

import type { FormEvent } from 'react';
import type { DecisionScope, DecisionStatus } from '@ddl/shared';
import type { SelectionNodeItem } from '../api/decision-types.js';
import { NodeTypeIcon } from './node-type-icon.js';
import { SearchIcon, SortIcon } from './ui-icons.js';

const ALL_STATUSES: Array<{ value: DecisionStatus; label: string }> = [
  { value: 'PROPOSED', label: 'Proposed' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'REVISITED', label: 'Revisited' },
  { value: 'SUPERSEDED', label: 'Superseded' },
];

const SCOPE_OPTIONS: Array<{ value: DecisionScope; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'frame', label: 'Selected frame' },
  { value: 'file', label: 'Whole file' },
];

type Props = {
  selectedNodes: SelectionNodeItem[];
  scope: DecisionScope;
  onScopeChange: (scope: DecisionScope) => void;
  searchInput: string;
  onSearchInputChange: (val: string) => void;
  onSearchSubmit: (e: FormEvent) => void;
  statuses: DecisionStatus[];
  onToggleStatus: (status: DecisionStatus) => void;
  fromDate: string;
  onFromDateChange: (val: string) => void;
  toDate: string;
  onToDateChange: (val: string) => void;
  order: 'asc' | 'desc';
  onToggleOrder: () => void;
  totalCount: number | null;
  hasFilters: boolean;
  onClearFilters: () => void;
};

export function DecisionFilterBar(props: Props) {
  const primaryNode = props.selectedNodes[0] ?? null;
  const extraCount = props.selectedNodes.length > 1 ? props.selectedNodes.length - 1 : 0;

  return (
    <section className="plugin-toolbar" aria-label="Scope, search, and filters">
      <div className="plugin-context-bar">
        <div className="plugin-selection-readout" aria-live="polite">
          {primaryNode ? (
            <>
              <NodeTypeIcon nodeType={primaryNode.nodeType} />
              <span className="plugin-selection-name" title={primaryNode.nodeName}>
                {primaryNode.nodeName || primaryNode.nodeId}
              </span>
              {extraCount > 0 && <span className="plugin-caption">+{extraCount}</span>}
            </>
          ) : (
            <span className="plugin-caption">No frame selected</span>
          )}
        </div>
        <div className="plugin-scope-tabs" role="group" aria-label="Decision scope">
          {SCOPE_OPTIONS.map((opt) => {
            const active = props.scope === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                className={active ? 'plugin-scope-tab plugin-scope-tab-active' : 'plugin-scope-tab'}
                onClick={() => props.onScopeChange(opt.value)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <form className="plugin-row" onSubmit={props.onSearchSubmit}>
        <div className="plugin-search-wrap">
          <span className="plugin-search-icon">
            <SearchIcon />
          </span>
          <input
            type="search"
            aria-label="Search decisions"
            className="plugin-input plugin-search-input"
            placeholder="Search decisions..."
            value={props.searchInput}
            onChange={(e) => props.onSearchInputChange(e.target.value)}
          />
        </div>
        <button type="submit" className="plugin-btn-secondary">
          Search
        </button>
      </form>

      <div className="plugin-row" role="group" aria-label="Filter by status">
        {ALL_STATUSES.map((s) => {
          const active = props.statuses.includes(s.value);
          return (
            <button
              key={s.value}
              type="button"
              aria-pressed={active}
              className={active ? 'plugin-chip plugin-chip-active' : 'plugin-chip'}
              onClick={() => props.onToggleStatus(s.value)}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      <div className="plugin-date-grid">
        <input
          type="date"
          aria-label="From date"
          className="plugin-input"
          value={props.fromDate}
          onChange={(e) => props.onFromDateChange(e.target.value)}
        />
        <input
          type="date"
          aria-label="To date"
          className="plugin-input"
          value={props.toDate}
          onChange={(e) => props.onToDateChange(e.target.value)}
        />
      </div>

      <div className="plugin-row-between">
        <span className="plugin-caption">
          {props.totalCount !== null
            ? `${props.totalCount} ${props.totalCount === 1 ? 'decision' : 'decisions'}`
            : ''}
        </span>
        <div className="plugin-header-actions">
          {props.hasFilters && (
            <button
              type="button"
              className="plugin-btn-ghost plugin-btn-sm"
              onClick={props.onClearFilters}
            >
              Clear filters
            </button>
          )}
          <button
            type="button"
            className="plugin-btn-ghost plugin-btn-sm"
            onClick={props.onToggleOrder}
          >
            <SortIcon />
            {props.order === 'desc' ? 'Newest first' : 'Oldest first'}
          </button>
        </div>
      </div>
    </section>
  );
}
