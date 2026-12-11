// first-decision-screen.tsx – focused onboarding screen shown when the open Figma file has no recorded decisions yet.

import { useRouter } from '../App.js';
import { NodeTypeIcon } from '../components/node-type-icon.js';
import { DocumentEmptyIcon, FileDocumentIcon } from '../components/ui-icons.js';
import { useAuth } from '../hooks/use-auth.js';
import { useFigmaFile } from '../hooks/use-figma-file.js';

export function FirstDecisionScreen() {
  const { signOut } = useAuth();
  const { fileName, selectedNodes } = useFigmaFile();
  const { navigate } = useRouter();

  const displayFileName = fileName.trim() || 'Untitled Figma file';
  const primaryNode = selectedNodes[0] ?? null;
  const extraCount = selectedNodes.length > 1 ? selectedNodes.length - 1 : 0;
  const initialTarget = primaryNode !== null ? 'frame' : 'file';

  return (
    <main className="plugin-shell">
      <header className="plugin-header">
        <div className="plugin-file-identity" title={displayFileName}>
          <span className="plugin-file-icon">
            <FileDocumentIcon />
          </span>
          <h1 className="plugin-title" aria-label="Current Figma file">
            {displayFileName}
          </h1>
        </div>
        <div className="plugin-header-actions">
          <button
            type="button"
            className="plugin-btn-secondary plugin-btn-sm"
            onClick={() => void signOut()}
          >
            Sign out
          </button>
        </div>
      </header>

      <section className="plugin-centered" aria-label="First decision onboarding">
        <div className="plugin-onboarding-box">
          <span className="plugin-brand-mark">
            <DocumentEmptyIcon />
          </span>
          <h2 className="plugin-title">Document your first decision</h2>
          <p className="plugin-subtitle">
            Record why a design choice was made and link it to frames in this file or the overall
            document.
          </p>

          {primaryNode !== null && (
            <span className="plugin-frame-pill" title={primaryNode.nodeName}>
              <NodeTypeIcon nodeType={primaryNode.nodeType} />
              <span>{primaryNode.nodeName || primaryNode.nodeId}</span>
              {extraCount > 0 && <span>+{extraCount}</span>}
            </span>
          )}

          <button
            type="button"
            className="plugin-btn-primary plugin-full-width"
            onClick={() =>
              navigate({
                name: 'decision-create',
                initialTarget,
                isFirstDecision: true,
              })
            }
          >
            Record first decision
          </button>
        </div>
      </section>
    </main>
  );
}
