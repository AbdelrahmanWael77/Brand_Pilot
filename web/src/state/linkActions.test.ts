import { test, expect, vi, beforeEach } from 'vitest';
import { normalizeCompany, type Company } from './company.ts';
import { ApiError } from '../api/client.ts';

vi.mock('../api/endpoints.ts', () => ({
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), listCompanies: vi.fn(), createCompany: vi.fn(), getState: vi.fn(),
  putState: vi.fn(async () => ({ ok: true, updatedAt: 't' })), getConfig: vi.fn(async () => ({ demo: false })),
  listFacts: vi.fn(async () => ({ facts: [], tracked: false })), sendDecisions: vi.fn(async () => ({ results: [] })), demoExpire: vi.fn(),
  metaInfo: vi.fn(), metaStart: vi.fn(), metaSync: vi.fn(), metaOff: vi.fn(async () => ({ ok: true })),
  googleInfo: vi.fn(), googleStart: vi.fn(), googleOptions: vi.fn(), googleSave: vi.fn(), googleSync: vi.fn(), googleOff: vi.fn(async () => ({ ok: true })),
  canvaInfo: vi.fn(), canvaStart: vi.fn(), canvaCheck: vi.fn(), canvaOff: vi.fn(async () => ({ ok: true })),
}));
vi.mock('../ui/ask.tsx', () => ({ askBox: vi.fn(async () => true), AskBox: () => null }));
const ep = await import('../api/endpoints.ts');
const { askBox } = await import('../ui/ask.tsx');
const { useApp } = await import('./store.ts');
const { useWork } = await import('./work.ts');
const { useLinks, resetLinks } = await import('./links.ts');
const { useToasts } = await import('../ui/toast.ts');
const A = await import('./linkActions.ts');

const L = (en: string) => en;
const ctx = { L, lang: 'en' as const };
const toasts = () => useToasts.getState().list.map((t) => t.text);
const co = (id = 'c1') => useApp.getState().companies[id];
function ready(...cs: Company[]) {
  useApp.setState({ boot: 'ready', lang: 'en', user: { id: 'u1', email: 'a@b.co' }, companies: Object.fromEntries(cs.map((c) => [c.id, c])), order: cs.map((c) => c.id), active: cs[0].id, notice: null, facts: {}, demo: false });
}
const meta = (o: Record<string, unknown>) => ({ date: '2026-11-01', platform: 'facebook', reach: 10, engagements: 1, ...o });
beforeEach(() => {
  vi.clearAllMocks();
  resetLinks();
  useLinks.setState({ busy: {} });
  useToasts.setState({ list: [] });
  useWork.setState({ tag: null });
  A.nav.assign = vi.fn();
});

test('Meta sync imports rows and records origin meta-api', async () => {
  ready(normalizeCompany({ id: 'c1' }));
  useLinks.setState({ meta: { c1: { configured: true, connected: true, lastSyncAt: null } } });
  vi.mocked(ep.metaSync).mockResolvedValue({ rows: [meta({ post_id: 'p1', theme: 'offer' }), meta({ platform: 'instagram', post_id: 'p2' })], from: '2026-09-01', to: '2026-11-30', skipped: { noInsights: 1, errors: 0 }, capped: 0 });
  await A.metaSync('c1', 'facebook', ctx);
  expect(ep.metaSync).toHaveBeenCalledWith('c1', 'facebook');
  expect(co().data.meta).toHaveLength(1); // the instagram row is dropped on the Facebook card
  expect(co().imports[0]).toMatchObject({ origin: 'meta-api', fname: 'facebook-sync-' + new Date().toISOString().slice(0, 10) + '.json' });
  expect(toasts()).toContain('1 post(s) synced from Meta (2026-09-01 → 2026-11-30); 1 without statistics skipped.');
  expect(useLinks.getState().meta.c1?.lastSyncAt).toBeTruthy();
  expect(useLinks.getState().busy.meta).toBeUndefined();
});

test('a re-synced post keeps its confirmed theme and appears once', async () => {
  const c = normalizeCompany({ id: 'c1' });
  c.data.meta.push(meta({ post_id: 'p1', reach: 5, theme: 'offer', theme_ok: 1 }), meta({ post_id: 'p9', reach: 3 }));
  ready(c);
  vi.mocked(ep.metaSync).mockResolvedValue({ rows: [meta({ post_id: 'p1', reach: 50 }), meta({ post_id: 'p9', reach: 30 })], from: '2026-09-01', to: '2026-11-30', skipped: { noInsights: 0, errors: 0 }, capped: 0 });
  useWork.setState({ dataOn: true });
  await A.metaSync('c1', 'facebook', { ...ctx, onData: true });
  const p1 = co().data.meta.filter((r) => r.post_id === 'p1');
  expect(p1).toHaveLength(1);
  expect(p1[0]).toMatchObject({ reach: 50, theme: 'offer', theme_ok: 1 });
  expect(co().data.meta).toHaveLength(2);
  expect(toasts()[0]).toMatch(/2 post\(s\) synced from Meta .*, 2 older copy\(ies\) replaced\./);
  expect(useWork.getState().tag).toMatchObject({ cid: 'c1' }); // p9 is untagged: Tag posts opens, as importData did on Data
});

test('Meta sync: nothing new, and no posts', async () => {
  ready(normalizeCompany({ id: 'c1' }));
  const rows = [meta({ post_id: 'p1' })];
  vi.mocked(ep.metaSync).mockResolvedValue({ rows, from: 'a', to: 'b', skipped: { noInsights: 0, errors: 0 } });
  await A.metaSync('c1', 'facebook', ctx);
  await A.metaSync('c1', 'facebook', ctx);
  expect(toasts()[1]).toBe('Nothing changed since the last sync.');
  vi.mocked(ep.metaSync).mockResolvedValue({ rows: [], skipped: { noInsights: 0, errors: 0 } });
  await A.metaSync('c1', 'instagram', ctx);
  expect(toasts()[2]).toBe('Meta returned no posts with statistics for the last 90 days.');
});

test('Google sync replaces the synced days and keeps other days', async () => {
  const c = normalizeCompany({ id: 'c1' });
  c.data.ga4.push({ date: '2026-08-01', channel: 'Direct', sessions: 1 }, { date: '2026-11-01', channel: 'Direct', sessions: 2 });
  ready(c);
  useLinks.setState({ google: { c1: { configured: true, connected: true, gaProperty: 'properties/1' } } });
  vi.mocked(ep.googleSync).mockResolvedValue({ kind: 'ga4', rows: [{ date: '2026-11-01', channel: 'Direct', sessions: 20 }, { date: '2026-11-02', channel: 'Direct', sessions: 21 }], from: '2026-10-01', to: '2026-11-30', capped: 0, enquiries: null });
  await A.googleSync('c1', 'ga4', ctx);
  expect(co().data.ga4.map((r) => [r.date, r.sessions])).toEqual([['2026-08-01', 1], ['2026-11-01', 20], ['2026-11-02', 21]]);
  expect(toasts()[0]).toBe('2 row(s) synced from GA4 (2026-10-01 → 2026-11-30), 1 earlier row(s) for the same days replaced. Enquiries are not counted — choose a key event to count them.');
  expect(co().imports[0]).toMatchObject({ origin: 'google-api' });
});

test('a sync started in company A lands in A after switching to B', async () => {
  ready(normalizeCompany({ id: 'A' }), normalizeCompany({ id: 'B' }));
  let done!: (v: unknown) => void;
  vi.mocked(ep.googleSync).mockReturnValue(new Promise((r) => { done = r; }) as never);
  const p = A.googleSync('A', 'gsc', ctx);
  useApp.setState({ active: 'B' });
  done({ kind: 'gsc', rows: [{ date: '2026-11-01', query: 'q', clicks: 1, impressions: 9 }], from: '2026-11-01', to: '2026-11-01' });
  await p;
  expect(co('A').data.gsc).toHaveLength(1);
  expect(co('B').data.gsc).toHaveLength(0);
});

test('409 shows Reconnect needed; 429 shows the wait message', async () => {
  ready(normalizeCompany({ id: 'c1' }));
  useLinks.setState({ meta: { c1: { configured: true, connected: true } }, google: { c1: { configured: true, connected: true } } });
  vi.mocked(ep.metaSync).mockRejectedValue(new ApiError(409, 'meta_reauth'));
  await A.metaSync('c1', 'facebook', ctx);
  expect(useLinks.getState().meta.c1?.needsReconnect).toBe(true);
  expect(toasts()[0]).toBe('Meta no longer accepts the saved permission. Connect again.');
  vi.mocked(ep.googleSync).mockRejectedValue(new ApiError(429, 'google_rate_limited'));
  await A.googleSync('c1', 'gsc', ctx);
  expect(toasts()[1]).toBe('Too many requests to Google in a short time. Try again in a few minutes.');
  vi.mocked(ep.googleSync).mockRejectedValue(new ApiError(403, 'google_forbidden'));
  await A.googleSync('c1', 'gsc', ctx);
  expect(toasts()[2]).toBe('This Google account is not allowed to read that property or site.');
});

test('Disconnect asks first and clears the card\'s live state', async () => {
  ready(normalizeCompany({ id: 'c1' }));
  useLinks.setState({ google: { c1: { configured: true, connected: true } }, gopt: { c1: { st: 'ok', ev: {} } } });
  vi.mocked(askBox).mockResolvedValueOnce(false);
  await A.googleOff('c1', L);
  expect(ep.googleOff).not.toHaveBeenCalled();
  await A.googleOff('c1', L);
  expect(askBox).toHaveBeenLastCalledWith('Disconnect Google (GA4 and Search Console)? BrandPilot gives the permission back to Google and forgets it. Data already synced stays until you remove it.');
  expect(useLinks.getState().google.c1).toBeUndefined();
  expect(useLinks.getState().gopt.c1).toBeUndefined();
  expect(toasts()).toContain('Google disconnected.');
  useLinks.setState({ meta: { c1: { configured: true, connected: true } } });
  await A.metaOff('c1', L);
  expect(useLinks.getState().meta.c1).toBeUndefined();
  expect(toasts()).toContain('Meta disconnected.');
});

test('Connect starts the provider sign-in; a 503 start shows "not set up"', async () => {
  vi.mocked(ep.metaStart).mockResolvedValue({ url: 'https://www.facebook.com/dialog' });
  await A.metaStart('c1', L);
  expect(A.nav.assign).toHaveBeenCalledWith('https://www.facebook.com/dialog');
  vi.mocked(ep.googleStart).mockRejectedValue(new ApiError(503, 'google_not_configured'));
  await A.googleStart('c1', L);
  expect(toasts()).toContain('Google is not set up on this server yet.');
  vi.mocked(ep.canvaStart).mockResolvedValue({ url: 'https://canva/x' });
  await A.canvaConnect('c1', L);
  expect(sessionStorage.getItem('cvBack')).toBe('integ');
  expect(A.nav.assign).toHaveBeenLastCalledWith('https://canva/x');
});

test('Google save keeps the other choice and says it was saved', async () => {
  useLinks.setState({ google: { c1: { configured: true, connected: true, gaProperty: 'properties/1', keyEvent: 'lead', gscSite: null } }, gpick: { c1: 'properties/2' } });
  vi.mocked(ep.googleSave).mockResolvedValue({ configured: true, connected: true, gaProperty: 'properties/1', keyEvent: 'lead', gscSite: 'https://x/' });
  await A.googleSave('c1', { gscSite: 'https://x/' }, L);
  expect(ep.googleSave).toHaveBeenCalledWith('c1', { gaProperty: 'properties/1', keyEvent: 'lead', gscSite: 'https://x/' });
  expect(useLinks.getState().google.c1?.gscSite).toBe('https://x/');
  expect(useLinks.getState().gpick.c1).toBeUndefined();
  expect(toasts()).toContain('Choice saved. You can sync now.');
});

test('Canva check names the account; a failure uses the old messages', async () => {
  vi.mocked(ep.canvaCheck).mockResolvedValue({ ok: true, name: 'Nour' });
  await A.canvaCheck('c1', L);
  expect(toasts()).toContain('Canva answered for Nour. The connection works.');
  vi.mocked(ep.canvaCheck).mockRejectedValue(new ApiError(429));
  await A.canvaCheck('c1', L);
  expect(toasts()).toContain('Too many requests to Canva. Try again in a few minutes.');
});

test('review fix: a sync opens Tag posts only on the Data screen of the company that synced', async () => {
  ready(normalizeCompany({ id: 'A' }), normalizeCompany({ id: 'B' }));
  vi.mocked(ep.metaSync).mockResolvedValue({ rows: [meta({ post_id: 'x1' })], from: 'a', to: 'b', skipped: { noInsights: 0, errors: 0 } });
  useWork.setState({ dataOn: false, tag: null });
  await A.metaSync('A', 'facebook', { ...ctx, onData: true });
  expect(useWork.getState().tag).toBeNull(); // the Data screen was left before the sync finished
  useWork.setState({ dataOn: true, tag: { cid: 'B', f: null, p: '' } });
  useApp.setState({ active: 'B' });
  vi.mocked(ep.metaSync).mockResolvedValue({ rows: [meta({ post_id: 'x2' })], from: 'a', to: 'b', skipped: { noInsights: 0, errors: 0 } });
  await A.metaSync('A', 'facebook', { ...ctx, onData: true });
  expect(useWork.getState().tag).toMatchObject({ cid: 'B' }); // B's Tag posts stays open
});
