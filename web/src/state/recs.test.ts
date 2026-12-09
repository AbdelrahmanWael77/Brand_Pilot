import { test, expect, vi, beforeEach } from 'vitest';

vi.mock('../api/endpoints.ts', () => ({
  getAudit: vi.fn(), putState: vi.fn(), listFacts: vi.fn(async () => ({ facts: [] })), sendDecisions: vi.fn(), getConfig: vi.fn(async () => ({})),
}));
const ep = await import('../api/endpoints.ts');
const { useRecs, recsEnsure, recsView, recsKey } = await import('./recs.ts');
const { useApp } = await import('./store.ts');

const item = (id: string, o = {}) => ({ id, kind: 'weak', title: id, ev: [], ...o });
let resolve: ((v: unknown) => void)[] = [];
beforeEach(() => {
  vi.useRealTimers();
  useRecs.setState({ e: {} });
  useApp.setState({ saved: { c1: 'v1' } });
  resolve = [];
  vi.mocked(ep.getAudit).mockReset().mockImplementation(() => new Promise((r) => resolve.push(r)) as never);
});
const flush = () => new Promise((r) => setTimeout(r, 0));

test('the key is the saved version, period and language; none for a company never saved', () => {
  expect(recsKey('c1', '28', 'en')).toBe('v1|28|en');
  expect(recsKey('nope', '28', 'en')).toBeUndefined();
  recsEnsure('nope', '28', 'en');
  expect(ep.getAudit).not.toHaveBeenCalled();
});

test('one request per key; items without rule; loading then ok', async () => {
  recsEnsure('c1', '28', 'en');
  recsEnsure('c1', '28', 'en');
  expect(ep.getAudit).toHaveBeenCalledTimes(1);
  expect(ep.getAudit).toHaveBeenCalledWith('c1', '28', 'en');
  expect(recsView('c1', '28', 'en')).toMatchObject({ loading: true, ok: false, items: [] });
  resolve[0]({ items: [item('a'), item('b', { rule: true })], period: { from: 'x', to: 'y' } });
  await flush();
  expect(recsView('c1', '28', 'en')).toMatchObject({ ok: true, loading: false, err: false, period: { from: 'x' } });
  expect(recsView('c1', '28', 'en').items.map((x) => x.id)).toEqual(['a']);
  expect(recsView('c1', '28', 'en').all.map((x) => x.id)).toEqual(['a', 'b']);
});

test('switching period while loading: the old reply is not fresh for the new key, which loads after it (old page)', async () => {
  recsEnsure('c1', '28', 'en');
  recsEnsure('c1', '7', 'en'); // busy: waits, as the old recsGet did
  expect(ep.getAudit).toHaveBeenCalledTimes(1);
  resolve[0]({ items: [item('old')] });
  await flush();
  const v = recsView('c1', '7', 'en');
  expect(v.ok).toBe(false);
  expect(v.loading).toBe(true);
  expect(v.items.map((x) => x.id)).toEqual(['old']); // the old page kept showing the previous list
  recsEnsure('c1', '7', 'en');
  expect(ep.getAudit).toHaveBeenLastCalledWith('c1', '7', 'en');
});

test('an error shows err, and retries only after 10 s', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(1000);
  recsEnsure('c1', '28', 'en');
  vi.mocked(ep.getAudit).mock.results[0].value.catch(() => {});
  resolve.length = 0;
  vi.mocked(ep.getAudit).mockRejectedValueOnce(new Error('x'));
  useRecs.setState({ e: {} });
  recsEnsure('c1', '28', 'en');
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  expect(recsView('c1', '28', 'en')).toMatchObject({ err: true, loading: false, ok: false });
  recsEnsure('c1', '28', 'en');
  expect(ep.getAudit).toHaveBeenCalledTimes(2);
  vi.setSystemTime(12000);
  recsEnsure('c1', '28', 'en');
  expect(ep.getAudit).toHaveBeenCalledTimes(3);
});

test('the period is remembered across reloads', async () => {
  useApp.getState().setRange('90');
  const { loadPrefs } = await import('../i18n/lang.ts');
  expect(loadPrefs().range).toBe('90');
});
