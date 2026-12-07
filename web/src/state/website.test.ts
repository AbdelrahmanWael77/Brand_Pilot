import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { normalizeCompany } from './company.ts';

const ep = {
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), listCompanies: vi.fn(), createCompany: vi.fn(), getState: vi.fn(), getConfig: vi.fn(),
  putState: vi.fn(async () => ({ ok: true, updatedAt: 't' })), listFacts: vi.fn(() => new Promise(() => {})), sendDecisions: vi.fn(), demoExpire: vi.fn(),
  websitePages: vi.fn(), fetchUrl: vi.fn(), websiteBrand: vi.fn(),
};
vi.mock('../api/endpoints.ts', () => ep);
vi.mock('../lib/logoPrep.ts', async (orig) => ({
  ...(await orig<object>()),
  logoPrep: vi.fn(async (d: string) => ({ png: d, meas: { lum: 0.2, tone: 'dark', box: false } })),
}));
const { useApp } = await import('./store.ts');
const { useWork } = await import('./work.ts');
const { useToasts } = await import('../ui/toast.ts');
const W = await import('./website.ts');

const page = (url: string, text = 'About us. We run clinics in Cairo since 2009.') => ({ r: { url, title: 'Page ' + url.split('/').pop(), text } });
const initial = useApp.getState(), work0 = useWork.getState();
beforeEach(() => {
  Object.values(ep).forEach((f) => f.mockReset());
  ep.putState.mockResolvedValue({ ok: true, updatedAt: 't' });
  ep.listFacts.mockReturnValue(new Promise(() => {}));
  ep.websiteBrand.mockResolvedValue({ r: { url: 'https://nile.example/', colors: [], fonts: [], logos: [], notes: [] } });
  useApp.setState(initial, true);
  useWork.setState(work0, true);
  useToasts.setState({ list: [] });
  const a = normalizeCompany({ id: 'a', name: 'A', website: 'https://nile.example' }), b = normalizeCompany({ id: 'b', name: 'B' });
  useApp.setState({ boot: 'ready', lang: 'en', user: { id: 'u', email: 'u@x.co' }, companies: { a, b }, order: ['a', 'b'], active: 'a', facts: {}, demo: false });
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());
const co = (id = 'a') => useApp.getState().companies[id];
const toasts = () => useToasts.getState().list.map((t) => t.text);

test('scan adds the first page and offers the links to pick', async () => {
  ep.websitePages.mockResolvedValue({ r: { url: 'https://nile.example/', title: 'Nile Clinics', text: 'We run family clinics in Cairo.', links: [{ url: 'https://nile.example/about', label: 'About' }, { url: 'https://nile.example/pricing', label: 'Pricing' }, { url: 'https://nile.example/about', label: 'dup' }], chosen: ['https://nile.example/about'], chosenBy: 'rules' } });
  await W.scan('a', 'https://nile.example');
  expect(co().sources).toHaveLength(1);
  expect(co().sources[0]).toMatchObject({ title: 'Nile Clinics — https://nile.example/', kind: 'website', url: 'https://nile.example/' });
  const site = useWork.getState().site!;
  expect(site).toMatchObject({ cid: 'a', st: 'pick', by: 'rules', sel: ['https://nile.example/about'] });
  expect(site.links.map((l) => l.url)).toEqual(['https://nile.example/about', 'https://nile.example/pricing']);
  expect(ep.websiteBrand).not.toHaveBeenCalled();
});

test('pages are read 4 at a time and duplicates are skipped', async () => {
  const links = Array.from({ length: 6 }, (_, i) => ({ url: `https://nile.example/p${i}`, label: 'P' + i }));
  ep.websitePages.mockResolvedValue({ r: { url: 'https://nile.example/', title: 'Home', text: 'Home text here', links, chosen: [] } });
  await W.scan('a', 'https://nile.example');
  let inFlight = 0, max = 0;
  ep.fetchUrl.mockImplementation(async (_id: string, url: string) => {
    inFlight++; max = Math.max(max, inFlight);
    await new Promise((r) => setTimeout(r, 10));
    inFlight--;
    return url.endsWith('p5') ? page('https://nile.example/') : page(url);
  });
  W.readAll('a');
  await vi.advanceTimersByTimeAsync(100);
  expect(max).toBe(4);
  const site = useWork.getState().site!;
  expect(site).toMatchObject({ st: 'done', n: 6, ok: 5, dup: 1 });
  expect(co().sources).toHaveLength(6);
  expect(ep.websiteBrand).toHaveBeenCalledOnce();
});

test('a 429 pauses for Retry-After (clamped 5–900 s) and then continues', async () => {
  ep.websitePages.mockResolvedValue({ r: { url: 'https://nile.example/', title: 'Home', text: 'Home text here', links: [{ url: 'https://nile.example/a', label: 'A' }], chosen: ['https://nile.example/a'] } });
  await W.scan('a', 'https://nile.example');
  ep.fetchUrl.mockResolvedValueOnce({ code: 'too_many_attempts', wait: 1 }).mockResolvedValue(page('https://nile.example/a'));
  W.readSelected('a');
  await vi.advanceTimersByTimeAsync(0);
  expect(useWork.getState().site!.until).toBeGreaterThan(Date.now() + 4000);
  await vi.advanceTimersByTimeAsync(4999);
  expect(ep.fetchUrl).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(10);
  expect(ep.fetchUrl).toHaveBeenCalledTimes(2);
  expect(useWork.getState().site).toMatchObject({ st: 'done', ok: 1, until: 0 });
});

test('results go to the company that started the read after a company switch', async () => {
  ep.websitePages.mockResolvedValue({ r: { url: 'https://nile.example/', title: 'Home', text: 'Home text here', links: [{ url: 'https://nile.example/a', label: 'A' }], chosen: ['https://nile.example/a'] } });
  await W.scan('a', 'https://nile.example');
  ep.fetchUrl.mockImplementation(async (_id: string, url: string) => { await new Promise((r) => setTimeout(r, 50)); return page(url); });
  W.readSelected('a');
  useApp.getState().setActive('b');
  await vi.advanceTimersByTimeAsync(100);
  expect(co('a').sources).toHaveLength(2);
  expect(co('b').sources).toHaveLength(0);
  expect(ep.fetchUrl.mock.calls[0][0]).toBe('a');
});

test('the brand scan adds pending colour, font and logo findings', async () => {
  ep.websiteBrand.mockResolvedValue({ r: { url: 'https://nile.example/', colors: [{ hex: '#1F4FD6', from: '.btn' }], neutrals: [], fonts: [{ family: 'Inter', role: 'body', from: 'body' }], logos: [{ dataUrl: 'data:image/png;base64,iVBORw0KGgo=', url: 'https://nile.example/logo.png', from: 'header img' }], notes: [{ code: 'no_fonts' }] } });
  await W.brandScan('a', 'https://nile.example');
  const kinds = co().findings.map((f) => [f.brandKind, f.status]);
  expect(kinds).toEqual([['colors', 'pending'], ['font', 'pending'], ['logo', 'pending']]);
  expect(co().media.filter((m) => m.logo)).toHaveLength(1);
  expect(useWork.getState().brandNotes).toEqual({ cid: 'a', notes: ['No font was found on the website.'] });
  expect(toasts()).toContain('3 brand identity finding(s) found on your website — review them in Company info.');
  expect(useWork.getState().brandBusy).toBeNull();
});

test('a blocked or invalid address shows the old error text', async () => {
  ep.websitePages.mockResolvedValue({ code: 'blocked_host', wait: 0 });
  await W.scan('a', 'https://10.0.0.1');
  expect(toasts()).toContain('This address is not a public website, so it was not read. You can save the page as HTML and upload it, or paste its text.');
  expect(useWork.getState().rd).toBeNull();
  expect(co().sources).toHaveLength(0);
});

test('a scan for a company that is no longer open runs its brand scan and fact finding at once (no stranded picker)', async () => {
  ep.websitePages.mockResolvedValue({ r: { url: 'https://nile.example/', title: 'Home', text: 'Home text here', links: [{ url: 'https://nile.example/a', label: 'A' }], chosen: [] } });
  const run = W.scan('a', 'https://nile.example');
  useApp.getState().setActive('b');
  await run;
  expect(useWork.getState().site).toBeNull();
  expect(ep.websiteBrand).toHaveBeenCalledOnce();
});

test('a logo that could not be measured keeps lum null (never "measuring…")', async () => {
  const LP = await import('../lib/logoPrep.ts');
  (LP.logoPrep as unknown as { mockResolvedValueOnce(v: unknown): void }).mockResolvedValueOnce({ png: 'data:image/png;base64,iVBORw0KGgo=', meas: { lum: null, tone: null, box: false } });
  ep.websiteBrand.mockResolvedValue({ r: { url: 'https://nile.example/', colors: [], fonts: [], logos: [{ dataUrl: 'data:image/png;base64,iVBORw0KGgo=', url: 'https://nile.example/l.png', from: 'img' }], notes: [] } });
  await W.brandScan('a', 'https://nile.example');
  const f = co().findings.find((x) => x.brandKind === 'logo')!;
  expect(f.lum).toBeNull();
  expect(co().media.find((m) => m.id === f.logo)!.lum).toBeNull();
});

test('page labels fall back to the page path, and a page over 200,000 characters says it was cut', async () => {
  ep.websitePages.mockResolvedValue({ r: { url: 'https://nile.example/', title: 'Home', text: 'Home text here', links: [{ url: 'https://nile.example/about-us', label: '' }], chosen: ['https://nile.example/about-us'] } });
  await W.scan('a', 'https://nile.example');
  ep.fetchUrl.mockResolvedValue({ r: { url: 'https://nile.example/about-us', title: 'About', text: 'x'.repeat(210000) } });
  const p = W.readSelected('a');
  await vi.advanceTimersByTimeAsync(0);
  await p;
  expect(toasts()).toContain('About — https://nile.example/about-us: longer than 200,000 characters — only the first 200,000 were kept.');
  ep.fetchUrl.mockResolvedValue({ code: 'timeout', wait: 0 });
  useWork.setState({ site: { ...useWork.getState().site!, st: 'pick', sel: ['https://nile.example/x'], links: [{ url: 'https://nile.example/x', label: '' }] } });
  await W.readSelected('a');
  expect(useWork.getState().site!.fail[0].t).toBe('/x');
});

test('a brand scan asked for while another runs says to try again', async () => {
  useWork.setState({ brandBusy: 'b' });
  await W.brandScan('a', 'https://nile.example');
  expect(toasts()).toContain('The brand identity of a website is still being read — try again in a moment.');
  expect(ep.websiteBrand).not.toHaveBeenCalled();
});
