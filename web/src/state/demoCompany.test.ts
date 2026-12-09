import { test, expect, vi } from 'vitest';
import golden from '../lib/golden/demoReady.json';
import { normalize, goldenEnv, type GoldenCase } from '../lib/golden/normalize.ts';
import { pick } from '../i18n/lang.ts';
import { normalizeCompany } from './company.ts';

vi.mock('../api/endpoints.ts', () => ({
  createCompany: vi.fn(async () => ({ id: 'new1', name: 'FlowNest', role: 'owner' })), putState: vi.fn(async () => ({ ok: true, updatedAt: 't' })),
  listFacts: vi.fn(async () => ({ facts: [] })), sendDecisions: vi.fn(), getConfig: vi.fn(async () => ({ demo: true })), getAudit: vi.fn(async () => ({ items: [] })),
}));
const { demoReady, demoCo } = await import('./demoCompany.ts');
const { useApp } = await import('./store.ts');

test('the FlowNest demo setup matches the old page (golden)', () => {
  for (const g of golden as GoldenCase[]) {
    const [lang, c0] = g.in as ['en' | 'ar', Record<string, unknown>];
    const c = normalizeCompany(structuredClone(c0));
    goldenEnv(() => demoReady(c, (en, ar) => pick(lang, en, ar)));
    expect(normalize({ findings: c.findings, kver: c.kver, activity: c.activity.slice(0, 3), objectiveAr: c.objectiveAr, an: c.sources.map((s) => s.an || 0), kdirty: c.kdirty }), lang).toEqual(normalize(g.out));
  }
});

test('demoCo creates a ready FlowNest company on the server and makes it active', async () => {
  useApp.setState({ boot: 'ready', user: { id: 'u1', email: 'a@b.co' }, companies: {}, order: [], active: '', demo: true, lang: 'en' });
  const id = await demoCo();
  expect(id).toBe('new1');
  const c = useApp.getState().companies.new1;
  expect(useApp.getState().active).toBe('new1');
  expect(c).toMatchObject({ name: 'FlowNest', demo: 'flownest' });
  expect(c.sources.length).toBeGreaterThan(0);
  expect(c.data.ga4.length).toBeGreaterThan(0);
  expect(c.findings.filter((f) => f.status === 'approved').length).toBeGreaterThan(40);
  expect(c.kver).toHaveLength(1);
});

test('demoCo does nothing outside demo mode', async () => {
  useApp.setState({ demo: false });
  expect(await demoCo()).toBeNull();
});
