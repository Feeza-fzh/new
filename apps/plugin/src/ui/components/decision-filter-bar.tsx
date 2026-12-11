// decision-filter-bar.tsx – live frame scope selector, search, status filter menu, and sort (LOG-1..LOG-3, FIG-6).

import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { DecisionScope, DecisionStatus } from '@ddl/shared';
import type { SelectionNodeItem } from '../api/decision-types.js';
import { NodeTypeIcon } from './node-type-icon.js';
import { CheckIcon, FilterIcon, SearchIcon, SortIcon } from './ui-icons.js';

const ALL_STATUSES: Array<{ value: DecisionStatus; label: string; dotClass: string }> = [
  { value: 'PROPOSED', label: 'Proposed', dotClass: 'plugin-badge-proposed' },
  { value: 'ACCEPTED', label: 'Accepted', dotClass: 'plugin-badge-accepted' },
  { value: 'REVISITED', label: 'Revisited', dotClass: 'plugin-badge-revisited' },
  { value: 'SUPERSEDED', label: 'Superseded', dotClass: 'plugin-badge-superseded' },
];

const SCOPE_OPTIONS: Array<{ value: DecisionScope; label: string }> = [
  { value: 'all', label: 'All frames' },
  { value: 'frame', label: 'Selected frame' },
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
  order: 'asc' | 'desc';
  onToggleOrder: () => void;
  totalCount: number | null;
  hasFilters: boolean;
  onClearFilters: () => void;
};

export function DecisionFilterBar(props: Props) {
  const [filterOpen, setFilterOpen] = useState(false);
  const filterAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!filterOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (filterAnchorRef.current && !filterAnchorRef.current.contains(event.target as Node)) {
        setFilterOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [filterOpen]);

  const primaryNode = props.selectedNodes[0] ?? null;
  const extraCount = props.selectedNodes.length > 1 ? props.selectedNodes.length - 1 : 0;
  const activeStatusCount = props.statuses.length;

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
              onClick={() => {
                props.onClearFilters();
                setFilterOpen(false);
              }}
            >
              Clear filters
            </button>
          )}
          <div className="plugin-filter-anchor" ref={filterAnchorRef}>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={filterOpen}
              className={
                activeStatusCount > 0
                  ? 'plugin-btn-ghost plugin-btn-sm plugin-filter-trigger-active'
                  : 'plugin-btn-ghost plugin-btn-sm'
              }
              onClick={() => setFilterOpen((prev) => !prev)}
            >
              <FilterIcon />
              <span>Filter</span>
              {activeStatusCount > 0 && (
                <span className="plugin-filter-count" aria-label={`${activeStatusCount} active`}>
                  {activeStatusCount}
                </span>
              )}
            </button>

            {filterOpen && (
              <div className="plugin-filter-menu" role="menu" aria-label="Filter by status">
                <div className="plugin-filter-menu-header">
                  <span className="plugin-section-heading">Status</span>
                  {activeStatusCount > 0 && (
                    <button
                      type="button"
                      className="plugin-btn-link"
                      onClick={() => {
                        for (const s of props.statuses) {
                          props.onToggleStatus(s);
                        }
                      }}
                    >
                      Reset
                    </button>
                  )}
                </div>
                {ALL_STATUSES.map((s) => {
                  const active = props.statuses.includes(s.value);
                  return (
                    <button
                      key={s.value}
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={active}
                      className={
                        active
                          ? 'plugin-filter-option plugin-filter-option-active'
                          : 'plugin-filter-option'
                      }
                      onClick={() => props.onToggleStatus(s.value)}
                    >
                      <span className="plugin-filter-option-label">
                        <span className={`plugin-filter-dot ${s.dotClass}`} aria-hidden="true" />
                        <span>{s.label}</span>
                      </span>
                      <span className="plugin-filter-option-check">
                        {active && <CheckIcon />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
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
