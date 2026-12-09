import { render, screen, within, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { test, expect, vi, beforeEach } from 'vitest';
import { normalizeCompany, type Company } from '../../state/company.ts';

vi.mock('../../api/endpoints.ts', () => ({
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), listCompanies: vi.fn(), createCompany: vi.fn(), getState: vi.fn(),
  putState: vi.fn(async () => ({ ok: true, updatedAt: 't' })), getConfig: vi.fn(async () => ({ demo: false })),
  listFacts: vi.fn(async () => ({ facts: [], tracked: false })), sendDecisions: vi.fn(async () => ({ results: [] })), demoExpire: vi.fn(),
}));
const { useApp } = await import('../../state/store.ts');
const { useToasts } = await import('../../ui/toast.ts');
const { default: App } = await import('../../App.tsx');

const ready = (c: Company, extra = {}) =>
  useApp.setState({ boot: 'ready', lang: 'en', user: { id: 'u1', email: 'a@b.co' }, companies: { [c.id]: c }, order: [c.id], active: c.id, notice: null, facts: {}, demo: false, ...extra });
const show = (path = '/onboard') => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const co = () => useApp.getState().companies.c1;
const toasts = () => useToasts.getState().list.map((t) => t.text);
const initial = useApp.getState();
beforeEach(() => { useApp.setState(initial, true); useToasts.setState({ list: [] }); });
const paste = async (text: string) => {
  const box = screen.getByLabelText('Your website — or any text about your business');
  await userEvent.click(box);
  await userEvent.paste(text);
  await userEvent.click(screen.getByRole('button', { name: /Add this text/ }));
};

test('pasting text adds a document source titled by its first line', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Company sources');
  await paste('# About Nile Clinics\nWe run family clinics in Cairo.');
  expect(co().sources).toHaveLength(1);
  expect(co().sources[0]).toMatchObject({ title: 'About Nile Clinics', kind: 'document' });
  expect(toasts()).toContain('Added. Reading it now…');
  expect(screen.getByText('About Nile Clinics')).toBeInTheDocument();
});

test('a 210,000-character paste is cut and the row says so', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await paste('Long text\n' + 'x'.repeat(210000));
  expect(co().sources[0]).toMatchObject({ cut: true });
  expect(toasts()).toContain('Long text: longer than 200,000 characters — only the first 200,000 were kept.');
  expect(screen.getByText('First part only')).toBeInTheDocument();
});

test('binary-looking text is refused with the old message', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await paste('\u0001\u0002\u0003\u0004 abc');
  expect(co().sources).toHaveLength(0);
  expect(toasts().some((t) => t.includes('this is not readable text (it looks like a binary file) — nothing was added. Paste the text instead.'))).toBe(true);
});

test('an image under 500 KB goes to creative assets; a larger one is refused', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  const input = screen.getByLabelText(/Add files/);
  await userEvent.upload(input, new File([new Uint8Array(1000)], 'photo.png', { type: 'image/png' }));
  await vi.waitFor(() => expect(co().media).toHaveLength(1));
  expect(toasts()).toContain('photo.png: added as a creative asset (images are not read as text).');
  await userEvent.upload(input, new File([new Uint8Array(500001)], 'big.png', { type: 'image/png' }));
  expect(toasts()).toContain('big.png: image over 500 KB. Pictures are saved inside the company, which has a size limit — use a smaller image.');
  expect(co().media).toHaveLength(1);
});

test('a CSV that is not a known export shows why and adds nothing (Plan 3: data files are imported here)', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await userEvent.upload(screen.getByLabelText(/Add files/), new File(['date,reach\n2026-01-01,5'], 'posts.csv', { type: 'text/csv' }));
  await waitFor(() => expect(toasts()).toContain('posts.csv: Unrecognised columns. Expected a social posts file (Facebook, Instagram or LinkedIn), GA4, Search Console or leads file — download a template to see the format.'));
  expect(co().sources).toHaveLength(0);
  expect(co().data.meta).toHaveLength(0);
});

test('a text file becomes a source; an HTML file a website page', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  await userEvent.upload(screen.getByLabelText(/Add files/), [
    new File(['## About\nWe run clinics.'], 'notes.md', { type: 'text/markdown' }),
    new File(['<h1>Nile</h1><p>Clinics</p>'], 'home.html', { type: 'text/html' }),
  ]);
  await vi.waitFor(() => expect(co().sources).toHaveLength(2));
  expect(co().sources.map((s) => [s.title, s.kind])).toEqual([['notes.md', 'document'], ['home.html', 'website']]);
});

test('remove deletes the source and only its pending findings', async () => {
  ready(normalizeCompany({
    id: 'c1', name: 'Nile',
    sources: [{ id: 's1', title: 'Notes', kind: 'document', text: 'x', date: '2026-12-01' }, { id: 's2', title: 'Other', kind: 'document', text: 'y', date: '2026-12-01' }],
    findings: [
      { id: 'p', src: 's1', status: 'pending', cat: 'tone', text: 'a', type: 'fact' },
      { id: 'a', src: 's1', status: 'approved', cat: 'tone', text: 'b', type: 'fact' },
      { id: 'o', src: 's2', status: 'pending', cat: 'tone', text: 'c', type: 'fact' },
    ],
  }));
  show();
  const row = screen.getByText('Notes').closest('li')!;
  await userEvent.click(within(row).getByLabelText('Actions for Notes'));
  await userEvent.click(within(row).getByRole('button', { name: 'Remove source' }));
  expect(co().sources.map((s) => s.id)).toEqual(['s2']);
  expect(co().findings.map((f) => f.id)).toEqual(['a', 'o']);
});

test('profile edits save; the website gets https://; editing the objective clears the Arabic objective', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile', objective: 'Old', objectiveAr: 'قديم', sources: [{ id: 's1', title: 'x', kind: 'document', text: 'y' }] }));
  show();
  await userEvent.click(screen.getByText('Company profile'));
  const web = screen.getByLabelText('Website');
  await userEvent.type(web, 'nile.example');
  await userEvent.tab();
  expect(co().website).toBe('https://nile.example');
  expect(screen.getByLabelText('Website')).toHaveValue('https://nile.example');
  const obj = screen.getByLabelText('Main business objective');
  await userEvent.clear(obj);
  await userEvent.type(obj, 'More bookings');
  await userEvent.tab();
  expect(co().objective).toBe('More bookings');
  expect(co().objectiveAr).toBeUndefined();
  await userEvent.selectOptions(screen.getByLabelText('Currency of your spend figures'), 'USD');
  expect(co().currency).toBe('USD');
});

test('Arabic labels and right-to-left layout', () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }), { lang: 'ar' });
  act(() => useApp.getState().setLang('ar'));
  show();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('مصادر الشركة');
  expect(screen.getByRole('heading', { level: 2, name: 'أضف مصدراً' })).toBeInTheDocument();
  expect(document.documentElement.dir).toBe('rtl');
});

test('Arabic: typing in a profile field works with the isolation pass, and the summary line isolates Latin text', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile Clinics', industry: 'عيادات', sources: [{ id: 's1', title: 'x', kind: 'document', text: 'y' }] }), { lang: 'ar' });
  show();
  await waitFor(() => expect(document.querySelector('.ks-h span[dir=auto]')!.textContent).toBe('⁦Nile Clinics⁩ · عيادات'));
  await userEvent.click(screen.getByText('ملف الشركة'));
  const web = screen.getByLabelText('الموقع');
  await userEvent.type(web, 'nile.example');
  await userEvent.tab();
  expect(co().website).toBe('https://nile.example');
  expect(screen.getByLabelText('الموقع')).toHaveValue('https://nile.example');
});
