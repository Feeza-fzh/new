// App.tsx – plugin UI root with router and auth context (AUTH-2, AUTH-3, UI-1).

import { createContext, useContext, useEffect, useState } from 'react';
import { Spinner } from './components/spinner.js';
import { WindowResizeHandle } from './components/window-resize-handle.js';
import { AuthContext, useAuthState } from './hooks/use-auth.js';
import { DecisionDetailScreen } from './screens/decision-detail-screen.js';
import { DecisionFormScreen } from './screens/decision-form-screen.js';
import { DecisionListScreen } from './screens/decision-list-screen.js';
import { ProjectFormScreen } from './screens/project-form-screen.js';
import { ProjectListScreen } from './screens/project-list-screen.js';
import { SignInScreen } from './screens/sign-in-screen.js';
import { SupersedeScreen } from './screens/supersede-screen.js';

type Route =
  | { name: 'project-list' }
  | { name: 'project-create' }
  | { name: 'project-edit'; projectId: string }
  | { name: 'project-relink'; projectId: string }
  | { name: 'decision-list'; projectId: string }
  | { name: 'decision-create'; projectId: string }
  | { name: 'decision-edit'; projectId: string; decisionId: string }
  | { name: 'decision-detail'; projectId: string; decisionId: string }
  | { name: 'decision-supersede'; projectId: string; decisionId: string };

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
  const [route, setRoute] = useState<Route>({ name: 'project-list' });

  useEffect(() => {
    if (!auth.isSignedIn) {
      setRoute({ name: 'project-list' });
    }
  }, [auth.isSignedIn]);

  const renderContent = () => {
    if (!auth.ready) {
      return (
        <main className="plugin-shell">
          <div className="plugin-centered">
            <Spinner />
          </div>
        </main>
      );
    }

    if (!auth.isSignedIn) {
      return <SignInScreen />;
    }

    switch (route.name) {
      case 'project-create':
        return <ProjectFormScreen mode="create" />;
      case 'project-edit':
        return <ProjectFormScreen mode="edit" projectId={route.projectId} />;
      case 'project-relink':
        return <ProjectFormScreen mode="relink" projectId={route.projectId} />;
      case 'decision-list':
        return <DecisionListScreen projectId={route.projectId} />;
      case 'decision-create':
        return <DecisionFormScreen mode="create" projectId={route.projectId} />;
      case 'decision-edit':
        return (
          <DecisionFormScreen
            mode="edit"
            projectId={route.projectId}
            decisionId={route.decisionId}
          />
        );
      case 'decision-detail':
        return <DecisionDetailScreen projectId={route.projectId} decisionId={route.decisionId} />;
      case 'decision-supersede':
        return <SupersedeScreen projectId={route.projectId} decisionId={route.decisionId} />;
      case 'project-list':
      default:
        return <ProjectListScreen />;
    }
  };

  return (
    <AuthContext.Provider value={auth}>
      <RouterContext.Provider value={{ route, navigate: setRoute }}>
        {renderContent()}
        <WindowResizeHandle />
      </RouterContext.Provider>
    </AuthContext.Provider>
  );
}
