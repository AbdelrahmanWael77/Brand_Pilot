import { test, expect, vi } from 'vitest';
import golden from './golden/home.json';
import { normalize, goldenEnv, type GoldenCase } from './golden/normalize.ts';
import { normalizeCompany } from '../state/company.ts';
import { loadFixtures } from './fixtures.ts';
import { pick } from '../i18n/lang.ts';

vi.mock('../api/endpoints.ts', () => ({ postTrack: vi.fn(async () => ({ step: {} })) }));
const ep = await import('../api/endpoints.ts');
const { mkTask, trackStep } = await import('./tasks.ts');

test('mkTask matches the old page (golden)', () => {
  for (const g of (golden as GoldenCase[]).filter((x) => x.fn === 'mkTask')) {
    const [lang, kind, o] = g.in as ['en' | 'ar', string, { title: string }];
    const L = (en: string, ar?: string) => pick(lang, en, ar);
    const got = goldenEnv(() => {
      const c = normalizeCompany(kind === 'fixtures' ? { id: 'c1', demo: 'flownest' } : { id: 'c1' });
      if (kind === 'fixtures') loadFixtures(c, 'base', null, null, L);
      return c;
    });
    /* the old case reseeded after loading the fixtures */
    const c2 = goldenEnv(() => { mkTask(got, o); return got; });
    expect(normalize({ tasks: c2.tasks, activity: c2.activity.slice(0, 1) })).toEqual(normalize(g.out));
  }
});

test('trackStep posts the step with the period and ignores errors', async () => {
  await trackStep('c1', 'mobile-gap', 'task', 't1', '28');
  expect(ep.postTrack).toHaveBeenCalledWith('c1', { recId: 'mobile-gap', kind: 'task', ref: 't1', range: '28' });
  vi.mocked(ep.postTrack).mockRejectedValueOnce(new Error('down'));
  await expect(trackStep('c1', 'x', 'campaign', 'k', '7')).resolves.toBeUndefined();
});
