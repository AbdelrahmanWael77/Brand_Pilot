import { useApp } from '../state/store.ts';
import { AUTH_ERR } from '../screens/Auth/authErrors.ts';

/** Start-up failed: the server could not be reached, or answered with an error (same screen as the old page). */
export function Offline() {
  const lang = useApp((s) => s.lang);
  const bootstrap = useApp((s) => s.bootstrap);
  const why = AUTH_ERR[useApp((s) => s.bootError)];
  const ar = lang === 'ar';
  return (
    <main className="auth auth-solo">
      <div className="card stack">
        <div className="err" role="alert">{ar ? why[1] : why[0]}</div>
        <button className="btn pri" onClick={() => void bootstrap()}>{ar ? 'إعادة المحاولة' : 'Retry'}</button>
      </div>
    </main>
  );
}
