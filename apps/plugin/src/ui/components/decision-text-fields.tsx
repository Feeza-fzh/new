// decision-text-fields.tsx – plain text decision fields capped at 5,000 chars each (DEC-2, N-30).

export type TextFieldKey =
  | 'context'
  | 'decisionMade'
  | 'rationale'
  | 'alternatives'
  | 'rejectionReason'
  | 'evidence'
  | 'constraints';

export const TEXT_FIELDS: Array<{ key: TextFieldKey; label: string; placeholder: string }> = [
  { key: 'context', label: 'Context', placeholder: 'Background and problem being solved...' },
  { key: 'decisionMade', label: 'Decision made', placeholder: 'What was decided...' },
  { key: 'rationale', label: 'Rationale', placeholder: 'Why this option was chosen...' },
  {
    key: 'alternatives',
    label: 'Alternatives considered',
    placeholder: 'Other approaches evaluated...',
  },
  {
    key: 'rejectionReason',
    label: 'Reason for rejection',
    placeholder: 'Why alternatives were ruled out...',
  },
  {
    key: 'evidence',
    label: 'Supporting evidence',
    placeholder: 'Research findings, metrics, or user feedback...',
  },
  {
    key: 'constraints',
    label: 'Constraints and trade-offs',
    placeholder: 'Known limitations or follow-ups...',
  },
];

export const INITIAL_TEXT_VALUES: Record<TextFieldKey, string> = {
  context: '',
  decisionMade: '',
  rationale: '',
  alternatives: '',
  rejectionReason: '',
  evidence: '',
  constraints: '',
};

type Props = {
  values: Record<TextFieldKey, string>;
  onChange: (key: TextFieldKey, value: string) => void;
};

export function DecisionTextFields({ values, onChange }: Props) {
  return (
    <div className="plugin-form-section">
      <hr className="plugin-divider" />
      <span className="plugin-section-heading">Reasoning &amp; details</span>
      {TEXT_FIELDS.map((f) => (
        <div key={f.key} className="plugin-field">
          <label htmlFor={`field-${f.key}`} className="plugin-label">
            {f.label}
          </label>
          <textarea
            id={`field-${f.key}`}
            rows={2}
            maxLength={5000}
            className="plugin-textarea"
            placeholder={f.placeholder}
            value={values[f.key]}
            onChange={(e) => onChange(f.key, e.target.value)}
          />
        </div>
      ))}
    </div>
  );
}
