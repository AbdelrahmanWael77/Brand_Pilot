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
    const res = await fetch(`/api/companies/${encodeURIComponent(id)}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }), signal: timeoutSignal() });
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
  api<ExtractReply>('POST', `/api/companies/${encodeURIComponent(id)}/sources/extract`, body);
