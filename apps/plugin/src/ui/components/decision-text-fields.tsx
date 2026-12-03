// decision-text-fields.tsx – plain text decision fields capped at 5,000 chars each (DEC-2, N-30).

export type TextFieldKey =
  | 'context'
  | 'decisionMade'
  | 'rationale'
  | 'alternatives'
  | 'rejectionReason'
  | 'evidence'
  | 'constraints';

export const TEXT_FIELDS: Array<{ key: TextFieldKey; label: string }> = [
  { key: 'context', label: 'Context' },
  { key: 'decisionMade', label: 'Decision made' },
  { key: 'rationale', label: 'Rationale' },
  { key: 'alternatives', label: 'Alternatives considered' },
  { key: 'rejectionReason', label: 'Reason for rejection' },
  { key: 'evidence', label: 'Supporting evidence' },
  { key: 'constraints', label: 'Constraints and trade-offs' },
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
    <>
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
            value={values[f.key]}
            onChange={(e) => onChange(f.key, e.target.value)}
          />
        </div>
      ))}
    </>
  );
}
