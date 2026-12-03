// status-badge.tsx – status pill styled strictly with design tokens (LOG-5, STA-1).

import type { DecisionStatus } from '@ddl/shared';

const STATUS_LABELS: Record<DecisionStatus, string> = {
  PROPOSED: 'Proposed',
  ACCEPTED: 'Accepted',
  REVISITED: 'Revisited',
  SUPERSEDED: 'Superseded',
};

const STATUS_CLASS: Record<DecisionStatus, string> = {
  PROPOSED: 'plugin-badge plugin-badge-proposed',
  ACCEPTED: 'plugin-badge plugin-badge-accepted',
  REVISITED: 'plugin-badge plugin-badge-revisited',
  SUPERSEDED: 'plugin-badge plugin-badge-superseded',
};

export function StatusBadge({ status }: { status: DecisionStatus }) {
  return <span className={STATUS_CLASS[status]}>{STATUS_LABELS[status]}</span>;
}
