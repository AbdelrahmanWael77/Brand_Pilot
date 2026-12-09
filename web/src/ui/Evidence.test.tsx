import { test, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import golden from '../lib/golden/home.json';
import type { GoldenCase } from '../lib/golden/normalize.ts';
import { pick } from '../i18n/lang.ts';
import { shape } from '../test/domShape.ts';
import { RecDL, evClean, type AuditItem } from './Evidence.tsx';
import { bdRuns } from './bidi.ts';

const G = golden as GoldenCase[];

test('evClean matches the old page (golden)', () => {
  for (const g of G.filter((x) => x.fn === 'evClean')) expect(evClean(g.in[0] as string)).toBe(g.out);
});

test('the evidence list matches the old page in structure and text (golden)', () => {
  for (const g of G.filter((x) => x.fn === 'recDL')) {
    const [lang, x, noAct] = g.in as ['en' | 'ar', AuditItem, number];
    const L = (en: string, ar?: string) => pick(lang, en, ar);
    const html = renderToStaticMarkup(<RecDL x={x} noAct={!!noAct} L={L} lang={lang} />);
    expect(shape(html), `${lang} ${x.id} ${noAct}`).toBe(shape(g.out as string));
  }
});

test('bdRuns isolates Latin and number runs only in Arabic', () => {
  expect(bdRuns('Organic Social: 40%', 'en')).toEqual(['Organic Social: 40%']);
  expect(bdRuns('زيارات Facebook 12% هذا الأسبوع', 'ar')).toEqual(['زيارات ', { r: 'Facebook 12%' }, ' هذا الأسبوع']);
});
