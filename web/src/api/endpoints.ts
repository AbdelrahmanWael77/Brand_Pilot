import { api, timeoutSignal, toError } from './client.ts';

export type User = { id: string; email: string };
export type CompanyRow = { id: string; name: string; role: string };
export type PutStateResult = { ok: true; updatedAt: string; knowledge?: { downgraded?: string[] } };

/** The signed-in user, or null with no session. A 401 here is the normal signed-out case, not an expiry. */
export async function getMe(): Promise<User | null> {
  const r = await fetch('/api/auth/me', { signal: timeoutSignal() });
  if (r.status === 401) return null;
  if (!r.ok) throw await toError(r);
  return ((await r.json()) as { user: User }).user;
}
export const login = async (email: string, password: string) =>
  (await api<{ user: User }>('POST', '/api/auth/login', { email, password })).user;
export const register = async (email: string, password: string) =>
  (await api<{ user: User }>('POST', '/api/auth/register', { email, password })).user;
export const logout = async (): Promise<void> => {
  await api('POST', '/api/auth/logout');
};
export const listCompanies = async () => (await api<{ companies: CompanyRow[] }>('GET', '/api/companies')).companies;
export const createCompany = async (name: string) =>
  (await api<{ company: CompanyRow }>('POST', '/api/companies', { name })).company;
export const getState = async (id: string) =>
  (await api<{ state: Record<string, unknown> | null }>('GET', `/api/companies/${encodeURIComponent(id)}/state`)).state;
export const putState = (id: string, body: string, keepalive = false) =>
  api<PutStateResult>('PUT', `/api/companies/${encodeURIComponent(id)}/state`, body, { keepalive });

/* ---- Facts recorded on the server (newDesign P4): server/companies.js 554–590 ---- */
export type ServerApproval = { by?: string | null; at?: string; reviewBy?: string; legacy?: boolean };
export type ServerFact = { id: string; status: 'approved' | 'expired' | 'rejected' | 'pending' | string; approval?: ServerApproval; [k: string]: unknown };
export type Decision = { id: string; status: 'approved' | 'rejected' | 'pending'; reviewBy?: string };
export type DecisionResult = { id: string; fact?: ServerFact; error?: 'not_found' | 'no_evidence' | 'invalid_review' | string };

export const listFacts = (id: string) =>
  api<{ facts: ServerFact[]; tracked?: boolean }>('GET', `/api/companies/${encodeURIComponent(id)}/facts`);
export const sendDecisions = (id: string, decisions: Decision[]) =>
  api<{ results: DecisionResult[] }>('POST', `/api/companies/${encodeURIComponent(id)}/facts/decisions`, { decisions });
export const demoExpire = (id: string, fid: string) =>
  api<{ fact: ServerFact }>('POST', `/api/companies/${encodeURIComponent(id)}/facts/${encodeURIComponent(fid)}/demo-expire`);

/** Server settings for the signed-in user: demo mode (BRANDPILOT_DEMO=1) unlocks demo-only controls. */
export const getConfig = () => api<{ demo?: boolean }>('GET', '/api/config');

/* ---- Website reading: the old sitePost — a result or an error code (with Retry-After), never a throw ---- */
export type PostResult<T> = { r: T; code?: undefined; wait?: undefined } | { r?: undefined; code: string; wait: number };
async function sitePost<T>(id: string, path: string, url: string): Promise<PostResult<T>> {
  try {
    /* reading a page (and the AI choosing pages) or a brand scan can take well over 30 s: up to 120 s */
    const res = await fetch(`/api/companies/${encodeURIComponent(id)}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }), signal: timeoutSignal(120000) });
    const j = await res.json().catch(() => ({}));
    return res.ok ? { r: j as T } : { code: (j && j.error) || 'fetch_failed', wait: +(res.headers.get('retry-after') || 0) || 0 };
  } catch {
    return { code: 'network', wait: 0 };
  }
}
export type PageResult = { url: string; title?: string; text?: string; links?: { url: string; label?: string }[]; chosen?: string[]; chosenBy?: string };
export const websitePages = (id: string, url: string) => sitePost<PageResult>(id, '/website/pages', url);
export const fetchUrl = (id: string, url: string) => sitePost<PageResult>(id, '/fetch-url', url);
export type BrandReply = import('../lib/brand.ts').WebsiteBrandResult & { logo?: { dataUrl?: string; url?: string; from?: string; hint?: string; recoloured?: boolean }; logos?: { dataUrl?: string; url?: string; from?: string; hint?: string; recoloured?: boolean }[] };
export const websiteBrand = (id: string, url: string) => sitePost<BrandReply>(id, '/website/brand', url);

/* ---- AI reading of sources ---- */
export const aiStatus = () => api<{ configured?: boolean; [k: string]: unknown }>('GET', '/api/ai/status');
export type ExtractReply = { facts?: { cat: string; text: string; ev: string; risk?: boolean }[]; dropped?: { evidence?: number }; truncated?: boolean; model?: string };
export const extractFacts = (id: string, body: { title: string; kind: string; text: string; lang: 'en' | 'ar' }) =>
  /* the server's AI call may take up to 120 s with retries: wait up to 150 s */
  api<ExtractReply>('POST', `/api/companies/${encodeURIComponent(id)}/sources/extract`, body, { timeoutMs: 150000 });

/* ---- Meta, Google and Canva connections (server/meta.js, google.js, canva.js). The browser never sees a token. ---- */
const I = (id: string, p: string) => `/api/companies/${encodeURIComponent(id)}/integrations/${p}`;
export type MetaInfo = { configured: boolean; connected: boolean; pages?: { id: string; name: string; instagram: boolean }[]; connectedAt?: string | null; expiresAt?: string | null; lastSyncAt?: string | null; needsReconnect?: boolean; err?: boolean };
export type GoogleInfo = { configured: boolean; connected: boolean; gaProperty?: string | null; gaPropertyName?: string | null; keyEvent?: string | null; gscSite?: string | null; connectedAt?: string | null; lastSyncAt?: string | null; needsReconnect?: boolean; err?: boolean };
export type CanvaInfo = { configured: boolean; connected: boolean; name?: string | null; scopes?: string[]; connectedAt?: string | null; needsReconnect?: boolean; err?: boolean };
export type SyncReply = { rows: Record<string, unknown>[]; from?: string; to?: string; capped?: number; kind?: string; enquiries?: string | null; skipped?: { noInsights?: number; errors?: number }; accounts?: unknown; days?: number };
/* Sign-in started here comes back to /app/integ (server: state "app.…"). */
const back = { back: 'app' };
export const metaInfo = (id: string) => api<MetaInfo>('GET', I(id, 'meta'));
export const metaStart = (id: string) => api<{ url: string }>('POST', I(id, 'meta/start'), back);
export const metaSync = (id: string, only: string) => api<SyncReply>('POST', I(id, 'meta/sync'), { days: 90, only }, { timeoutMs: 150000 });
export const metaOff = (id: string) => api<{ ok: true }>('DELETE', I(id, 'meta'));
export const googleInfo = (id: string) => api<GoogleInfo>('GET', I(id, 'google'));
export const googleStart = (id: string) => api<{ url: string }>('POST', I(id, 'google/start'), back);
export const googleOptions = (id: string, property?: string) =>
  api<{ properties: { id: string; name: string; account?: string }[]; sites: { url: string }[]; keyEvents?: string[] }>('GET', I(id, 'google/options') + (property ? '?property=' + encodeURIComponent(property) : ''));
export const googleSave = (id: string, choice: { gaProperty?: string | null; keyEvent?: string | null; gscSite?: string | null }) => api<GoogleInfo>('PUT', I(id, 'google'), choice);
export const googleSync = (id: string, only: 'ga4' | 'gsc') => api<SyncReply>('POST', I(id, 'google/sync'), { days: 90, only }, { timeoutMs: 150000 });
export const googleOff = (id: string) => api<{ ok: true }>('DELETE', I(id, 'google'));
export const canvaInfo = (id: string) => api<CanvaInfo>('GET', I(id, 'canva'));
export const canvaStart = (id: string) => api<{ url: string }>('POST', I(id, 'canva/start'), back);
export const canvaCheck = (id: string) => api<{ ok: boolean; name?: string }>('POST', I(id, 'canva/check'));
export const canvaOff = (id: string) => api<{ ok: true }>('DELETE', I(id, 'canva'));

/* ---- Tag posts: AI theme suggestions for post captions (server/themes.js), at most 40 posts per call ---- */
export type ThemeSuggestion = { id: string; theme: string | null; why?: string; confidence?: string };
export const suggestThemes = (id: string, body: { lang: 'en' | 'ar'; posts: { id: string; text: string }[] }) =>
  api<{ suggestions: ThemeSuggestion[]; needs?: 'themes'; dropped?: number; model?: string }>('POST', `/api/companies/${encodeURIComponent(id)}/data/meta/suggest-themes`, body, { timeoutMs: 150000 });

/* ---- Recommendations (the server audit) and the track record ---- */
export type AuditItem = import('../ui/Evidence.tsx').AuditItem;
export const getAudit = (id: string, range: string, lang: 'en' | 'ar') =>
  api<{ items: AuditItem[]; period?: { from: string; to: string } | null; synthetic?: boolean }>('GET', `/api/companies/${encodeURIComponent(id)}/audit?range=${encodeURIComponent(range)}&lang=${lang}`);
export const postTrack = (id: string, body: { recId: string; kind: 'task' | 'campaign'; ref: string; range: string }) =>
  api<{ step: unknown }>('POST', `/api/companies/${encodeURIComponent(id)}/track`, body);
