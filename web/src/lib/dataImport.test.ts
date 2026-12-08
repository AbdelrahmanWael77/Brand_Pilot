import { test, expect, vi, afterEach } from 'vitest';
import golden from './golden/dataImport.json';
import { normalize, goldenEnv, type GoldenCase } from './golden/normalize.ts';
import { pick } from '../i18n/lang.ts';
import { normalizeCompany, type Company } from '../state/company.ts';
import { importData, importRows, importSheets, wantsTag, ImportError } from './dataImport.ts';
import { readSheets } from './xlsx.ts';
import { FX, fixtureCSV } from './fixtures.ts';
import type { Kind } from './dataParse.ts';

const G = golden as GoldenCase[];
const Lf = (lang: string) => (en: string, ar?: string) => pick(lang as 'en' | 'ar', en, ar);
const co = () => normalizeCompany({ id: 'c1', name: 'Nile' });
type Call = [string, string, string, Kind?];

function runCalls(c: Company, calls: Call[], lang: string) {
  return calls.map(([text, origin, fname, kind]) => {
    try { return { ok: importData(c, text, origin as never, fname, kind, Lf(lang)) }; } catch (e) {
      const x = e as ImportError;
      return { err: x.message, other: x.other, stop: x.stop };
    }
  });
}

afterEach(() => vi.unstubAllGlobals());

test('importData matches the old page on every sample file (golden)', () => {
  let n = 0;
  for (const g of G.filter((x) => x.fn === 'importData')) {
    const [lang, calls, setup, lite] = g.in as [string, Call[], string, boolean];
    const c = co();
    if (setup) c.data.leads = Array.from({ length: 5000 }, () => ({ date: '2026-01-01', status: 'new' }));
    const res = goldenEnv(() => runCalls(c, calls, lang));
    const data = lite ? Object.fromEntries(Object.entries(c.data).map(([k, v]) => [k, v.length])) : c.data;
    expect(normalize({ res, data, imports: c.imports, activity: c.activity }), calls.map((x) => x[2]).join('|')).toEqual(normalize(g.out));
    n++;
  }
  expect(n).toBeGreaterThan(20);
});

test('importing the same file twice is refused and adds no rows', () => {
  const c = co();
  const t = 'date,status\n2026-11-01,new\n2026-11-02,qualified';
  importData(c, t, 'file', 'a.csv', undefined, Lf('en'));
  expect(() => importData(c, t, 'file', 'b.csv', undefined, Lf('en'))).toThrow(/already imported/);
  expect(c.data.leads).toHaveLength(2);
  expect(c.imports).toHaveLength(1);
});

test('a file larger than the room is cut and the record says capped', () => {
  const c = co();
  c.data.leads = Array.from({ length: 4998 }, () => ({ date: '2026-01-01', status: 'new' }));
  const i = importData(c, 'date,status\n2026-11-01,new\n2026-11-02,new\n2026-11-03,new\n2026-11-04,new', 'file', 'x.csv', undefined, Lf('en'));
  expect(i.rows).toBe(2);
  expect(i.capped).toBe(2);
  expect(c.data.leads).toHaveLength(5000);
});

test('wantsTag: a meta import from a file or the Meta sync with an untagged new row', () => {
  const c = co();
  const r = importRows(c, 'date,platform,reach,engagements,theme\n2026-11-01,facebook,1,1,\n2026-11-02,facebook,1,1,offer', 'file', 'a.csv', undefined, Lf('en'));
  expect(wantsTag(r.info.kind, 'file', r.rows)).toBe(true);
  expect(wantsTag(r.info.kind, 'fixture', r.rows)).toBe(false);
  expect(wantsTag('meta', 'meta-api', [{ date: '2026-11-01', theme: 'offer' }])).toBe(false);
  expect(wantsTag('ga4', 'file', [{ date: '2026-11-01' }])).toBe(false);
});

const LI_METRICS = 'Date,Impressions (organic),Impressions (sponsored)\n11/01/2026,10,0';
const LI_ALL = 'notes\nPost title,Post link,Created date,Impressions,Clicks,Likes,Comments,Reposts\nHi,https://lnkd.in/1,11/03/2026,100,4,3,1,0';

test('importSheets tries All posts first and skips a sheet that fails', () => {
  const c = co();
  const r = importSheets(c, 'li.xls', [{ name: 'Metrics', csv: LI_METRICS }, { name: 'All posts', csv: LI_ALL }], Lf('en'));
  expect(r.ok && r.sheet).toBe('All posts');
  expect(r.ok && r.info.fname).toBe('li.xls — All posts');
  expect(c.data.meta).toHaveLength(1);
  const c2 = co();
  const r2 = importSheets(c2, 'li.xls', [{ name: 'Metrics', csv: LI_METRICS }, { name: 'Empty', csv: '  ' }], Lf('en'));
  expect(r2.ok).toBe(false);
  expect(!r2.ok && r2.message).toMatch(/Metrics/);
  expect(importSheets(co(), 'e.xls', [{ name: 'S', csv: '' }], Lf('en'))).toEqual({ ok: false, message: 'the workbook has no data.' });
});

test('importSheets stops at an already-imported sheet', () => {
  const c = co();
  const csv = 'date,status\n2026-11-01,new';
  importData(c, csv, 'file', 'x.xls — A', undefined, Lf('en'));
  const r = importSheets(c, 'x.xls', [{ name: 'A', csv }, { name: 'B', csv: 'date,status\n2026-11-09,new' }], Lf('en'));
  expect(r).toEqual({ ok: false, stop: true, message: 'This file was already imported for this dataset. Nothing was changed.' });
  expect(c.data.leads).toHaveLength(1);
});

test('readSheets refuses a renamed text file and a file over 5 MB', async () => {
  expect(await readSheets(new File(['date,status\n'], 'a.xlsx'))).toEqual({ error: 'not_excel' });
  const big = new File([new Uint8Array(5_000_001)], 'b.xlsx');
  expect(await readSheets(big)).toEqual({ error: 'too_large' });
});

test('readSheets puts All posts first and converts each sheet with the old options', async () => {
  const toCsv = vi.fn((s: string) => 'csv of ' + s);
  vi.stubGlobal('XLSX', { read: vi.fn(() => ({ SheetNames: ['Metrics', 'All posts'], Sheets: { Metrics: 'Metrics', 'All posts': 'All posts' } })), utils: { sheet_to_csv: toCsv } });
  const r = await readSheets(new File([new Uint8Array([0x50, 0x4b, 3, 4])], 'li.xlsx'));
  expect(r).toEqual({ sheets: [{ name: 'All posts', csv: 'csv of All posts' }, { name: 'Metrics', csv: 'csv of Metrics' }], many: true });
  expect(toCsv).toHaveBeenCalledWith('Metrics', { dateNF: 'yyyy-mm-dd', rawNumbers: true, blankrows: false });
});

test('fixtures match the old page (golden)', () => {
  expect(normalize(FX)).toEqual(normalize(G.find((g) => g.fn === 'FX')!.out));
  for (const g of G.filter((x) => x.fn === 'fixtureCSV')) {
    const [co2, ph, slug] = g.in as ['flownest' | 'baytolive', 'base' | 'camp', string];
    expect(fixtureCSV(co2, ph, slug), `${co2} ${ph}`).toEqual(g.out);
  }
});
