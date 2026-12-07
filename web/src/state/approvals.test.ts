import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import golden from '../lib/golden/approvals.json';
import { normalize, goldenEnv, type GoldenCase } from '../lib/golden/normalize.ts';
import { approvalState, createApprovalSync, decisionsFor } from './approvals.ts';
import type { ServerFact } from '../api/endpoints.ts';
import { normalizeCompany, type Company, type Finding } from './company.ts';

test('the approval sync sends and clears decisions exactly like the old page (golden decSync)', async () => {
  for (const g of (golden as GoldenCase[]).filter((x) => x.fn === 'decSync')) {
    const [c0, facts, tracked] = g.in as [Company, ServerFact[], boolean];
    const c = structuredClone(c0);
    const posted: unknown[] = [];
    let entry: unknown;
    const run = createApprovalSync({
      listFacts: async () => ({ facts, tracked }),
      sendDecisions: async (_id, decisions) => {
        posted.push({ decisions });
        return { results: decisions.map((d) => (d.id === 'e1' ? { id: d.id, error: 'no_evidence' } : { id: d.id, fact: {} as ServerFact })) };
      },
      getCompany: () => c,
      clearDecs: (_id, sent) => c.findings.forEach((f) => { if (sent.some((x) => x.id === f.id && x.dec === f.dec)) delete f.dec; }),
      setEntry: (_id, e) => { entry = e; },
    });
    await goldenEnv(() => run('c1'));
    expect(normalize({ posted, decLeft: c.findings.filter((f) => f.dec).map((f) => f.id), entry }), `tracked ${tracked}`).toEqual(normalize(g.out));
  }
});

test('approvalState gives the same kind of line as the old page (golden apprLine0)', () => {
  for (const g of (golden as GoldenCase[]).filter((x) => x.fn === 'apprLine')) {
    const [fs, entry] = g.in as [Finding[], Parameters<typeof approvalState>[1]];
    const mine = fs.map((f) => [f.id, approvalState(f, entry ?? undefined)?.kind ?? null]);
    expect(mine, JSON.stringify(entry).slice(0, 60)).toEqual((g.out as [string, string | null, string][]).map(([id, kind]) => [id, kind]));
  }
});

test('approvalState carries who, when and the review date', () => {
  const f: Finding = { id: 'ok', type: 'fact', status: 'approved' };
  const a = { by: 'owner@nile.example', at: '2026-11-30T21:30:00.000Z', reviewBy: '2027-11-30' };
  expect(approvalState(f, { tracked: true, map: { ok: { id: 'ok', status: 'approved', approval: a } } })).toEqual({ kind: 'recorded', ...a });
  expect(approvalState(f, { tracked: true, map: { ok: { id: 'ok', status: 'expired', approval: { ...a, reviewBy: '2026-12-01' } } } })).toEqual({ kind: 'expired', reviewBy: '2026-12-01' });
});

test('decisionsFor re-approves for 365 days from today', () => {
  const c = normalizeCompany({ findings: [{ id: 'ra', type: 'fact', status: 'approved', dec: 'ra' }] });
  expect(decisionsFor(c, [{ id: 'ra', status: 'expired' }], true, '2026-02-28')).toEqual([{ id: 'ra', status: 'approved', reviewBy: '2027-02-28' }]);
});

/* ---- wired into the store: a save triggers the approval sync ---- */
const ep = {
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(),
  listCompanies: vi.fn(), createCompany: vi.fn(), getState: vi.fn(), putState: vi.fn(),
  listFacts: vi.fn(), sendDecisions: vi.fn(), demoExpire: vi.fn(),
};
vi.mock('../api/endpoints.ts', () => ep);
beforeEach(() => {
  vi.resetModules();
  Object.values(ep).forEach((f) => f.mockReset());
  ep.getMe.mockResolvedValue({ id: 'u1', email: 'a@b.co' });
  ep.listCompanies.mockResolvedValue([{ id: 'a', name: 'A', role: 'owner' }]);
  ep.getState.mockResolvedValue({ name: 'A', findings: [{ id: 'f1', cat: 'tone', text: 'Warm', type: 'fact', status: 'pending', ev: 'Warm' }] });
  ep.putState.mockResolvedValue({ ok: true, updatedAt: 't' });
  ep.listFacts.mockResolvedValue({ facts: [{ id: 'f1', status: 'pending' }], tracked: true });
  ep.sendDecisions.mockImplementation(async (_id: string, ds: { id: string }[]) => ({ results: ds.map((d) => ({ id: d.id, fact: {} })) }));
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());
const load = async () => (await import('./store.ts')).useApp;

test('approving a fact then editing it sends the decision once, after the save; accepted decisions are cleared', async () => {
  const useApp = await load();
  await useApp.getState().bootstrap();
  useApp.getState().updateCompany('a', (c) => { c.findings[0].status = 'approved'; c.findings[0].dec = 'a'; });
  useApp.getState().updateCompany('a', (c) => { c.findings[0].text = 'Warm and clear'; });
  await vi.advanceTimersByTimeAsync(800);
  expect(ep.putState).toHaveBeenCalledOnce();
  expect(ep.sendDecisions).toHaveBeenCalledOnce();
  expect(ep.sendDecisions.mock.calls[0][1]).toEqual([{ id: 'f1', status: 'approved' }]);
  expect(ep.putState.mock.invocationCallOrder[0]).toBeLessThan(ep.sendDecisions.mock.invocationCallOrder[0]);
  expect(useApp.getState().companies.a.findings[0].dec).toBeUndefined();
  expect(useApp.getState().facts.a.tracked).toBe(true);
});

test('a decision refused as no_evidence keeps the fact pending on the server and keeps its dec', async () => {
  ep.sendDecisions.mockResolvedValue({ results: [{ id: 'f1', error: 'no_evidence' }] });
  const useApp = await load();
  await useApp.getState().bootstrap();
  useApp.getState().updateCompany('a', (c) => { c.findings[0].status = 'approved'; c.findings[0].dec = 'a'; });
  await vi.advanceTimersByTimeAsync(800);
  expect(useApp.getState().companies.a.findings[0].dec).toBe('a');
  expect(useApp.getState().facts.a.map.f1.status).toBe('pending');
});

test('a sync asked for while one is running runs again afterwards, so a later decision is not left unsent', async () => {
  vi.useRealTimers();
  const facts = [{ id: 'x', status: 'pending' }, { id: 'y', status: 'pending' }];
  const c = normalizeCompany({ id: 'c1', findings: [{ id: 'x', type: 'fact', status: 'approved', dec: 'a' }, { id: 'y', type: 'fact', status: 'pending' }] });
  let release!: () => void;
  const sent: string[][] = [];
  const send = vi.fn(async (_id: string, ds: { id: string }[]) => {
    sent.push(ds.map((d) => d.id));
    if (sent.length === 1) await new Promise<void>((r) => { release = r; });
    return { results: ds.map((d) => ({ id: d.id, fact: {} as ServerFact })) };
  });
  const run = createApprovalSync({
    listFacts: async () => ({ facts, tracked: true }),
    sendDecisions: send,
    getCompany: () => c,
    clearDecs: (_id, sent) => c.findings.forEach((f) => { if (sent.some((x) => x.id === f.id && x.dec === f.dec)) delete f.dec; }),
    setEntry: () => {},
  });
  const first = run('c1');
  await new Promise((r) => setTimeout(r, 0));
  expect(send).toHaveBeenCalledOnce();
  /* the person confirms y while x's decision is being sent; that save's sync finds the run busy */
  c.findings[1].status = 'approved';
  c.findings[1].dec = 'a';
  await run('c1');
  release();
  await first;
  await new Promise((r) => setTimeout(r, 0));
  expect(sent).toEqual([['x'], ['y']]);
});

/* ---- deferred minors ---- */
test('a decision changed while the POST is in flight is kept (only the decision that was sent is cleared)', async () => {
  vi.useRealTimers();
  const c = normalizeCompany({ id: 'c1', findings: [{ id: 'x', type: 'fact', status: 'rejected', dec: 'r' }] });
  let release!: () => void;
  const run = createApprovalSync({
    listFacts: async () => ({ facts: [{ id: 'x', status: 'approved', approval: { by: 'a' } }], tracked: true }),
    sendDecisions: async (_id, ds) => { await new Promise<void>((r) => { release = r; }); return { results: ds.map((d) => ({ id: d.id, fact: {} as ServerFact })) }; },
    getCompany: () => c,
    clearDecs: (_id, sent) => c.findings.forEach((f) => { const s = sent.find((x) => x.id === f.id); if (s && f.dec === s.dec) delete f.dec; }),
    setEntry: () => {},
  });
  const p = run('c1');
  await new Promise((r) => setTimeout(r, 0));
  c.findings[0].status = 'approved';
  c.findings[0].dec = 'a';
  release();
  await p;
  expect(c.findings[0].dec).toBe('a');
});

test('clearing sent decisions is saved without another round of approval checks', async () => {
  const useApp = await load();
  await useApp.getState().bootstrap();
  useApp.getState().updateCompany('a', (c) => { c.findings[0].status = 'approved'; c.findings[0].dec = 'a'; });
  await vi.advanceTimersByTimeAsync(800);
  await vi.advanceTimersByTimeAsync(800);
  await vi.advanceTimersByTimeAsync(800);
  expect(ep.putState).toHaveBeenCalledTimes(2);
  expect(JSON.parse(ep.putState.mock.calls[1][1]).state.findings[0].dec).toBeUndefined();
  expect(ep.listFacts).toHaveBeenCalledTimes(2);
});
