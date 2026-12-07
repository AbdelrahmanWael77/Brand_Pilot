import { test, expect } from 'vitest';
import golden from './golden/sources.json';
import { normalize, goldenEnv, type GoldenCase } from './golden/normalize.ts';
import { addSource, addText, applyDemo, fileKind, textKind, cur } from './sources.ts';
import { pdfLine, pdfText } from './pdf.ts';
import type { Company } from '../state/company.ts';

test('sources helpers match the old page (golden)', () => {
  for (const g of (golden as GoldenCase[]).filter((x) => x.fn !== 'DEMO')) {
    if (g.fn === 'pdfLine') {
      expect(pdfLine(g.in[0] as string), `pdfLine ${g.in[0]}`).toBe(g.out);
      continue;
    }
    const [c0, ...args] = g.in as [Company, ...unknown[]];
    const c = structuredClone(c0);
    const ret = goldenEnv(() => {
      if (g.fn === 'addSource') return addSource(c, args[0] as string, args[1] as string, args[2] as string | null, args[3] as boolean | undefined);
      if (g.fn === 'addText') return addText(c, args[0] as string, args[1] as string, args[2] as string).ok;
      if (g.fn === 'applyDemo') return applyDemo(c);
      throw new Error(g.fn);
    });
    expect(normalize({ ret: g.fn === 'applyDemo' ? undefined : ret, after: c }), g.fn).toEqual(normalize(g.out));
  }
});

test('addText says why nothing was added, and when a long text was cut', () => {
  const c = { sources: [] } as unknown as Company;
  expect(addText(c, 'Blank', 'document', '  ')).toEqual({ ok: false, why: 'empty' });
  expect(addText(c, 'Bin', 'document', '\u0001\u0002ab')).toEqual({ ok: false, why: 'binary' });
  const r = addText(c, 'Long', 'document', 'x'.repeat(210000));
  expect(r).toMatchObject({ ok: true, cut: true });
  expect(c.sources[0]).toMatchObject({ cut: true });
  expect(String(c.sources[0].text)).toHaveLength(200000);
});

test('file kinds follow the old upload rules', () => {
  expect(['a.png', 'b.JPG', 'c.svg', 'd.webp', 'e.jpeg'].map(fileKind)).toEqual(['image', 'image', 'image', 'image', 'image']);
  expect(['a.txt', 'b.md'].map(fileKind)).toEqual(['text', 'text']);
  expect(['a.html', 'b.htm'].map(fileKind)).toEqual(['html', 'html']);
  expect(fileKind('a.pdf')).toBe('pdf');
  expect(['a.csv', 'b.json', 'c.xls', 'd.xlsx'].map(fileKind)).toEqual(['data', 'data', 'data', 'data']);
  expect(fileKind('a.docx')).toBe('other');
  expect(textKind('page.html')).toBe('website');
  expect(textKind('Company profile.txt')).toBe('portfolio');
  expect(textKind('notes.md')).toBe('document');
  expect(cur({ currency: 'usd' } as unknown as Company)).toBe('EGP');
  expect(cur({ currency: 'USD' } as unknown as Company)).toBe('USD');
});

test('PDF headings: larger short lines become ## headings, the tallest on page 1 the # title', () => {
  const text = pdfText([
    [{ t: 'Nile Clinics', h: 24 }, { t: 'About us', h: 14 }, { t: 'We run family clinics in Cairo since 2009 and more text here.', h: 10 }, { t: 'Open daily.', h: 10 }],
    [{ t: 'Services', h: 14 }, { t: 'Dental care for children and adults.', h: 10 }],
  ]);
  expect(text).toBe('# Nile Clinics\n## About us\nWe run family clinics in Cairo since 2009 and more text here.\nOpen daily.\n\n## Services\nDental care for children and adults.');
});

test('a source without a title gets the fallback title given by the caller (Arabic when the page is Arabic)', () => {
  const c = { sources: [] } as unknown as Company;
  const r = addText(c, '  ', 'document', 'نص', 'المصدر');
  expect(r.ok && r.source.title).toBe('المصدر');
});
