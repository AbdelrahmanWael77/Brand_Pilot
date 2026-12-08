import { test, expect } from 'vitest';
import golden from './golden/dataParse.json';
import { normalize, type GoldenCase } from './golden/normalize.ts';
import { pick } from '../i18n/lang.ts';
import * as P from './dataParse.ts';

const G = golden as GoldenCase[];
const Lf = (lang: string) => (en: string, ar?: string) => pick(lang as 'en' | 'ar', en, ar);
const MSG = ['kindLbl', 'cardNote', 'impInfo', 'impDate', 'impWhy', 'impNote'] as const;

test('parsing helpers match the old page (golden)', () => {
  let n = 0;
  for (const c of G) {
    let got: unknown;
    const a = c.in as never[];
    if (c.fn === 'SCH') got = P.SCH;
    else if (c.fn === 'cleanHour') got = P.cleanHour(a[0]) ?? '__undef';
    else if (c.fn === 'platformMapFile') got = P.platformMap(P.parseCSV(a[0]), Lf('en'));
    else if (c.fn === 'platformMap') {
      try { got = { ok: P.platformMap(a[1], Lf(a[0])) }; } catch (e) { got = { err: (e as Error).message }; }
    } else if ((MSG as readonly string[]).includes(c.fn)) {
      const [lang, ...rest] = a;
      got = (P as unknown as Record<string, (...x: unknown[]) => unknown>)[c.fn](...rest, Lf(lang));
    } else got = (P as unknown as Record<string, (...x: unknown[]) => unknown>)[c.fn](...a);
    expect(normalize(got), `${c.fn} ${JSON.stringify(c.in).slice(0, 80)}`).toEqual(normalize(c.out));
    n++;
  }
  expect(n).toBeGreaterThan(100);
});

test('ambiguous dates and Arabic digits read as the old page reads them', () => {
  expect(P.dateParts('٠٣/١١/٢٠٢٦')).toEqual({ a: 3, b: 11, y: '2026' });
  expect(P.dateParts('2026/1/3 14:05')).toEqual({ iso: '2026-01-03' });
  expect(P.numVal('1٬234.5')).toBe(1234.5);
  expect(P.numVal('1 234')).toBe(1234);
  expect(P.numVal('')).toBeNaN();
  expect(P.realDate('2026-02-30')).toBe(false);
});
