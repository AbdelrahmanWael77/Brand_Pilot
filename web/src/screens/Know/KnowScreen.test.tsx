import { render, screen, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { test, expect, vi, beforeEach } from 'vitest';
import extractGolden from '../../lib/golden/extract.json';
import { normalizeCompany, type Company } from '../../state/company.ts';

vi.mock('../../api/endpoints.ts', () => ({
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), listCompanies: vi.fn(), createCompany: vi.fn(), getState: vi.fn(),
  putState: vi.fn(async () => ({ ok: true, updatedAt: 't' })),
  listFacts: vi.fn(async () => ({ facts: [], tracked: false })), sendDecisions: vi.fn(async () => ({ results: [] })), demoExpire: vi.fn(),
}));
const { useApp } = await import('../../state/store.ts');
const { default: App } = await import('../../App.tsx');

/* FlowNest after the rules engine, as recorded from the old page (51 findings). */
const flownest = () => normalizeCompany(structuredClone((extractGolden[0].out as { after: Record<string, unknown> }).after));
const ready = (c: Company, lang: 'en' | 'ar' = 'en') =>
  useApp.setState({ boot: 'ready', lang, user: { id: 'u1', email: 'a@b.co' }, companies: { [c.id]: c }, order: [c.id], active: c.id, notice: null, facts: {} });
const show = (path = '/know') => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const co = () => useApp.getState().companies[useApp.getState().active];
const initial = useApp.getState();
beforeEach(() => useApp.setState(initial, true));

test('no findings shows the empty state with a link to Sources', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile' }));
  show();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Company info');
  expect(screen.getByText('No knowledge yet')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Add a source' }));
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Company sources');
});

test('rows are grouped by chapter and category, with status dots in the contents', () => {
  ready(flownest());
  show();
  expect(screen.getByRole('heading', { level: 2, name: 'Who you are' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 3, name: 'Company overview' })).toBeInTheDocument();
  const toc = screen.getByRole('navigation', { name: 'Contents' });
  const overview = within(toc).getByRole('button', { name: /Company overview/ });
  expect(overview.querySelector('.dot')).toHaveClass('pend');
  expect(screen.getByText(/of 9 key topics covered/)).toBeInTheDocument();
});

test('search filters statements and shows "N statements match"', async () => {
  ready(flownest());
  show();
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search statements' }), 'trial');
  expect(screen.getByText(/statement\(s\) match “trial”/)).toHaveAttribute('role', 'status');
  expect(screen.queryByRole('heading', { level: 3, name: 'Target audiences' })).toBeNull();
});

test('confirm moves focus to the next row and the fact becomes confirmed', async () => {
  const c = flownest();
  ready(c);
  show();
  const sec = screen.getByRole('heading', { level: 3, name: 'Company overview' }).closest('section')!;
  const rows = sec.querySelectorAll('li.kp-p');
  const firstId = rows[0].id.slice(3);
  await userEvent.click(within(rows[0] as HTMLElement).getByRole('button', { name: /Confirm/ }));
  expect(co().findings.find((f) => f.id === firstId)!.status).toBe('approved');
  expect(co().findings.find((f) => f.id === firstId)!.dec).toBe('a');
  expect(document.activeElement?.closest('li')?.id).toBe(rows[1].id);
});

test('dismiss moves the fact to Dismissed; Restore returns it to review', async () => {
  ready(flownest());
  show();
  const sec = screen.getByRole('heading', { level: 3, name: 'Company overview' }).closest('section')!;
  const row = sec.querySelector('li.kp-p') as HTMLElement;
  const id = row.id.slice(3);
  await userEvent.click(within(row).getByRole('button', { name: 'Dismiss' }));
  expect(co().findings.find((f) => f.id === id)!.status).toBe('rejected');
  const dis = screen.getByText(/^Dismissed \(1\)$/).closest('details')!;
  await userEvent.click(within(dis).getByRole('button', { name: 'Restore' }));
  expect(co().findings.find((f) => f.id === id)).toMatchObject({ status: 'pending', dec: 'p' });
});

test('Review all with claims opens the dialog; "only source-stated" approves only plain facts', async () => {
  ready(flownest());
  show();
  await userEvent.click(screen.getByRole('button', { name: /^Review all \d+ pending$/ }));
  const dlg = screen.getByRole('dialog');
  expect(within(dlg).getByRole('heading', { name: 'Approve pending findings' })).toBeInTheDocument();
  await userEvent.click(within(dlg).getByRole('button', { name: /^Approve only the \d+ source-stated$/ }));
  const approved = co().findings.filter((f) => f.status === 'approved');
  expect(approved.length).toBeGreaterThan(0);
  expect(approved.every((f) => f.type === 'fact' && !f.needs)).toBe(true);
  expect(co().findings.some((f) => f.type === 'claim' && f.status === 'pending')).toBe(true);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a conflict is resolved with Keep: the other options are rejected', async () => {
  const c = normalizeCompany(structuredClone((extractGolden[4].out as { after: Record<string, unknown> }).after));
  ready(c);
  show();
  const need = screen.getByRole('heading', { level: 2, name: 'Needs you first' }).closest('section')!;
  const keep = within(need).getAllByRole('button', { name: 'Keep this one' });
  expect(keep).toHaveLength(2);
  await userEvent.click(keep[0]);
  const opts = co().findings.filter((f) => f.cat === 'offers' && f.type !== 'conflict' && /trial/i.test(String(f.text)));
  expect(opts.map((f) => f.status).sort()).toEqual(['approved', 'rejected']);
  expect(co().findings.find((f) => f.type === 'conflict')!.status).toBe('rejected');
});

test('an open question answered becomes a confirmed fact entered by the user', async () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile', findings: [{ id: 'u1', cat: 'tone', type: 'unknown', status: 'pending', text: 'How should the brand sound?', ev: 'No provided source mentions this.' }] }));
  show();
  await userEvent.type(screen.getByLabelText(/How should the brand sound\?/), 'Warm and clear');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(co().findings[0]).toMatchObject({ text: 'Warm and clear', type: 'user', status: 'approved', ev: 'Answer to: How should the brand sound?' });
});

test('Publish adds a version; the export downloads the knowledge JSON', async () => {
  const c = flownest();
  c.findings[0].status = 'approved';
  c.kdirty = true;
  ready(c);
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Publish v1' }));
  expect(co().kver).toHaveLength(1);
  expect(co().kdirty).toBe(false);
  const blobs: Blob[] = [];
  URL.createObjectURL = vi.fn((b: Blob) => { blobs.push(b); return 'blob:x'; });
  URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await userEvent.click(screen.getByText('History (1)'));
  await userEvent.click(screen.getByRole('button', { name: 'Export company info (JSON)' }));
  expect(click).toHaveBeenCalledOnce();
  const json = JSON.parse(await blobs[0].text());
  expect(json).toMatchObject({ company: 'FlowNest', version: 1, facts: [expect.objectContaining({ text: c.findings[0].text })] });
});

test('"Looks cut off" chip appears on a confirmed statement that stops mid-sentence', () => {
  ready(normalizeCompany({ id: 'c1', name: 'Nile', findings: [{ id: 'f1', cat: 'overview', type: 'fact', status: 'approved', text: 'We help small clinics grow their reach and', ev: 'x' }] }));
  show();
  expect(screen.getByRole('button', { name: 'Looks cut off — fix' })).toBeInTheDocument();
});

test('Arabic labels and right-to-left layout', () => {
  ready(flownest(), 'ar');
  act(() => useApp.getState().setLang('ar'));
  show();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('معلومات الشركة');
  expect(screen.getByRole('heading', { level: 2, name: 'من أنتم' })).toBeInTheDocument();
  expect(document.documentElement.dir).toBe('rtl');
});

test('the Review-all dialog takes focus, closes on Escape and gives focus back', async () => {
  ready(flownest());
  show();
  const opener = screen.getByRole('button', { name: /^Review all \d+ pending$/ });
  await userEvent.click(opener);
  const dlg = screen.getByRole('dialog');
  expect(dlg.contains(document.activeElement)).toBe(true);
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(opener);
});

test('owner review: the Project portfolio analysis card ends Company info', async () => {
  const P = (id: string, text: string, status = 'approved') => ({ id, cat: 'projects', text, status, type: 'fact', by: 'rules' });
  ready(normalizeCompany({ id: 'c1', name: 'Nile', findings: [P('p1', 'Rollout | Agencies | Boards | 2025 | Moved'), P('p2', 'Tracking | Agencies | Tasks | 2026 |', 'pending')] }));
  show('/know');
  const card = screen.getByRole('heading', { level: 2, name: 'Project portfolio analysis' }).closest('section') as HTMLElement;
  expect(card).toHaveTextContent('Derived from 2 project entries in your company CV (1 approved). Only approved projects are cited in campaigns.');
  expect(within(card).getAllByRole('table')).toHaveLength(2);
  expect(within(card).getByRole('row', { name: /Agencies 2 2026 1/ })).toBeInTheDocument();
  expect(within(card).getByRole('button', { name: 'Ask the Marketing Director about this' })).toBeInTheDocument();
});
