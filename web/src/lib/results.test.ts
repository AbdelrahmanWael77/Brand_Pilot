import { test, expect } from 'vitest';
import golden from './golden/results.json';
import { normalize, goldenEnv, type GoldenCase } from './golden/normalize.ts';
import { pick } from '../i18n/lang.ts';
import { normalizeCompany, type Company } from '../state/company.ts';
import { loadFixtures, type DemoCo } from './fixtures.ts';
import { agg, brk, dataRange, leadBrk, periods, tracked, type Range } from './metrics.ts';
import { campAdvice, campResult, learn, VERD, type Camp } from './results.ts';

const G = golden as GoldenCase[];
const Lf = (lang: string) => (en: string, ar?: string) => pick(lang as 'en' | 'ar', en, ar);
const strip = (o: unknown) => JSON.parse(JSON.stringify(o, (k, v) => (Array.isArray(v) && ['me', 'g', 's', 'l'].includes(k) ? v.length : v)));
const camps = [{ id: 'k1', slug: 'spring-push', name: 'Spring push', assets: [{ id: 'a1' }] }, { id: 'k2', slug: 'nothing-yet', name: 'Nothing yet', assets: [] }];

function demo(co: DemoCo, withCamp: boolean, lang: string, extra: Record<string, unknown> = {}): Company {
  const c = normalizeCompany({ id: 'c1', name: 'Nile', demo: co, campaigns: structuredClone(camps), currency: 'SAR', ...extra });
  loadFixtures(c, 'base', null, co === 'baytolive' ? 'gsc' : null, Lf(lang));
  if (withCamp) loadFixtures(c, 'camp', 'spring-push', null, Lf(lang));
  return c;
}

const body: Record<string, (c: Company, L: ReturnType<typeof Lf>) => unknown> = {
  loadFixtures: (c) => ({ imports: c.imports, learn: c.learn, activity: c.activity, counts: Object.fromEntries(Object.entries(c.data).map(([k, v]) => [k, v.length])) }),
  campResult: (c, L) => (c.campaigns as Camp[]).map((k) => { const R = campResult(c, k); return R && { R: strip(R), adv: campAdvice(c, k, R, L), verd: VERD(R.v, L) }; }),
  learn: (c, L) => { const n = c.learn.length; learn(c, L); return { n, after: c.learn.length, learn: c.learn }; },
};

test('metrics and campaign results match the old page (golden)', () => {
  for (const g of G) {
    const label = `${g.fn} ${JSON.stringify(g.in)}`;
    if (g.fn === 'empty') {
      const c = normalizeCompany({ id: 'c1', campaigns: structuredClone(camps) });
      learn(c, Lf('en'));
      expect(normalize({ dataRange: dataRange(c), periods: periods(c, '28'), campResult: campResult(c, c.campaigns[0] as Camp), learn: c.learn, tracked: tracked(c) }), label).toEqual(normalize(g.out));
      continue;
    }
    const [co, withCamp, lang, extra] = g.in as [DemoCo, boolean, string, Record<string, unknown>];
    const L = Lf(lang);
    const got = goldenEnv(() => {
      const c = demo(co, withCamp, lang, extra);
      if (g.fn === 'metrics') {
        const r: Record<string, unknown> = { dataRange: dataRange(c), tracked: tracked(c) };
        if (co === 'flownest') {
          r.periods = (['28', '7', '90', 'all'] as Range[]).map((m) => periods(c, m));
          r.agg = [strip(agg(c, null)), strip(agg(c, periods(c, 'all')!.cur)) /* the old case's range was left on 'all' by the loop above */, strip(agg(c, null, (x) => x.campaign === 'spring-push'))];
          r.brk = brk(c.data.ga4, 'channel', 'sessions', 'enquiries');
          r.brk1 = brk(c.data.meta, 'platform', 'reach');
          r.leadBrk = leadBrk(c.data.leads, 'source');
        } else { r.agg = strip(agg(c, null)); r.leadBrk = leadBrk(c.data.leads, 'segment'); }
        return r;
      }
      return g.fn === 'loadFixtures' && lang === 'ar' ? { learn: c.learn } : body[g.fn](c, L);
    });
    expect(normalize(got), label).toEqual(normalize(g.out));
  }
});

test('learn logs a campaign once per result', () => {
  const c = demo('flownest', true, 'en');
  expect(c.learn).toHaveLength(1);
  learn(c, Lf('en'));
  expect(c.learn).toHaveLength(1);
  c.data.leads.push({ date: '2026-11-08', status: 'qualified', campaign: 'spring-push' });
  learn(c, Lf('en'));
  expect(c.learn).toHaveLength(2);
  expect((c.learn[0] as { sig: string }).sig).toBe('1410|32|12');
});
