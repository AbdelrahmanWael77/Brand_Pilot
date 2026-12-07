import { test, expect } from 'vitest';
import golden from './golden/brand.json';
import { normalize, goldenEnv, type GoldenCase } from './golden/normalize.ts';
import * as B from './brand.ts';
import { normalizeCompany, type Company, type Finding } from '../state/company.ts';

type Mut = (c: Company, ...rest: never[]) => unknown;
const first = (c: Company) => c.findings[0] as Finding;
/* Calls that change the company: golden in[0] is the company before; out is { ret, after }. */
const mut: Record<string, Mut> = {
  brandLogos: (c) => B.brandLogos(c),
  applyBrand: (c) => B.applyBrand(c, first(c)),
  /* the old brandOk(c,f,true) returns true/false; the port returns null (ok) or the refusal key */
  brandOk: (c) => B.brandOk(c, first(c)) === null,
  brandAdd: (c, r, u) => B.brandAdd(c, r, u),
  deEntCo: (c) => B.deEntCo(c),
  mediaOf: (c) => B.mediaOf(c),
  logoUsed: (c) => ['m1', 'm2', 'm3', 'm4'].map((id) => B.logoUsed(c, id)),
  lmeta: (c) => B.lmeta(c, 'm1'),
  bInUse: (c) => c.findings.map((f) => B.bInUse(c, f)),
};

test('brand logic matches the old page (golden)', () => {
  for (const g of golden as GoldenCase[]) {
    if (g.fn === 'newCompany') continue;
    if (g.fn === 'brandFont') {
      expect(B.brandFont(g.in[0] as string), `brandFont(${g.in[0]})`).toEqual(g.out);
      continue;
    }
    const [c0, ...rest] = g.in as [Company, ...never[]];
    const c = structuredClone(c0);
    const ret = goldenEnv(() => mut[g.fn](c, ...rest));
    expect(normalize({ ret, after: c }), `${g.fn} on ${JSON.stringify(c0).slice(0, 80)}`).toEqual(normalize(g.out));
  }
});

test('brandOk names why a finding cannot be approved', () => {
  const c = normalizeCompany({ findings: [{ id: 'f', web: 'brand', brandKind: 'colors', colors: [] }] });
  expect(B.brandOk(c, first(c))).toBe('colors_empty');
  expect(B.BRAND_ERR.colors_empty[0]).toBe('Keep at least one brand colour, or reject this finding.');
});

test('bTouch marks the finding edited, records a set colour and applies an approved finding in use', () => {
  const c = normalizeCompany({ findings: [{ id: 'f1', cat: 'brandid', web: 'brand', brandKind: 'colors', colors: ['#AA0000'], status: 'approved' }], brand: { colors: [], from: { colors: 'f1' } } });
  const f = first(c);
  B.bTouch(c, f, '#AA0000');
  expect(f).toMatchObject({ edited: true, text: 'Brand colours: #AA0000', evs: [{ hex: '#AA0000', from: 'set by you' }] });
  expect(c.brand.colors[0]).toBe('#AA0000');
  expect(c.kdirty).toBe(true);
});
