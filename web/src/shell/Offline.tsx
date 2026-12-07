import { useApp } from '../state/store.ts';
import { AUTH_ERR } from '../screens/Auth/authErrors.ts';

/** The server could not be reached while starting (same screen as the old page). */
export function Offline() {
  const lang = useApp((s) => s.lang);
  const bootstrap = useApp((s) => s.bootstrap);
  const ar = lang === 'ar';
  return (
    <main className="auth auth-solo">
      <div className="card stack">
        <div className="err" role="alert">{ar ? AUTH_ERR.network[1] : AUTH_ERR.network[0]}</div>
        <button className="btn pri" onClick={() => void bootstrap()}>{ar ? 'إعادة المحاولة' : 'Retry'}</button>
      </div>
    </main>
  );
}
