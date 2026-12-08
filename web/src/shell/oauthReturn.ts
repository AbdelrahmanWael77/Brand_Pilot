/* Back from Meta's, Google's or Canva's consent screen (the old metaReturn, public/index.html 3586). The server sends
   sign-ins started in this app to /app/integ?meta|google|canva=<code>: say what happened, clean the address, and
   forget the cached connection status so it is read again. */
import { CANVA_BACK, GOOGLE_BACK, META_BACK, resetLinks } from '../state/links.ts';
import { toast } from '../ui/toast.ts';

type L = (en: string, ar?: string) => string;

/** Returns true when the address carried a provider's answer. */
export function oauthReturn(L: L): boolean {
  let p: URLSearchParams;
  try { p = new URLSearchParams(location.search); } catch { return false; }
  const which = p.get('meta') ? 'meta' : p.get('google') ? 'google' : p.get('canva') ? 'canva' : null;
  if (!which) return false;
  const k = p.get(which) as string;
  history.replaceState(history.state, '', location.pathname + location.hash);
  /* the Studio return target (cvBack) belongs to the old page; a start from here always returns to Data */
  if (which === 'canva') { try { sessionStorage.removeItem('cvBack'); } catch { /* storage off */ } }
  resetLinks();
  const t = (which === 'meta' ? META_BACK : which === 'canva' ? CANVA_BACK : GOOGLE_BACK)[k];
  if (t) toast(L(t[0], t[1]), t[2]);
  return true;
}
