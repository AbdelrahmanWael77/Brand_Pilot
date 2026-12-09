import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { readFileSync } from 'node:fs';
import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { normalizeCompany, type Company } from '../../state/company.ts';

vi.mock('../../api/endpoints.ts', () => ({
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), listCompanies: vi.fn(), createCompany: vi.fn(), getState: vi.fn(),
  putState: vi.fn(async () => ({ ok: true, updatedAt: 't' })), getConfig: vi.fn(async () => ({ demo: false })),
  listFacts: vi.fn(async () => ({ facts: [], tracked: false })), sendDecisions: vi.fn(async () => ({ results: [] })), demoExpire: vi.fn(),
  aiStatus: vi.fn(async () => ({ on: false })), extractFacts: vi.fn(),
  metaInfo: vi.fn(async () => ({ configured: false, connected: false })), googleInfo: vi.fn(async () => ({ configured: false, connected: false })), canvaInfo: vi.fn(async () => ({ configured: false, connected: false })),
  googleOptions: vi.fn(), googleSave: vi.fn(), googleStart: vi.fn(), googleSync: vi.fn(), googleOff: vi.fn(), metaStart: vi.fn(), metaSync: vi.fn(), metaOff: vi.fn(), canvaStart: vi.fn(), canvaCheck: vi.fn(), canvaOff: vi.fn(),
}));
vi.mock('../../lib/download.ts', () => ({ download: vi.fn() }));
const { useApp } = await import('../../state/store.ts');
const { useToasts } = await import('../../ui/toast.ts');
const { download } = await import('../../lib/download.ts');
const ep = await import('../../api/endpoints.ts');
const { resetLinks } = await import('../../state/links.ts');
const { default: App } = await import('../../App.tsx');

const ready = (c: Company, extra = {}) =>
  useApp.setState({ boot: 'ready', lang: 'en', user: { id: 'u1', email: 'a@b.co' }, companies: { [c.id]: c }, order: [c.id], active: c.id, notice: null, facts: {}, demo: false, ...extra });
const show = (path = '/integ') => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const co = () => useApp.getState().companies.c1;
const toasts = () => useToasts.getState().list.map((t) => t.text);
const sample = (f: string) => readFileSync('sample-data/' + f, 'utf8');
const card = (name: string) => screen.getByRole('heading', { level: 2, name }).closest('section') as HTMLElement;
const addOn = async (cardName: string, file: File) => {
  const input = within(card(cardName)).getByLabelText('Add a file') as HTMLInputElement;
  await userEvent.upload(input, file);
};
const initial = useApp.getState();
beforeEach(() => { useApp.setState(initial, true); useToasts.setState({ list: [] }); vi.mocked(download).mockClear(); resetLinks(); });
afterEach(() => vi.unstubAllGlobals());

test('six cards in the old order, with Added / Not added yet', () => {
  const c = normalizeCompany({ id: 'c1', name: 'Nile' });
  c.data.leads.push({ date: '2026-11-01', status: 'new' });
  ready(c);
  show();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Data');
  const names = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  expect(names).toEqual(['1 of 6 sources added', 'Google Analytics 4', 'Google Search Console', 'Facebook Pages', 'Instagram', 'Leads / CRM export', 'LinkedIn Pages']);
  expect(within(card('Leads / CRM export')).getByText('Added')).toBeInTheDocument();
  expect(within(card('Google Analytics 4')).getByText('Not added yet')).toBeInTheDocument();
  expect(document.querySelector('main')).toHaveAttribute('data-view', 'integ');
});

test('an empty company sees the first-export band', () => {
  ready(normalizeCompany({ id: 'c1' }));
  show();
  expect(screen.getByRole('heading', { level: 2, name: 'Add your first export to unlock Performance' })).toBeInTheDocument();
});

test('adding the ga4 sample on the GA4 card adds rows and shows Last update', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await addOn('Google Analytics 4', new File([sample('ga4.csv')], 'ga4.csv', { type: 'text/csv' }));
  await waitFor(() => expect(co().data.ga4).toHaveLength(1008));
  expect(toasts()).toContain('1008 rows imported (2026-08-17 → 2026-11-08).');
  expect(within(card('Google Analytics 4')).getByText(/^Last update:/)).toBeInTheDocument();
  expect(within(card('Google Analytics 4')).getByText('Added')).toBeInTheDocument();
});

test('a ga4 file on the Facebook card is moved to GA4 and the toast says so', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await addOn('Facebook Pages', new File([sample('ga4.csv')], 'ga4.csv'));
  await waitFor(() => expect(co().data.ga4).toHaveLength(1008));
  expect(co().data.meta).toHaveLength(0);
  expect(toasts()[0]).toMatch(/^ga4\.csv: this is a Google Analytics 4 — website traffic file, so it was filed there, not under Social posts \(Facebook, Instagram, LinkedIn\)\. 1008 rows imported/);
});

test('a meta file on the Facebook card notes the rows of other platforms', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await addOn('Facebook Pages', new File([sample('meta.csv')], 'meta.csv'));
  await waitFor(() => expect(co().data.meta).toHaveLength(84));
  expect(toasts()[0]).toMatch(/Rows of Instagram in this file were filed under their own platform, not under Facebook\./);
});

test('a file that cannot be imported shows its name and the reason', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await addOn('Leads / CRM export', new File(['a,b\n1,2'], 'x.csv'));
  await waitFor(() => expect(toasts()[0]).toBe('x.csv: Missing required columns: date, status'));
  expect(co().data.leads).toHaveLength(0);
});

test('an Excel file imports through readSheets (SheetJS stubbed)', async () => {
  vi.stubGlobal('XLSX', {
    read: vi.fn(() => ({ SheetNames: ['Sheet1'], Sheets: { Sheet1: 's' } })),
    utils: { sheet_to_csv: vi.fn(() => 'date,status\n2026-11-01,New\n2026-11-02,qualified') },
  });
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await addOn('Leads / CRM export', new File([new Uint8Array([0x50, 0x4b, 3, 4])], 'leads.xlsx'));
  await waitFor(() => expect(co().data.leads).toHaveLength(2));
  expect(toasts()).toContain('leads.xlsx: 2 rows imported as LEADS data.');
  expect(co().imports[0]).toMatchObject({ fname: 'leads.xlsx', origin: 'file' });
});

test('Template downloads the old header and example row', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await userEvent.click(within(card('Instagram')).getByRole('button', { name: 'Template' }));
  expect(download).toHaveBeenCalledWith('brandpilot-instagram-template.csv', 'date,platform,post_id,theme,language,reach,impressions,engagements,link_clicks,spend,campaign\n2026-11-01,instagram,p1,image,how-to tips,ar,1800,2200,64,21,,\n', 'text/csv');
  await userEvent.click(within(card('Google Search Console')).getByRole('button', { name: 'Template' }));
  expect(download).toHaveBeenLastCalledWith('brandpilot-gsc-template.csv', 'date,query,page,clicks,impressions,position\n2026-11-01,example query,/,4,180,7.2\n', 'text/csv');
});

test('Remove data on Instagram keeps Facebook rows and their import record', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await addOn('Facebook Pages', new File([sample('facebook.csv')], 'facebook.csv'));
  await addOn('Instagram', new File([sample('instagram.csv')], 'instagram.csv'));
  await waitFor(() => expect(co().imports).toHaveLength(2));
  await userEvent.click(within(card('Instagram')).getByRole('button', { name: 'Remove data' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Remove all imported Instagram rows? The rows of the other platforms are kept.');
  await userEvent.click(screen.getByRole('button', { name: 'OK' }));
  await waitFor(() => expect(co().data.meta.every((r) => r.platform === 'facebook')).toBe(true));
  expect(co().data.meta).toHaveLength(21);
  expect(co().imports.map((i) => i.fname)).toEqual(['facebook.csv']);
  expect(co().activity[0]).toMatchObject({ type: 'import', en: 'Instagram data removed' });
});

test('Remove data on GA4 empties the dataset after asking', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await addOn('Google Analytics 4', new File([sample('ga4.csv')], 'ga4.csv'));
  await waitFor(() => expect(co().data.ga4.length).toBe(1008));
  await userEvent.click(within(card('Google Analytics 4')).getByRole('button', { name: 'Remove data' }));
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(co().data.ga4).toHaveLength(1008);
  await userEvent.click(within(card('Google Analytics 4')).getByRole('button', { name: 'Remove data' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Remove all imported rows of this dataset?');
  await userEvent.click(screen.getByRole('button', { name: 'OK' }));
  await waitFor(() => expect(co().data.ga4).toHaveLength(0));
  expect(co().imports).toHaveLength(0);
});

test('Connect… explains what would be authorised', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await userEvent.click(within(card('LinkedIn Pages')).getByRole('button', { name: 'Connect…' }));
  const d = screen.getByRole('dialog');
  expect(d).toHaveTextContent('Connect LinkedIn Pages');
  expect(d).toHaveTextContent('r_organization_social');
  expect(d).toHaveTextContent('This connection is not built into BrandPilot yet');
  await userEvent.click(within(d).getByRole('button', { name: 'Understood' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(within(card('Leads / CRM export')).queryByRole('button', { name: 'Connect…' })).toBeNull();
});

test('demo mode: Add demo results imports the fixtures and shows the demo bar', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'FlowNest', demo: 'flownest' }), { demo: true });
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Add demo results' }));
  expect(co().data.ga4.length).toBeGreaterThan(0);
  expect(co().imports.every((i) => i.origin === 'fixture')).toBe(true);
  expect(toasts()).toContain('Synthetic baseline exports imported.');
  expect(screen.getByRole('note')).toHaveTextContent('Demo data: these numbers are made up for trying BrandPilot, not real results.');
  expect(screen.queryByRole('button', { name: 'Add demo results' })).toBeNull();
  expect(screen.getByText('Make a campaign first.')).toBeInTheDocument();
});

test('demo mode: campaign results for the first campaign with posts', async () => {
  const c = normalizeCompany({ id: 'c1', name: 'FlowNest', demo: 'flownest', campaigns: [{ id: 'k1', slug: 'spring-push', name: 'Spring push', assets: [{ id: 'a' }] }] });
  ready(c, { demo: true });
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Add demo results for the campaign' }));
  expect(co().data.ga4.some((r) => r.campaign === 'spring-push')).toBe(true);
  expect(co().learn).toHaveLength(1);
  expect(toasts()).toContain('Synthetic campaign results imported through the normal import pipeline.');
  expect(screen.getByText('Campaign results already added.')).toBeInTheDocument();
});

test('several files at once: each is recognised by its columns', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await userEvent.upload(screen.getByLabelText('Add several files at once'), [new File([sample('gsc.csv')], 'gsc.csv'), new File([sample('leads.json')], 'leads.json')]);
  await waitFor(() => expect(co().data.leads).toHaveLength(241));
  expect(co().data.gsc).toHaveLength(84);
  expect(toasts()).toContain('gsc.csv: 84 rows imported as GSC data.');
});

test('Sources: a CSV dropped on Sources is imported, not refused', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show('/onboard');
  await userEvent.upload(screen.getByLabelText(/Add files/), new File([sample('leads.csv')], 'leads.csv'));
  await waitFor(() => expect(co().data.leads).toHaveLength(241));
  expect(toasts()).toContain('leads.csv: 241 rows imported as LEADS data.');
});

test('Sources: an unrecognised JSON file is kept as a text source', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show('/onboard');
  await userEvent.upload(screen.getByLabelText(/Add files/), new File(['{"about":"We run clinics"}'], 'about.json'));
  await waitFor(() => expect(co().sources).toHaveLength(1));
  expect(toasts()).toContain('about.json: not a recognised performance export — kept as a text source.');
});

test('Sources: Load synthetic demo materials also adds the base results when there are none', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'FlowNest', demo: 'flownest' }), { demo: true });
  show('/onboard');
  await userEvent.click(screen.getByRole('button', { name: 'Load synthetic demo materials' }));
  expect(co().sources.length).toBeGreaterThan(0);
  expect(co().data.meta.length).toBeGreaterThan(0);
  expect(toasts()).toContain('Synthetic documents and baseline performance exports loaded.');
});

test('Arabic labels and right-to-left layout', () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }), { lang: 'ar' });
  show();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('البيانات');
  expect(screen.getByRole('heading', { level: 2, name: 'تصدير العملاء / CRM' })).toBeInTheDocument();
  expect(screen.getAllByText('لم يُضف بعد')).toHaveLength(6);
  expect(document.documentElement.dir).toBe('rtl');
});

test('back from Google: the old message shows once the app is ready, and the address is cleaned', async () => {
  history.replaceState(null, '', '/app/integ?google=connected');
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await waitFor(() => expect(toasts()).toContain('Google connected. Choose your GA4 property and Search Console site, then sync.'));
  expect(location.search).toBe('');
});

test('a connected GA4 card shows the property select and saves the choice', async () => {
  vi.mocked(ep.googleInfo).mockResolvedValueOnce({ configured: true, connected: true, gaProperty: null, gscSite: 'https://nile.example/', lastSyncAt: null });
  vi.mocked(ep.googleOptions).mockImplementation(async (_id, prop) => (prop ? { properties: [], sites: [], keyEvents: ['generate_lead'] } : { properties: [{ id: 'properties/7', name: 'Nile site', account: 'Nile' }], sites: [{ url: 'https://nile.example/' }] }));
  vi.mocked(ep.googleSave).mockResolvedValue({ configured: true, connected: true, gaProperty: 'properties/7', gaPropertyName: 'Nile site', keyEvent: 'generate_lead', gscSite: 'https://nile.example/' });
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  const ga = await waitFor(() => { const c = card('Google Analytics 4'); expect(c).toHaveAttribute('data-google', 'on'); return c; });
  expect(within(ga).getByText('Connected')).toBeInTheDocument();
  expect(await within(ga).findByText('Choose the GA4 property to sync.')).toBeInTheDocument();
  await userEvent.selectOptions(within(ga).getByLabelText('GA4 property'), 'properties/7');
  await waitFor(() => expect(within(ga).getByRole('option', { name: 'generate_lead' })).toBeInTheDocument());
  await userEvent.selectOptions(within(ga).getByLabelText('Which key event counts as an enquiry?'), 'generate_lead');
  await userEvent.click(within(ga).getByRole('button', { name: 'Save choice' }));
  expect(ep.googleSave).toHaveBeenCalledWith('c1', { gaProperty: 'properties/7', keyEvent: 'generate_lead', gscSite: 'https://nile.example/' });
  await waitFor(() => expect(within(card('Google Analytics 4')).getByText('Nile site')).toBeInTheDocument());
  expect(card('Google Search Console').querySelector('[data-google-sc] b')).toHaveTextContent('https://nile.example/');
  expect(within(card('Google Search Console')).getByRole('button', { name: 'Sync last 90 days' })).toBeEnabled();
});

test('Meta cards: Connect Meta when set up, the pages line and sync when connected', async () => {
  vi.mocked(ep.metaInfo).mockResolvedValueOnce({ configured: true, connected: true, pages: [{ id: 'P1', name: 'Nile Page', instagram: true }], lastSyncAt: null, needsReconnect: false });
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  const fb = await waitFor(() => { const c = card('Facebook Pages'); expect(c).toHaveAttribute('data-meta', 'on'); return c; });
  expect(fb).toHaveTextContent('Pages: Nile Page (+ Instagram) · Last sync: never');
  expect(card('Instagram')).toHaveTextContent('Instagram accounts (linked to Pages): Nile Page');
  expect(within(fb).getByRole('button', { name: 'Sync last 90 days' })).toBeInTheDocument();
  expect(within(fb).getByRole('button', { name: 'Disconnect Meta (both cards)' })).toBeInTheDocument();
  expect(card('LinkedIn Pages')).not.toHaveAttribute('data-meta');
});

test('the Canva card shows its five states', async () => {
  const states: [unknown, RegExp][] = [
    [Promise.reject(new Error('x')), /Could not read the Canva connection/],
    [{ configured: false, connected: false }, /Not set up on this server yet/],
    [{ configured: true, connected: false }, /Connect your Canva account/],
    [{ configured: true, connected: true, name: 'Nour' }, /Connected.*Account: Nour/],
    [{ configured: true, connected: true, needsReconnect: true }, /Needs reconnecting/],
  ];
  for (const [r, text] of states) {
    resetLinks();
    vi.mocked(ep.canvaInfo).mockImplementationOnce(() => (r instanceof Promise ? r : Promise.resolve(r)) as never);
    ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
    const v = show();
    const box = () => document.getElementById('mk-canva') as HTMLElement;
    expect(box()).toHaveTextContent('Checking the connection…');
    await waitFor(() => expect(box().textContent).toMatch(text));
    v.unmount();
  }
});

test('review fix: a saved key event stays selected once the key events load, and Save keeps it', async () => {
  vi.mocked(ep.googleInfo).mockResolvedValueOnce({ configured: true, connected: true, gaProperty: 'properties/7', gaPropertyName: 'Nile site', keyEvent: 'generate_lead', gscSite: null, lastSyncAt: null });
  vi.mocked(ep.googleOptions).mockImplementation(async (_id, prop) => (prop ? { properties: [], sites: [], keyEvents: ['other', 'generate_lead'] } : { properties: [{ id: 'properties/7', name: 'Nile site' }], sites: [] }));
  vi.mocked(ep.googleSave).mockClear().mockResolvedValue({ configured: true, connected: true, gaProperty: 'properties/7', keyEvent: 'generate_lead' });
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  const sel = await waitFor(() => within(card('Google Analytics 4')).getByLabelText('Which key event counts as an enquiry?') as HTMLSelectElement);
  await waitFor(() => expect(sel.ownerDocument.querySelector('select[name=ev]') as HTMLSelectElement).toHaveValue('generate_lead'));
  await userEvent.click(within(card('Google Analytics 4')).getByRole('button', { name: 'Save choice' }));
  expect(ep.googleSave).toHaveBeenCalledWith('c1', { gaProperty: 'properties/7', keyEvent: 'generate_lead', gscSite: null });
});

test('Arabic: Latin runs on the screen are isolated (the old bidiPass)', async () => {
  const c = normalizeCompany({ id: 'c1', name: 'Nile' });
  c.data.leads.push({ date: '2026-11-01', status: 'new' });
  ready(c, { lang: 'ar' });
  show();
  await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: /CRM/ }).textContent).toBe('تصدير العملاء / ⁦CRM⁩'));
  expect(screen.getAllByRole('heading', { level: 2 })[0].textContent).toBe('⁦1⁩ من ⁦6⁩ مصادر مضافة');
});
