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
