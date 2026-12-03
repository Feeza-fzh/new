// view-toggle.tsx – list/grid view segmented toggle for project list (PRJ-2, UI-1).

export type ProjectViewMode = 'list' | 'grid';

type Props = {
  readonly value: ProjectViewMode;
  readonly onChange: (mode: ProjectViewMode) => void;
};

export function ViewToggle({ value, onChange }: Props) {
  return (
    <div className="plugin-view-toggle" role="group" aria-label="Projects view">
      <button
        type="button"
        className={`plugin-view-toggle-btn${value === 'list' ? ' plugin-view-toggle-btn-active' : ''}`}
        aria-label="List view"
        aria-pressed={value === 'list'}
        title="List view"
        onClick={() => onChange('list')}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <path
            d="M2 3.5H12M2 7H12M2 10.5H12"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <button
        type="button"
        className={`plugin-view-toggle-btn${value === 'grid' ? ' plugin-view-toggle-btn-active' : ''}`}
        aria-label="Grid view"
        aria-pressed={value === 'grid'}
        title="Grid view"
        onClick={() => onChange('grid')}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="4" height="4" rx="1" stroke="currentColor" strokeWidth="1.4" />
          <rect x="8" y="2" width="4" height="4" rx="1" stroke="currentColor" strokeWidth="1.4" />
          <rect x="2" y="8" width="4" height="4" rx="1" stroke="currentColor" strokeWidth="1.4" />
          <rect x="8" y="8" width="4" height="4" rx="1" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </button>
    </div>
  );
}
