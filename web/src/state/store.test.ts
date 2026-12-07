import { test, expect, vi, beforeEach, afterEach } from 'vitest';

/* The store keeps module state (the save queue): each test loads a fresh copy with fresh endpoint mocks. */
const ep = {
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(),
  listCompanies: vi.fn(), createCompany: vi.fn(), getState: vi.fn(), putState: vi.fn(),
};
vi.mock('../api/endpoints.ts', () => ep);
const load = async () => (await import('./store.ts')).useApp;

beforeEach(() => {
  vi.resetModules();
  Object.values(ep).forEach((f) => f.mockReset());
  ep.putState.mockResolvedValue({ ok: true, updatedAt: 't' });
  ep.logout.mockResolvedValue(undefined);
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

const signedIn = () => ep.getMe.mockResolvedValue({ id: 'u1', email: 'a@b.co' });

test('bootstrap with no session ends signedOut', async () => {
  ep.getMe.mockResolvedValue(null);
  const useApp = await load();
  await useApp.getState().bootstrap();
  expect(useApp.getState().boot).toBe('signedOut');
  expect(ep.listCompanies).not.toHaveBeenCalled();
});

test('bootstrap with zero companies creates "My company" (Arabic name when lang is ar)', async () => {
  localStorage.setItem('brandpilot.app.v1', JSON.stringify({ lang: 'ar', active: '' }));
  signedIn();
  ep.listCompanies.mockResolvedValue([]);
  ep.createCompany.mockResolvedValue({ id: 'n1', name: 'شركتي', role: 'owner' });
  const useApp = await load();
  await useApp.getState().bootstrap();
  expect(ep.createCompany).toHaveBeenCalledWith('شركتي');
  const s = useApp.getState();
  expect(s.boot).toBe('ready');
  expect(s.active).toBe('n1');
  expect(s.companies.n1.name).toBe('شركتي');
});

test('bootstrap restores the active company from prefs when it still exists', async () => {
  localStorage.setItem('brandpilot.app.v1', JSON.stringify({ lang: 'en', active: 'b' }));
  signedIn();
  ep.listCompanies.mockResolvedValue([{ id: 'a', name: 'A', role: 'owner' }, { id: 'b', name: 'B', role: 'owner' }]);
  ep.getState.mockImplementation(async (id: string) => ({ name: id.toUpperCase(), zz: 1 }));
  const useApp = await load();
  await useApp.getState().bootstrap();
  const s = useApp.getState();
  expect(s.active).toBe('b');
  expect(s.order).toEqual(['a', 'b']);
  expect(s.companies.b.zz).toBe(1);
});

test('bootstrap falls back to the first company when the saved one is gone', async () => {
  localStorage.setItem('brandpilot.app.v1', JSON.stringify({ lang: 'en', active: 'gone' }));
  signedIn();
  ep.listCompanies.mockResolvedValue([{ id: 'a', name: 'A', role: 'owner' }]);
  ep.getState.mockResolvedValue(null);
  const useApp = await load();
  await useApp.getState().bootstrap();
  expect(useApp.getState().active).toBe('a');
  expect(useApp.getState().companies.a.name).toBe('A');
});

test('bootstrap network failure ends offline', async () => {
  ep.getMe.mockRejectedValue(new TypeError('Failed to fetch'));
  const useApp = await load();
  await useApp.getState().bootstrap();
  expect(useApp.getState().boot).toBe('offline');
});

test('loading a company does not save it back unchanged', async () => {
  signedIn();
  ep.listCompanies.mockResolvedValue([{ id: 'a', name: 'A', role: 'owner' }]);
  ep.getState.mockResolvedValue({ name: 'A', currency: 'EGP' });
  const useApp = await load();
  await useApp.getState().bootstrap();
  await vi.advanceTimersByTimeAsync(5000);
  expect(ep.putState).not.toHaveBeenCalled();
});

test('updateCompany saves the full body once after 800 ms, keeping unknown fields', async () => {
  signedIn();
  ep.listCompanies.mockResolvedValue([{ id: 'a', name: 'A', role: 'owner' }]);
  ep.getState.mockResolvedValue({ name: 'A', series: [{ id: 's1' }] });
  const useApp = await load();
  await useApp.getState().bootstrap();
  useApp.getState().updateCompany('a', (c) => { c.industry = 'Food'; });
  useApp.getState().updateCompany('a', (c) => { c.website = 'https://nile.example'; });
  await vi.advanceTimersByTimeAsync(800);
  expect(ep.putState).toHaveBeenCalledOnce();
  const body = JSON.parse(ep.putState.mock.calls[0][1]);
  expect(body.state).toMatchObject({ industry: 'Food', website: 'https://nile.example', series: [{ id: 's1' }] });
  expect(useApp.getState().saveStatus).toBe('saved');
});

test('a server downgrade returns the finding to review, saves again and shows a notice', async () => {
  signedIn();
  ep.listCompanies.mockResolvedValue([{ id: 'a', name: 'A', role: 'owner' }]);
  ep.getState.mockResolvedValue({ name: 'A', findings: [{ id: 'f1', status: 'approved' }] });
  ep.putState.mockResolvedValueOnce({ ok: true, updatedAt: 't', knowledge: { downgraded: ['f1'] } });
  const useApp = await load();
  await useApp.getState().bootstrap();
  useApp.getState().updateCompany('a', (c) => { c.industry = 'Food'; });
  await vi.advanceTimersByTimeAsync(800);
  expect(useApp.getState().companies.a.findings[0].status).toBe('pending');
  expect(useApp.getState().notice).toMatch(/returned to review/);
  await vi.advanceTimersByTimeAsync(800);
  expect(ep.putState).toHaveBeenCalledTimes(2);
});

test('setLang("ar") sets dir rtl and persists', async () => {
  const useApp = await load();
  useApp.getState().setLang('ar');
  expect(document.documentElement.dir).toBe('rtl');
  expect(JSON.parse(localStorage.getItem('brandpilot.app.v1')!).lang).toBe('ar');
  expect(useApp.getState().lang).toBe('ar');
});

test('signOut flushes a pending edit before logout', async () => {
  signedIn();
  ep.listCompanies.mockResolvedValue([{ id: 'a', name: 'A', role: 'owner' }]);
  ep.getState.mockResolvedValue({ name: 'A' });
  const useApp = await load();
  await useApp.getState().bootstrap();
  useApp.getState().updateCompany('a', (c) => { c.industry = 'Food'; });
  await useApp.getState().signOut();
  expect(ep.putState).toHaveBeenCalledOnce();
  expect(ep.putState.mock.invocationCallOrder[0]).toBeLessThan(ep.logout.mock.invocationCallOrder[0]);
  expect(useApp.getState().boot).toBe('signedOut');
  expect(useApp.getState().companies).toEqual({});
});

test('hiding the tab flushes a pending edit with keepalive', async () => {
  /* Earlier tests' store copies still listen to the document: count only this company's saves. */
  signedIn();
  ep.listCompanies.mockResolvedValue([{ id: 'vis', name: 'V', role: 'owner' }]);
  ep.getState.mockResolvedValue({ name: 'V' });
  const useApp = await load();
  await useApp.getState().bootstrap();
  useApp.getState().updateCompany('vis', (c) => { c.industry = 'Food'; });
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  await vi.advanceTimersByTimeAsync(0);
  const mine = ep.putState.mock.calls.filter((c) => c[0] === 'vis');
  expect(mine).toHaveLength(1);
  expect(mine[0][2]).toBe(true);
});

test('expireSession signs out without any request', async () => {
  const useApp = await load();
  useApp.getState().expireSession();
  expect(useApp.getState().boot).toBe('signedOut');
  expect(ep.logout).not.toHaveBeenCalled();
});

test('newCompany creates it on the server and makes it active', async () => {
  signedIn();
  ep.listCompanies.mockResolvedValue([{ id: 'a', name: 'A', role: 'owner' }]);
  ep.getState.mockResolvedValue({ name: 'A' });
  ep.createCompany.mockResolvedValue({ id: 'n2', name: 'New company', role: 'owner' });
  const useApp = await load();
  await useApp.getState().bootstrap();
  await useApp.getState().newCompany();
  expect(ep.createCompany).toHaveBeenCalledWith('New company');
  expect(useApp.getState().active).toBe('n2');
  expect(useApp.getState().order).toEqual(['a', 'n2']);
});

/* ---- final-review fixes ---- */
const oneCompany = (id = 'a') => {
  ep.listCompanies.mockResolvedValue([{ id, name: 'A', role: 'owner' }]);
  ep.getState.mockResolvedValue({ name: 'A' });
};

test('signOut keeps the user signed in when the save fails, and signs out when forced', async () => {
  signedIn(); oneCompany();
  const useApp = await load();
  await useApp.getState().bootstrap();
  ep.putState.mockRejectedValue(new (await import('../api/client.ts')).ApiError(500));
  useApp.getState().updateCompany('a', (c) => { c.industry = 'Food'; });
  await useApp.getState().signOut();
  expect(ep.logout).not.toHaveBeenCalled();
  expect(useApp.getState().boot).toBe('ready');
  expect(useApp.getState().signOutBlocked).toBe(true);
  await useApp.getState().signOut(true);
  expect(ep.logout).toHaveBeenCalledOnce();
  expect(useApp.getState().boot).toBe('signedOut');
  expect(useApp.getState().signOutBlocked).toBe(false);
});

test('after a 401 the same user signing back in keeps the unsaved edit', async () => {
  signedIn(); oneCompany();
  const useApp = await load();
  await useApp.getState().bootstrap();
  useApp.getState().updateCompany('a', (c) => { c.industry = 'Food'; });
  useApp.getState().expireSession();
  await vi.advanceTimersByTimeAsync(10000);
  expect(ep.putState).not.toHaveBeenCalled();
  await useApp.getState().bootstrap();
  expect(useApp.getState().companies.a.industry).toBe('Food');
  await vi.advanceTimersByTimeAsync(800);
  expect(ep.putState).toHaveBeenCalledOnce();
  expect(JSON.parse(ep.putState.mock.calls[0][1]).state.industry).toBe('Food');
});

test("a different user signing in does not inherit the previous user's edits", async () => {
  signedIn(); oneCompany();
  const useApp = await load();
  await useApp.getState().bootstrap();
  useApp.getState().updateCompany('a', (c) => { c.industry = 'Food'; });
  useApp.getState().expireSession();
  ep.getMe.mockResolvedValue({ id: 'u2', email: 'other@b.co' });
  oneCompany('z');
  await useApp.getState().bootstrap();
  await vi.advanceTimersByTimeAsync(10000);
  expect(ep.putState).not.toHaveBeenCalled();
  useApp.getState().updateCompany('z', (c) => { c.industry = 'Tea'; });
  await vi.advanceTimersByTimeAsync(800);
  expect(ep.putState.mock.calls.map((c) => c[0])).toEqual(['z']);
});

test('a save failure shows the old wording as a notice; too large shows the 5 MB message', async () => {
  signedIn(); oneCompany();
  const { ApiError } = await import('../api/client.ts');
  const useApp = await load();
  await useApp.getState().bootstrap();
  ep.putState.mockRejectedValueOnce(new ApiError(500));
  useApp.getState().updateCompany('a', (c) => { c.industry = 'Food'; });
  await vi.advanceTimersByTimeAsync(800);
  expect(useApp.getState().notice).toBe('Could not save to the server. Your latest changes are not saved yet — will retry.');
  await vi.advanceTimersByTimeAsync(5000);
  expect(useApp.getState().notice).toBeNull();
  ep.putState.mockRejectedValueOnce(new ApiError(413, 'too_large'));
  useApp.getState().updateCompany('a', (c) => { c.industry = 'Big'; });
  await vi.advanceTimersByTimeAsync(800);
  expect(useApp.getState().notice).toMatch(/too large to save to the server \(5 MB limit\)/);
});

/* ---- deferred minors ---- */
test('a server error at start-up is reported as "other", a network failure as "network"', async () => {
  const { ApiError } = await import('../api/client.ts');
  ep.getMe.mockRejectedValue(new ApiError(500));
  let useApp = await load();
  await useApp.getState().bootstrap();
  expect(useApp.getState()).toMatchObject({ boot: 'offline', bootError: 'other' });
  vi.resetModules();
  ep.getMe.mockRejectedValue(new TypeError('Failed to fetch'));
  useApp = await load();
  await useApp.getState().bootstrap();
  expect(useApp.getState()).toMatchObject({ boot: 'offline', bootError: 'network' });
});

test('a failed new company shows a message and changes nothing', async () => {
  signedIn(); oneCompany();
  ep.createCompany.mockRejectedValue(new TypeError('Failed to fetch'));
  const useApp = await load();
  await useApp.getState().bootstrap();
  await useApp.getState().newCompany();
  expect(useApp.getState().notice).toBe('Could not create the company. Please try again.');
  expect(useApp.getState().order).toEqual(['a']);
  expect(useApp.getState().active).toBe('a');
});
