import { test, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { renderToStaticMarkup } from 'react-dom/server';
import golden from '../lib/golden/flow.json';
import type { GoldenCase } from '../lib/golden/normalize.ts';
import { pick } from '../i18n/lang.ts';
import { shape } from '../test/domShape.ts';
import { normalizeCompany, type Company } from './../state/company.ts';

vi.mock('../api/endpoints.ts', () => ({
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), listCompanies: vi.fn(), createCompany: vi.fn(), getState: vi.fn(),
  putState: vi.fn(async () => ({ ok: true, updatedAt: 't' })), getConfig: vi.fn(async () => ({ demo: false })),
  listFacts: vi.fn(async () => ({ facts: [], tracked: false })), sendDecisions: vi.fn(async () => ({ results: [] })), demoExpire: vi.fn(),
  getAudit: vi.fn(async () => ({ items: [] })), postTrack: vi.fn(), aiStatus: vi.fn(async () => ({})),
  metaInfo: vi.fn(async () => ({ configured: false, connected: false })), googleInfo: vi.fn(async () => ({ configured: false, connected: false })), canvaInfo: vi.fn(async () => ({ configured: false, connected: false })),
}));
const { useApp } = await import('../state/store.ts');
const { GuidePanel } = await import('./Guide.tsx');
const { default: App } = await import('../App.tsx');

test('the Guide panel matches the old page in structure and text (golden)', () => {
  for (const g of (golden as GoldenCase[]).filter((x) => x.fn === 'guideDock')) {
    const [lang, name, view, c0] = g.in as ['en' | 'ar', string, string, Record<string, unknown>];
    const out = g.out as { panel: string };
    const L = (en: string, ar?: string) => pick(lang, en, ar);
    const c = normalizeCompany(structuredClone(c0));
    const demo = /Demo checklist|قائمة العرض التجريبي/.test(out.panel);
    const html = renderToStaticMarkup(<MemoryRouter><GuidePanel c={c} view={view} L={L} demo={demo} onClose={() => {}} /></MemoryRouter>);
    expect(shape(html), `${lang} ${name} ${view}`).toBe(shape(out.panel));
  }
});

const F = (i: number) => ({ id: 'f' + i, cat: 'services', text: 't' + i, status: 'approved', type: 'fact' });
function ready(c: Company, extra = {}) {
  useApp.setState({ boot: 'ready', lang: 'en', user: { id: 'u1', email: 'a@b.co' }, companies: { [c.id]: c }, order: [c.id], active: c.id, notice: null, facts: {}, demo: false, saved: { [c.id]: 'v' }, range: '28', gdOpen: false, ...extra });
}
const show = (p: string) => render(<MemoryRouter initialEntries={[p]}><App /></MemoryRouter>);
const initial = useApp.getState();
beforeEach(() => useApp.setState(initial, true));
const company = () => normalizeCompany({ id: 'c1', name: 'Nile', sources: [{ id: 's1', title: 'x', kind: 'document', text: 'y' }], findings: [1, 2, 3, 4, 5].map(F) });

test('the Guide button toggles the panel, moves focus, and remembers it', async () => {
  ready(company());
  show('/know');
  const fab = screen.getByRole('button', { name: 'Guide' });
  expect(fab).toHaveAttribute('aria-expanded', 'false');
  await userEvent.click(fab);
  expect(screen.getByRole('region', { name: 'Guide' })).toBeInTheDocument();
  expect(useApp.getState().gdOpen).toBe(true);
  expect(document.activeElement?.closest('.gd-p')).not.toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Close the guide' }));
  expect(screen.queryByRole('region', { name: 'Guide' })).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Guide' }));
});

test('the panel shows this screen\'s step, its checklist and the main button', async () => {
  ready(company(), { gdOpen: true });
  show('/integ');
  const p = screen.getByRole('region', { name: 'Guide' });
  expect(p).toHaveTextContent('Step 2 · Set up');
  expect(p).toHaveTextContent('Your data');
  await userEvent.click(screen.getByRole('button', { name: /Import your post results/ }));
  expect(document.querySelector('main')).toHaveAttribute('data-view', 'integ');
});

test('hidden on Settings and on Home during setup', () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }), { gdOpen: true });
  const v = show('/');
  expect(screen.queryByRole('button', { name: 'Guide' })).toBeNull();
  v.unmount();
  ready(company(), { gdOpen: true });
  show('/trust');
  expect(screen.queryAllByRole('button', { name: 'Guide' })).toHaveLength(0);
});

test('the demo checklist shows only in demo mode', () => {
  ready(normalizeCompany({ ...company(), demo: 'flownest' }), { gdOpen: true, demo: true });
  const v = show('/know');
  expect(screen.getByText(/^Demo checklist · \d+ of 15 done$/)).toBeInTheDocument();
  v.unmount();
  ready(normalizeCompany({ ...company(), demo: 'flownest' }), { gdOpen: true, demo: false });
  show('/know');
  expect(screen.queryByText(/^Demo checklist/)).toBeNull();
});

test('a newly finished step is remembered in guideSeen', async () => {
  ready(company(), { gdOpen: true });
  show('/know');
  await vi.waitFor(() => expect(useApp.getState().companies.c1.guideSeen).toMatch(/^[01]{7}$/));
});
