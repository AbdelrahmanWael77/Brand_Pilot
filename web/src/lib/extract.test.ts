import { test, expect } from 'vitest';
import golden from './golden/extract.json';
import { normalize, goldenEnv, type GoldenCase } from './golden/normalize.ts';
import { extract } from './extract.ts';
import type { Company } from '../state/company.ts';

test('the rules engine matches the old page on every case (golden)', () => {
  (golden as GoldenCase[]).forEach((g, i) => {
    const [c0, times] = g.in as [Company, number];
    const c = structuredClone(c0);
    const ret = goldenEnv(() => { let r = 0; for (let k = 0; k < times; k++) r = extract(c); return r; });
    expect(normalize({ ret, after: c }), `case ${i + 1}`).toEqual(normalize(g.out));
  });
});
