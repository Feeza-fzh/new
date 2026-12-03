// evidence-links-editor.tsx – manage up to 10 http/https evidence links (DEC-4, N-30).

import { useState } from 'react';
import { EvidenceLink } from '@ddl/shared';

const MAX_EVIDENCE_LINKS = 10;

type Props = {
  items: EvidenceLink[];
  onChange: (next: EvidenceLink[]) => void;
  fieldError?: string;
};

export function EvidenceLinksEditor({ items, onChange, fieldError }: Props) {
  const [urlInput, setUrlInput] = useState('');
  const [labelInput, setLabelInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleAdd = () => {
    setLocalError(null);
    if (items.length >= MAX_EVIDENCE_LINKS) {
      setLocalError('Maximum 10 evidence links per decision.');
      return;
    }
    const candidate = {
      url: urlInput.trim(),
      label: labelInput.trim().length > 0 ? labelInput.trim() : undefined,
    };
    const parsed = EvidenceLink.safeParse(candidate);
    if (!parsed.success) {
      setLocalError('Enter a valid http:// or https:// URL.');
      return;
    }
    onChange([...items, parsed.data]);
    setUrlInput('');
    setLabelInput('');
  };

  return (
    <div className="plugin-field">
      <span className="plugin-label">
        Evidence links ({items.length}/{MAX_EVIDENCE_LINKS})
      </span>
      {items.map((link, index) => (
        <div key={`${link.url}-${index}`} className="plugin-row">
          <span className="plugin-caption" style={{ flex: 1 }}>
            {link.label ? `${link.label}: ` : ''}
            {link.url}
          </span>
          <button
            type="button"
            className="plugin-btn-link-danger"
            onClick={() => onChange(items.filter((_, i) => i !== index))}
          >
            Remove
          </button>
        </div>
      ))}

      {items.length < MAX_EVIDENCE_LINKS && (
        <div className="plugin-field">
          <input
            type="url"
            aria-label="Evidence URL"
            className="plugin-input"
            placeholder="https://..."
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
          />
          <div className="plugin-row">
            <input
              type="text"
              aria-label="Evidence label"
              className="plugin-input"
              style={{ flex: 1 }}
              maxLength={100}
              placeholder="Label (optional)"
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
            />
            <button type="button" className="plugin-btn-secondary" onClick={handleAdd}>
              Add link
            </button>
          </div>
        </div>
      )}

      {(localError ?? fieldError) && (
        <span className="plugin-field-error">{localError ?? fieldError}</span>
      )}
    </div>
  );
}
