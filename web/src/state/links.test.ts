import { test, expect, vi, beforeEach } from 'vitest';

vi.mock('../api/endpoints.ts', () => ({
  metaInfo: vi.fn(async () => ({ configured: true, connected: false })),
  googleInfo: vi.fn(async () => { throw new Error('down'); }),
  canvaInfo: vi.fn(async () => ({ configured: false, connected: false })),
  googleOptions: vi.fn(async (_id: string, prop?: string) => (prop ? { properties: [], sites: [], keyEvents: ['generate_lead'] } : { properties: [{ id: 'properties/1', name: 'Site' }], sites: [{ url: 'https://x/' }] })),
}));
const ep = await import('../api/endpoints.ts');
const { useLinks, linkInfo, googleOpts, resetLinks } = await import('./links.ts');
const { oauthReturn } = await import('../shell/oauthReturn.ts');
const { useToasts } = await import('../ui/toast.ts');

const flush = () => new Promise((r) => setTimeout(r, 0));
beforeEach(() => { resetLinks(); vi.clearAllMocks(); useToasts.setState({ list: [] }); });

test('linkInfo fetches once per company and caches it', async () => {
  expect(linkInfo('meta', 'c1')).toBeNull(); // loading
  expect(linkInfo('meta', 'c1')).toBeNull();
  await flush();
  expect(linkInfo('meta', 'c1')).toEqual({ configured: true, connected: false });
  expect(ep.metaInfo).toHaveBeenCalledTimes(1);
  linkInfo('meta', 'c2');
  expect(ep.metaInfo).toHaveBeenCalledTimes(2);
});

test('an info request that fails reads as not configured, with err', async () => {
  linkInfo('google', 'c1');
  await flush();
  expect(useLinks.getState().google.c1).toEqual({ configured: false, connected: false, err: true });
});

test('googleOpts loads the account options, then a property\'s key events once', async () => {
  expect(googleOpts('c1', null).st).toBe('load');
  await flush();
  expect(googleOpts('c1', 'properties/1')).toMatchObject({ st: 'ok', properties: [{ id: 'properties/1' }], sites: [{ url: 'https://x/' }], ev: { 'properties/1': null } });
  await flush();
  expect(useLinks.getState().gopt.c1.ev['properties/1']).toEqual(['generate_lead']);
  googleOpts('c1', 'properties/1');
  expect(ep.googleOptions).toHaveBeenCalledTimes(2);
});

test('oauthReturn shows the old toast, clears the query and forgets the cached status', async () => {
  linkInfo('meta', 'c1');
  await flush();
  history.replaceState(null, '', '/app/integ?meta=connected#x');
  sessionStorage.setItem('cvBack', 'integ');
  expect(oauthReturn((en) => en)).toBe(true);
  expect(location.pathname + location.search + location.hash).toBe('/app/integ#x');
  expect(useToasts.getState().list[0]).toMatchObject({ text: 'Meta connected. Press “Sync last 90 days” to bring in your posts.', kind: 'ok' });
  expect(useLinks.getState().meta).toEqual({});
  history.replaceState(null, '', '/app/integ?canva=denied');
  oauthReturn((en, ar) => ar || en);
  expect(useToasts.getState().list[1]).toMatchObject({ text: 'أُلغي الاتصال بـ Canva. لم يتم أي اتصال.', kind: '' });
  expect(sessionStorage.getItem('cvBack')).toBeNull();
  history.replaceState(null, '', '/app/integ');
  expect(oauthReturn((en) => en)).toBe(false);
});
