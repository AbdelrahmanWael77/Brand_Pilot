import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { normalizeCompany } from './company.ts';
import { ApiError } from '../api/client.ts';

const ep = {
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), listCompanies: vi.fn(), createCompany: vi.fn(), getState: vi.fn(), getConfig: vi.fn(),
  putState: vi.fn(async () => ({ ok: true, updatedAt: 't' })), listFacts: vi.fn(() => new Promise(() => {})), sendDecisions: vi.fn(), demoExpire: vi.fn(),
  websitePages: vi.fn(), fetchUrl: vi.fn(), websiteBrand: vi.fn(), extractFacts: vi.fn(), aiStatus: vi.fn(),
};
vi.mock('../api/endpoints.ts', () => ep);
const { useApp } = await import('./store.ts');
const { useWork } = await import('./work.ts');
const D = await import('./discover.ts');

const TEXT = '# Nile\n## About us\nNile Clinics runs family clinics in Cairo and Giza.\n## Pricing\nA 14-day free trial for new clinics.';
const initial = useApp.getState(), work0 = useWork.getState();
beforeEach(() => {
  Object.values(ep).forEach((f) => f.mockReset());
  ep.putState.mockResolvedValue({ ok: true, updatedAt: 't' });
  ep.listFacts.mockReturnValue(new Promise(() => {}));
  ep.aiStatus.mockResolvedValue({ configured: false });
  useApp.setState(initial, true);
  useWork.setState(work0, true);
  const a = normalizeCompany({ id: 'a', name: 'A', sources: [{ id: 's1', title: 'Notes', kind: 'document', text: TEXT, date: '2026-12-01' }] });
  const b = normalizeCompany({ id: 'b', name: 'B' });
  useApp.setState({ boot: 'ready', lang: 'en', user: { id: 'u', email: 'u@x.co' }, companies: { a, b }, order: ['a', 'b'], active: 'a', facts: {}, demo: false });
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());
const co = (id = 'a') => useApp.getState().companies[id];

test('Read my sources runs the rules engine in 5 steps and reports the number of new findings', async () => {
  D.discover('a');
  expect(useWork.getState().disc).toEqual({ cid: 'a', step: 0 });
  await vi.advanceTimersByTimeAsync(380 * 4);
  expect(co().findings).toHaveLength(0);
  await vi.advanceTimersByTimeAsync(380);
  const n = co().findings.length;
  expect(n).toBeGreaterThan(0);
  expect(useWork.getState()).toMatchObject({ disc: null, discDone: { cid: 'a', n } });
  expect(co().sources[0].an).toBe(1);
  expect(co().activity[0]).toMatchObject({ type: 'discovery' });
});

test('AI reading splits long text and adds facts with by: ai', async () => {
  ep.aiStatus.mockResolvedValue({ configured: true });
  useApp.getState().updateCompany('a', (c) => { c.sources[0].text = ('Line about Nile clinics in Cairo. '.repeat(30) + '\n').repeat(130); });
  ep.extractFacts.mockImplementation(async (_id: string, body: { text: string }) => ({ facts: [{ cat: 'overview', text: 'Fact ' + body.text.length, ev: 'Line about Nile clinics in Cairo.' + body.text.length }], dropped: { evidence: 1 } }));
  await D.aiDisc('a');
  expect(ep.extractFacts).toHaveBeenCalledTimes(3);
  expect(ep.extractFacts.mock.calls[0][1]).toMatchObject({ title: 'Notes', kind: 'document', lang: 'en' });
  expect(co().findings.filter((f) => f.by === 'ai')).toHaveLength(3);
  expect(co().sources[0].aiAt).toBeGreaterThan(0);
  expect(useWork.getState().aiDone).toMatchObject({ cid: 'a', n: 3, dropped: 3, sources: 1 });
  expect(useWork.getState().aiRead).toBeNull();
});

test('a 503 turns AI reading off without losing rules findings', async () => {
  ep.aiStatus.mockResolvedValue({ configured: true });
  ep.extractFacts.mockRejectedValue(new ApiError(503, 'ai_not_configured'));
  D.discover('a');
  await vi.advanceTimersByTimeAsync(380 * 5 + 10);
  const rules = co().findings.length;
  expect(rules).toBeGreaterThan(0);
  expect(useWork.getState().ai).toBe(false);
  expect(useWork.getState().aiDone).toMatchObject({ cid: 'a', err: 'fail', errTitle: 'Notes' });
  expect(co().findings).toHaveLength(rules);
});

test('AI results land in the company that started the read', async () => {
  ep.aiStatus.mockResolvedValue({ configured: true });
  ep.extractFacts.mockImplementation(async () => { await new Promise((r) => setTimeout(r, 50)); return { facts: [{ cat: 'overview', text: 'Family clinics', ev: 'family clinics' }] }; });
  const run = D.aiDisc('a');
  await vi.advanceTimersByTimeAsync(0);
  useApp.getState().setActive('b');
  await vi.advanceTimersByTimeAsync(60);
  await run;
  expect(co('a').findings.filter((f) => f.by === 'ai')).toHaveLength(1);
  expect(co('b').findings).toHaveLength(0);
});

test('adding a source starts fact finding after 500 ms', async () => {
  D.autoDiscover('a');
  await vi.advanceTimersByTimeAsync(499);
  expect(co().findings).toHaveLength(0);
  await vi.advanceTimersByTimeAsync(1);
  expect(co().findings.length).toBeGreaterThan(0);
  expect(useWork.getState().discDone).toMatchObject({ cid: 'a' });
});

test('fact finding waits while the website pages are being chosen', async () => {
  useWork.setState({ site: { cid: 'a', st: 'pick', url: 'u', links: [], sel: [], sug: [], by: 'rules', brand: null, i: 0, n: 0, ok: 0, dup: 0, fail: [], left: 0, limit: false, cur: '', until: 0 } });
  D.autoDiscover('a');
  await vi.advanceTimersByTimeAsync(600);
  expect(co().findings).toHaveLength(0);
});

test('sources added to two companies within 500 ms are both analysed', async () => {
  useApp.getState().updateCompany('b', (c) => { c.sources.push({ id: 's2', title: 'B notes', kind: 'document', text: TEXT, date: '2026-12-01' }); });
  D.autoDiscover('a');
  useApp.getState().setActive('b');
  D.autoDiscover('b');
  await vi.advanceTimersByTimeAsync(500);
  expect(co('a').findings.length).toBeGreaterThan(0);
  expect(co('b').findings.length).toBeGreaterThan(0);
});
