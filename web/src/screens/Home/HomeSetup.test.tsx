import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { normalizeCompany, type Company } from '../../state/company.ts';

vi.mock('../../api/endpoints.ts', () => ({
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), listCompanies: vi.fn(), createCompany: vi.fn(), getState: vi.fn(),
  putState: vi.fn(async () => ({ ok: true, updatedAt: 't' })), getConfig: vi.fn(async () => ({ demo: false })),
  listFacts: vi.fn(async () => ({ facts: [], tracked: false })), sendDecisions: vi.fn(async () => ({ results: [] })), demoExpire: vi.fn(),
  getAudit: vi.fn(async () => ({ items: [] })), postTrack: vi.fn(),
  aiStatus: vi.fn(async () => ({ configured: false })), extractFacts: vi.fn(),
  websitePages: vi.fn(), fetchUrl: vi.fn(), websiteBrand: vi.fn(async () => ({ code: 'x', wait: 0 })),
  metaInfo: vi.fn(async () => ({ configured: false, connected: false })), googleInfo: vi.fn(async () => ({ configured: false, connected: false })), canvaInfo: vi.fn(async () => ({ configured: false, connected: false })),
}));
const ep = await import('../../api/endpoints.ts');
const { useApp } = await import('../../state/store.ts');
const { useWork } = await import('../../state/work.ts');
const { useRecs } = await import('../../state/recs.ts');
const { useToasts } = await import('../../ui/toast.ts');
const { default: App } = await import('../../App.tsx');

function ready(c: Company, extra = {}) {
  useApp.setState({ boot: 'ready', lang: 'en', user: { id: 'u1', email: 'a@b.co' }, companies: { [c.id]: c }, order: [c.id], active: c.id, notice: null, facts: {}, demo: false, saved: { [c.id]: 'v1' }, range: '28', ...extra });
}
const show = () => render(<MemoryRouter initialEntries={['/']}><App /></MemoryRouter>);
const co = () => useApp.getState().companies.c1;
const toasts = () => useToasts.getState().list.map((t) => t.text);
const DOC = '# Nile Clinics\n## About us\nNile Clinics runs three family clinics in Cairo since 2009.\n## Our services\nDental care for children and adults.';
const initial = useApp.getState();
const initialWork = useWork.getState();
beforeEach(() => { useApp.setState(initial, true); useWork.setState(initialWork, true); useRecs.setState({ e: {} }); useToasts.setState({ list: [] }); });
afterEach(() => vi.useRealTimers());

test('a new company sees the start state with the company name field', () => {
  ready(normalizeCompany({ id: 'c1', name: 'My company' }));
  show();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Let’s get to know your business');
  expect(screen.getByLabelText(/Company name/)).toBeInTheDocument();
  expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['1 · BrandPilot reads', '2 · You approve', '3 · Everything builds on it']);
});

test('the name field is not shown once the company has its own name; a name alone is saved', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'My company' }));
  show();
  await userEvent.type(screen.getByLabelText(/Company name/), 'Nile Clinics');
  await userEvent.click(screen.getByRole('button', { name: /Read my website/ }));
  expect(co().name).toBe('Nile Clinics');
  expect(toasts()).toContain('Paste your website address or some text first — or add files.');
  expect(screen.queryByLabelText(/Company name/)).toBeNull();
});

test('pasting text shows the five reading steps, then the findings view', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await userEvent.click(screen.getByLabelText('Your website — or any text about your business'));
  await userEvent.paste(DOC);
  await userEvent.click(screen.getByRole('button', { name: /Add this text/ }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Reading your materials…' }, { timeout: 3000 })).toBeInTheDocument();
  expect(document.querySelectorAll('ul.prog li')).toHaveLength(5);
  expect(await screen.findByRole('heading', { level: 1, name: 'Here is what BrandPilot found' }, { timeout: 5000 })).toBeInTheDocument();
  expect(screen.getByText(/^1 sources read · \d+ statements found\./)).toBeInTheDocument();
});

test('Approve N source-stated facts approves them and Home leaves setup', async () => {
  const c = normalizeCompany({ id: 'c1', name: 'Nile', sources: [{ id: 's1', title: 'Profile', kind: 'document', text: DOC, an: 1 }] });
  ready(c);
  const { extract } = await import('../../lib/extract.ts');
  act(() => useApp.getState().updateCompany('c1', (x) => { extract(x); }));
  show();
  const btn = await screen.findByRole('button', { name: /^Approve \d+ source-stated facts$/ });
  await userEvent.click(btn);
  /* some found statements need a decision: the old dialog asks first */
  const all = screen.queryByRole('button', { name: /^Approve all/ });
  if (all) await userEvent.click(all);
  await waitFor(() => expect(co().findings.some((f) => f.status === 'approved')).toBe(true));
  expect(await screen.findByRole('heading', { level: 2, name: 'Ask about your marketing' })).toBeInTheDocument();
});

test('pasting a website names the company from its title and shows the reading tracker', async () => {
  vi.mocked(ep.websitePages).mockResolvedValue({ r: { url: 'https://nile.example/', title: 'Nile Clinics — Family care in Cairo', text: 'We run clinics.', links: [] } });
  ready(normalizeCompany({ id: 'c1', name: 'My company' }));
  show();
  await userEvent.click(screen.getByLabelText('Your website — or any text about your business'));
  await userEvent.paste('nile.example');
  await userEvent.click(screen.getByRole('button', { name: /Read my website/ }));
  await waitFor(() => expect(co().name).toBe('Nile Clinics'));
  expect(toasts()).toContain('Company name set to “Nile Clinics” from the website. You can change it in Company sources.');
  expect(co().sources).toHaveLength(1); // the first page was read (it gives no facts, so Home is back at the start)
  expect(co().website).toBe('https://nile.example');
});

test('Arabic', () => {
  ready(normalizeCompany({ id: 'c1', name: 'My company' }), { lang: 'ar' });
  show();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('لنتعرّف على نشاطك');
});
