// App.tsx – plugin UI root with file-first router, session restoration, offline recovery, and Figma file context.

import { createContext, useContext, useEffect, useState } from 'react';
import { ErrorBanner } from './components/error-banner.js';
import { Spinner } from './components/spinner.js';
import { WindowResizeHandle } from './components/window-resize-handle.js';
import { AuthContext, useAuthState } from './hooks/use-auth.js';
import { FigmaFileContext, useFigmaFileState } from './hooks/use-figma-file.js';
import { DecisionDetailScreen } from './screens/decision-detail-screen.js';
import { DecisionFormScreen } from './screens/decision-form-screen.js';
import { DecisionListScreen } from './screens/decision-list-screen.js';
import { SignInScreen } from './screens/sign-in-screen.js';
import { SupersedeScreen } from './screens/supersede-screen.js';

export type Route =
  | { name: 'decision-list' }
  | { name: 'decision-create'; initialTarget?: 'frame' | 'file' }
  | { name: 'decision-edit'; decisionId: string }
  | { name: 'decision-detail'; decisionId: string }
  | { name: 'decision-supersede'; decisionId: string };

type RouterState = {
  route: Route;
  navigate: (route: Route) => void;
};

const RouterContext = createContext<RouterState | null>(null);

export function useRouter(): RouterState {
  const ctx = useContext(RouterContext);
  if (ctx === null) {
    throw new Error('useRouter must be used inside App');
  }
  return ctx;
}

export function App() {
  const auth = useAuthState();
  const figmaFile = useFigmaFileState({
    token: auth.token,
    enabled: auth.isSignedIn,
  });
  const [route, setRoute] = useState<Route>({ name: 'decision-list' });

  useEffect(() => {
    if (auth.status === 'signed-out') {
      setRoute({ name: 'decision-list' });
    }
  }, [auth.status]);

  const renderContent = () => {
    if (auth.status === 'checking') {
      return (
        <main className="plugin-shell">
          <div className="plugin-centered">
            <Spinner label="Restoring session..." />
          </div>
        </main>
      );
    }

    if (auth.status === 'offline-restoring') {
      return (
        <main className="plugin-shell">
          <div className="plugin-centered">
            <div className="plugin-signin-box">
              <ErrorBanner
                message={
                  auth.sessionNotice ??
                  'You are offline. Connect to the internet to restore your session.'
                }
              />
              <div className="plugin-row">
                <button
                  type="button"
                  className="plugin-btn-primary"
                  onClick={() => void auth.retrySessionRestore()}
                >
                  Retry
                </button>
                <button
                  type="button"
                  className="plugin-btn-secondary"
                  onClick={() => void auth.signOut()}
                >
                  Sign out
                </button>
              </div>
            </div>
          </div>
        </main>
      );
    }

    if (!auth.isSignedIn) {
      return <SignInScreen />;
    }

    switch (route.name) {
      case 'decision-create':
        return <DecisionFormScreen mode="create" initialTarget={route.initialTarget} />;
      case 'decision-edit':
        return <DecisionFormScreen mode="edit" decisionId={route.decisionId} />;
      case 'decision-detail':
        return <DecisionDetailScreen decisionId={route.decisionId} />;
      case 'decision-supersede':
        return <SupersedeScreen decisionId={route.decisionId} />;
      case 'decision-list':
      default:
        return <DecisionListScreen />;
    }
  };

  return (
    <AuthContext.Provider value={auth}>
      <FigmaFileContext.Provider value={figmaFile}>
        <RouterContext.Provider value={{ route, navigate: setRoute }}>
          {renderContent()}
          <WindowResizeHandle />
        </RouterContext.Provider>
      </FigmaFileContext.Provider>
    </AuthContext.Provider>
  );
}
