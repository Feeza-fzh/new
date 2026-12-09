// decision-filter-bar.tsx – compact search, status chips, date range, and sort controls (LOG-1..LOG-4, PRJ-2).

import type { FormEvent } from 'react';
import type { DecisionStatus } from '@ddl/shared';
import { SearchIcon, SortIcon } from './ui-icons.js';

const ALL_STATUSES: Array<{ value: DecisionStatus; label: string }> = [
  { value: 'PROPOSED', label: 'Proposed' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'REVISITED', label: 'Revisited' },
  { value: 'SUPERSEDED', label: 'Superseded' },
];

type Props = {
  isDifferentFile: boolean;
  onRelinkProject: () => void;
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
  return (
    <section className="plugin-toolbar" aria-label="Search and filters">
      {props.isDifferentFile && (
        <div className="plugin-row-between">
          <span className="plugin-badge-warn">Different file</span>
          <button
            type="button"
            className="plugin-btn-ghost plugin-btn-sm"
            onClick={props.onRelinkProject}
          >
            Relink project
          </button>
        </div>
      )}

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
