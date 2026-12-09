import { test, expect } from 'vitest';
import golden from './golden/portfolio.json';
import { normalize, type GoldenCase } from './golden/normalize.ts';
import { normalizeCompany } from '../state/company.ts';
import { portfolio } from './portfolio.ts';

test('portfolio matches the old page (golden)', () => {
  for (const g of golden as GoldenCase[]) {
    const P = portfolio(normalizeCompany(structuredClone(g.in[0]) as Record<string, unknown>));
    const got = { pr: P.pr.map((p) => ({ ...p, f: p.f.id })), ind: P.ind.map((i) => ({ n: i.n, c: i.c, rs: i.rs.map((p) => p.f.id) })), svc: P.svc.map((i) => ({ n: i.n, c: i.c, rs: i.rs.map((p) => p.f.id) })), noOut: P.noOut.map((p) => p.f.id), last: P.last };
    expect(normalize(got)).toEqual(normalize(g.out));
  }
});
