import { test, expect } from 'vitest';
import golden from './golden/tagging.json';
import { normalize, type GoldenCase } from './golden/normalize.ts';
import { pick } from '../i18n/lang.ts';
import { normalizeCompany, type Company } from '../state/company.ts';
import { postThemes } from './knowledge.ts';
import * as T from './tagging.ts';
import type { DataRow } from './dataParse.ts';

const G = golden as GoldenCase[];
const Lf = (lang: string) => (en: string, ar?: string) => pick(lang as 'en' | 'ar', en, ar);

test('tagging rules match the old page (golden)', () => {
  let n = 0;
  for (const g of G) {
    const a = g.in as never[];
    let got: unknown;
    if (g.fn === 'suggestTheme') got = T.suggestTheme(a[1], a[2], Lf(a[0]));
    else if (g.fn === 'suggestThemes') {
      const c = normalizeCompany(structuredClone(a[1]) as Record<string, unknown>);
      T.suggestThemes(c, Lf(a[0]));
      got = { T: postThemes(c), meta: c.data.meta };
    } else if (g.fn === 'tagRows') {
      const c: Company = normalizeCompany(structuredClone(a[2]) as Record<string, unknown>);
      T.suggestThemes(c, Lf('en'));
      const r = T.tagRows(c, a[1], a[0]);
      got = { pl: r.pl, flt: r.flt, counts: { sug: r.G.sug.length, nosug: r.G.nosug.length, done: r.G.done.length, all: r.G.all.length }, shown: r.shown.map((x) => x[1]), list: r.list.length, meta: c.data.meta };
    } else if (g.fn === 'tagFix') {
      const r = structuredClone(a[0]) as DataRow;
      T.tagFix(r, a[1]);
      got = r;
    } else got = (T as unknown as Record<string, (...x: unknown[]) => unknown>)[g.fn](...a);
    expect(normalize(got), `${g.fn} ${JSON.stringify(g.in).slice(0, 90)}`).toEqual(normalize(g.out));
    n++;
  }
  expect(n).toBe(55);
});
