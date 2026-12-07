import { test, expect } from 'vitest';
import { normalizeCompany, companyName, companyBody, applyDowngrade, type Company } from './company.ts';

test('normalizeCompany fills every default from an empty object', () => {
  const c = normalizeCompany({});
  expect(c.data).toEqual({ meta: [], ga4: [], gsc: [], leads: [] });
  expect(c.brand.colors[0]).toBe('#1D4ED8');
  expect(c.findings).toEqual([]);
  expect(c.socials).toEqual({ facebook: '', instagram: '', linkedin: '' });
  expect(c.activeCamp).toBeNull();
  expect(c.demo).toBeNull();
});

test('normalizeCompany keeps fields it does not know', () => {
  const c = normalizeCompany({ name: 'Nile', series: [{ id: 's1' }], zz: 1 });
  expect(c.name).toBe('Nile');
  expect(c.series).toEqual([{ id: 's1' }]);
  expect(c.zz).toBe(1);
});

test('companyName trims, falls back to Untitled and caps at 120', () => {
  expect(companyName(normalizeCompany({ name: '  Nile  ' }))).toBe('Nile');
  expect(companyName(normalizeCompany({ name: '   ' }))).toBe('Untitled');
  expect(companyName(normalizeCompany({ name: 'x'.repeat(130) }))).toHaveLength(120);
});

test('companyBody is {name, state} and defaults currency to EGP without changing the company', () => {
  const c = normalizeCompany({ name: 'Nile' });
  const b = JSON.parse(companyBody(c));
  expect(Object.keys(b)).toEqual(['name', 'state']);
  expect(b.name).toBe('Nile');
  expect(b.state.currency).toBe('EGP');
  expect(c.currency).toBeUndefined();
  expect(JSON.parse(companyBody(normalizeCompany({ currency: 'USD' }))).state.currency).toBe('USD');
});

test('applyDowngrade returns only approved findings in ids to review', () => {
  const c: Company = normalizeCompany({
    findings: [
      { id: 'a', status: 'approved', primary: true },
      { id: 'b', status: 'pending' },
      { id: 'c', status: 'approved', primary: true },
    ],
  });
  expect(applyDowngrade(c, ['a', 'b'])).toBe(1);
  expect(c.findings[0]).toMatchObject({ status: 'pending', primary: false, needs: true, noEv: true });
  expect(c.findings[1]).toMatchObject({ status: 'pending' });
  expect(c.findings[2]).toMatchObject({ status: 'approved', primary: true });
  expect(c.kdirty).toBe(true);
  const d = normalizeCompany({ findings: [{ id: 'x', status: 'approved' }] });
  expect(applyDowngrade(d, ['y'])).toBe(0);
  expect(d.kdirty).toBe(false);
});

test('normalizeCompany runs the old load migrations (golden newCompany)', async () => {
  const golden = (await import('../lib/golden/brand.json')).default as { fn: string; in: unknown[]; out: unknown }[];
  const { normalize } = await import('../lib/golden/normalize.ts');
  const g = golden.find((x) => x.fn === 'newCompany')!;
  expect(normalize(normalizeCompany(structuredClone(g.in[0]) as Record<string, unknown>))).toEqual(normalize(g.out));
});
