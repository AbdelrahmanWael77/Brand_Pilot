import { useEffect, useRef } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router';
import { useApp } from './state/store.ts';
import { applyDocumentLang, pick } from './i18n/lang.ts';
import { oauthReturn } from './shell/oauthReturn.ts';
import { AuthScreen } from './screens/Auth/AuthScreen.tsx';
import { Shell } from './shell/Shell.tsx';
import { NotMovedYet } from './shell/NotMovedYet.tsx';
import { Offline } from './shell/Offline.tsx';
import { isView } from './shell/nav.ts';
import { KnowScreen } from './screens/Know/KnowScreen.tsx';
import { SourcesScreen } from './screens/Sources/SourcesScreen.tsx';
import { DataScreen } from './screens/Data/DataScreen.tsx';
import { HomeScreen } from './screens/Home/HomeScreen.tsx';
import { Toasts } from './ui/Toasts.tsx';
import { AskBox } from './ui/ask.tsx';

function ViewRoute() {
  const { view } = useParams();
  if (!isView(view) || view === 'dash') return <Navigate to="/" replace />;
  if (view === 'know') return <KnowScreen />;
  if (view === 'onboard') return <SourcesScreen />;
  if (view === 'integ') return <DataScreen />;
  return <NotMovedYet view={view} />;
}

/** Routes by start-up state: a loading message while starting, the network error when offline, sign-in when signed out. */
export default function App() {
  const boot = useApp((s) => s.boot);
  const lang = useApp((s) => s.lang);
  useEffect(() => applyDocumentLang(lang), [lang]);
  /* once signed in: a provider's answer in the address (back from Meta, Google or Canva) */
  const returned = useRef(false);
  useEffect(() => {
    if (boot !== 'ready' || returned.current) return;
    returned.current = true;
    oauthReturn((en, ar) => pick(useApp.getState().lang, en, ar));
  }, [boot]);

  return (
    <div data-testid="app-root">
      {boot === 'offline' ? (
        <Offline />
      ) : boot === 'signedOut' ? (
        <Routes>
          <Route path="/login" element={<AuthScreen mode="login" />} />
          <Route path="/register" element={<AuthScreen mode="register" />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      ) : boot === 'ready' ? (
        <Routes>
          <Route path="/login" element={<Navigate to="/" replace />} />
          <Route path="/register" element={<Navigate to="/" replace />} />
          <Route element={<Shell />}>
            <Route index element={<HomeScreen />} />
            <Route path=":view" element={<ViewRoute />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      ) : (
        <main className="auth auth-solo">
          <div className="card">
            <p className="muted" role="status">{lang === 'ar' ? 'جارٍ التحميل…' : 'Loading…'}</p>
          </div>
        </main>
      )}
      <Toasts />
      <AskBox />
    </div>
  );
}
