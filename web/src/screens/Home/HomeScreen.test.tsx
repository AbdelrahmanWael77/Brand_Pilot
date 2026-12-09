import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { renderToStaticMarkup } from 'react-dom/server';
import { test, expect, vi, beforeEach } from 'vitest';
import golden from '../../lib/golden/homeView.json';
import type { GoldenCase } from '../../lib/golden/normalize.ts';
import { pick, type Range } from '../../i18n/lang.ts';
import { shape } from '../../test/domShape.ts';
import { normalizeCompany, type Company } from '../../state/company.ts';
import { ASKQ, stepOf } from '../../lib/home.ts';
import type { AuditItem } from '../../ui/Evidence.tsx';

vi.mock('../../api/endpoints.ts', () => ({
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), listCompanies: vi.fn(), createCompany: vi.fn(), getState: vi.fn(),
  putState: vi.fn(async () => ({ ok: true, updatedAt: 't' })), getConfig: vi.fn(async () => ({ demo: false })),
  listFacts: vi.fn(async () => ({ facts: [], tracked: false })), sendDecisions: vi.fn(async () => ({ results: [] })), demoExpire: vi.fn(),
  getAudit: vi.fn(), postTrack: vi.fn(async () => ({ step: {} })),
  metaInfo: vi.fn(async () => ({ configured: false, connected: false })), googleInfo: vi.fn(async () => ({ configured: false, connected: false })), canvaInfo: vi.fn(async () => ({ configured: false, connected: false })),
}));
const ep = await import('../../api/endpoints.ts');
const { useApp } = await import('../../state/store.ts');
const { useRecs } = await import('../../state/recs.ts');
const { useToasts } = await import('../../ui/toast.ts');
const { HomeNormal } = await import('./HomeNormal.tsx');
const { loadFixtures } = await import('../../lib/fixtures.ts');
const { default: App } = await import('../../App.tsx');

const G = golden as GoldenCase[];
const noop = { go() {}, range() {}, task() {}, campaign() {}, openCampaign() {}, ask() {} };

test('Home matches the old page in structure and text (golden)', () => {
  for (const g of G.filter((x) => x.fn === 'homeHTML')) {
    const [name, lang, range, c0, recs] = g.in as [string, 'en' | 'ar', Range, Company, AuditItem[] | 'loading'];
    const out = g.out as { html: string; hour: number };
    const c = normalizeCompany(structuredClone(c0) as unknown as Record<string, unknown>);
    const view = recs === 'loading'
      ? { items: [], all: [], ok: false, loading: true, err: false, period: null }
      : { items: recs.filter((x) => !x.rule), all: recs, ok: true, loading: false, err: false, period: null };
    const L = (en: string, ar?: string) => pick(lang, en, ar);
    const html = renderToStaticMarkup(<HomeNormal c={c} recs={view} L={L} lang={lang} range={range} hour={out.hour} acts={noop} />);
    expect(shape(html), name).toBe(shape(out.html));
  }
});

test('stepOf and the suggested questions match the old page (golden)', () => {
  for (const g of G.filter((x) => x.fn === 'stepOf')) expect(stepOf(g.in[0] as AuditItem)).toBe(g.out);
  for (const g of G.filter((x) => x.fn === 'ASKQ')) expect(ASKQ((en, ar) => pick(g.in[0] as 'en' | 'ar', en, ar))).toEqual(g.out);
});

/* ---- behaviour through the app ---- */
const item = (id: string, o: Partial<AuditItem> = {}): AuditItem => ({ id, kind: 'weak', title: 'Fix the mobile enquiry path', why: 'w', action: 'Shorten the form', ev: ['Mobile 0.4%'], metric: 'Mobile enquiry rate', obj: 'More enquiries', need: 'n', v: 1, e: 1, f: 1, u: 1, ...o });
function Where() { const l = useLocation(); return <p data-testid="where">{l.pathname + l.search}</p>; }
function ready(c: Company, extra = {}) {
  useApp.setState({ boot: 'ready', lang: 'en', user: { id: 'u1', email: 'a@b.co' }, companies: { [c.id]: c }, order: [c.id], active: c.id, notice: null, facts: {}, demo: false, saved: { [c.id]: 'v1' }, range: '28', ...extra });
}
const show = (path = '/') => render(<MemoryRouter initialEntries={[path]}><App /><Routes><Route path="*" element={<Where />} /></Routes></MemoryRouter>);
const co = () => useApp.getState().companies.c1;
const withData = () => { const c = normalizeCompany({ id: 'c1', name: 'FlowNest', demo: 'flownest', findings: [{ id: 'f1', cat: 'services', text: 'x', status: 'approved' }] }); loadFixtures(c, 'base', null, null, (e) => e); return c; };
const initial = useApp.getState();
beforeEach(() => {
  useApp.setState(initial, true);
  useRecs.setState({ e: {} });
  useToasts.setState({ list: [] });
  vi.mocked(ep.getAudit).mockReset().mockResolvedValue({ items: [item('mobile-gap')] });
  vi.mocked(ep.postTrack).mockClear();
});

test('Home shows the next step from the audit and adds it to my tasks', async () => {
  ready(withData());
  show();
  expect(await screen.findByRole('heading', { level: 2, name: 'Fix the mobile enquiry path' })).toBeInTheDocument();
  expect(ep.getAudit).toHaveBeenCalledWith('c1', '28', 'en');
  await userEvent.click(screen.getByRole('button', { name: 'Add to my tasks' }));
  expect(co().tasks[0]).toMatchObject({ rec: 'mobile-gap', title: 'Fix the mobile enquiry path', status: 'accepted' });
  expect(ep.postTrack).toHaveBeenCalledWith('c1', { recId: 'mobile-gap', kind: 'task', ref: (co().tasks[0] as { id: string }).id, range: '28' });
  expect(useToasts.getState().list.map((t) => t.text)).toContain('Added to your tasks (Next steps → My tasks).');
  expect(screen.getByRole('button', { name: 'Open my tasks' })).toBeInTheDocument();
});

test('the button is Open the campaign when one exists for that recommendation', async () => {
  const c = withData();
  (c.campaigns as unknown[]).push({ id: 'k1', rec: 'seg-best', name: 'x', assets: [] });
  vi.mocked(ep.getAudit).mockResolvedValue({ items: [item('seg-best', { make: 'campaign' })] });
  ready(c);
  show();
  await userEvent.click(await screen.findByRole('button', { name: 'Open the campaign' }));
  expect(screen.getByTestId('where')).toHaveTextContent('/studio?camp=k1');
});

test('Create campaign opens the studio with the recommendation', async () => {
  vi.mocked(ep.getAudit).mockResolvedValue({ items: [item('seg-best', { make: 'campaign' })] });
  ready(withData());
  show();
  await userEvent.click(await screen.findByRole('button', { name: 'Create campaign' }));
  expect(screen.getByTestId('where')).toHaveTextContent('/studio?rec=seg-best');
});

test('key numbers show the change against the previous period; changing the period refetches', async () => {
  ready(withData());
  show();
  await screen.findByRole('heading', { level: 2, name: 'Fix the mobile enquiry path' });
  expect(document.querySelectorAll('.h7-st')).toHaveLength(3);
  expect(screen.getByText('Compared with the 28 days before')).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText('Period'), '7');
  await waitFor(() => expect(ep.getAudit).toHaveBeenLastCalledWith('c1', '7', 'en'));
  expect(screen.getByText(/^In the last 7 days,/)).toBeInTheDocument();
  expect(useApp.getState().range).toBe('7');
});

test('the ask box and the pills open the Director with the question', async () => {
  ready(withData());
  show();
  await userEvent.type(screen.getByRole('textbox', { name: 'Ask about your marketing' }), 'Why so quiet?');
  await userEvent.click(document.querySelector('.h7-box button') as HTMLElement);
  expect(screen.getByTestId('where')).toHaveTextContent('/director?q=Why%20so%20quiet%3F');
});

test('loading and empty states', async () => {
  let done!: (v: unknown) => void;
  vi.mocked(ep.getAudit).mockReturnValue(new Promise((r) => { done = r; }) as never);
  ready(normalizeCompany({ id: 'c1', name: 'Nile', findings: [{ id: 'f1', cat: 'services', text: 'x', status: 'approved' }] }));
  show();
  expect(document.querySelector('.h7-next [role=status]')).toHaveTextContent('Working out your next step…');
  done({ items: [] });
  expect(await screen.findByRole('heading', { level: 2, name: 'Add a source to get your first next step.' })).toBeInTheDocument();
  expect(screen.getByText('No results yet. Add your first export.')).toBeInTheDocument();
});

test('visiting Results from Home records visits.analytics, not the screen you land on', async () => {
  ready(withData());
  show();
  await screen.findByRole('heading', { level: 2, name: 'Fix the mobile enquiry path' });
  expect((co().visits as Record<string, number> | undefined)?.dash).toBeUndefined();
  await userEvent.click(screen.getByRole('button', { name: /All numbers/ }));
  await waitFor(() => expect((co().visits as Record<string, number>).analytics).toBe(1));
});

test('Arabic', async () => {
  ready(withData(), { lang: 'ar' });
  show();
  expect(await screen.findByRole('heading', { level: 2, name: 'اسأل عن تسويقك' })).toBeInTheDocument();
  expect(ep.getAudit).toHaveBeenCalledWith('c1', '28', 'ar');
});
