import { test, expect } from 'vitest';
import golden from './golden/flow.json';
import { normalize, type GoldenCase } from './golden/normalize.ts';
import { pick } from '../i18n/lang.ts';
import { normalizeCompany } from '../state/company.ts';
import { FLOW, flowCur, guideSteps, stepView } from './flow.ts';

test('the guided steps match the old page (golden)', () => {
  const G = (golden as GoldenCase[]).filter((g) => g.fn === 'FLOW');
  expect(G.length).toBe(20);
  for (const g of G) {
    const [lang, name, data, c0] = g.in as ['en' | 'ar', string, boolean, Record<string, unknown>];
    const L = (en: string, ar?: string) => pick(lang, en, ar);
    const c = normalizeCompany(structuredClone(c0));
    const fl = FLOW(c, L);
    const got = { fl: fl.map((s) => ({ ...s, before: s.before.map((b) => b.k) })), cur: flowCur(c, L)?.k || null, views: fl.map(stepView), gs: guideSteps(c, (c.visits as Record<string, number>) || {}, L) };
    expect(normalize(got), `${lang} ${name} ${data}`).toEqual(normalize(g.out));
    expect(c, 'FLOW never changes the company').toEqual(normalizeCompany(structuredClone(c0)));
  }
});
