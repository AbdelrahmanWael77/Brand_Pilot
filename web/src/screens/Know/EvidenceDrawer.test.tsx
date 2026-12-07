import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { test, expect, vi, beforeEach } from 'vitest';
import { normalizeCompany, type Company } from '../../state/company.ts';

vi.mock('../../api/endpoints.ts', () => ({
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), listCompanies: vi.fn(), createCompany: vi.fn(), getState: vi.fn(),
  putState: vi.fn(async () => ({ ok: true, updatedAt: 't' })), getConfig: vi.fn(async () => ({ demo: false })),
  /* never answers: the statuses a test sets up are not replaced by the screen's own read */
  listFacts: vi.fn(() => new Promise(() => {})), sendDecisions: vi.fn(async () => ({ results: [] })), demoExpire: vi.fn(),
}));
const { useApp } = await import('../../state/store.ts');
const { useToasts } = await import('../../ui/toast.ts');
const { default: App } = await import('../../App.tsx');

const SRC = 'Intro about the clinic. We offer a 14-day free trial for every new clinic. More text after it.';
const company = () => normalizeCompany({
  id: 'c1', name: 'Nile',
  sources: [{ id: 's1', title: 'Home page', kind: 'website', text: SRC, date: '2026-12-01' }],
  findings: [
    { id: 'f1', cat: 'offers', type: 'fact', status: 'pending', text: 'We offer a 14-day free trial for every new clinic.', ev: 'We offer a 14-day free trial for every new clinic.', src: 's1', date: '2026-12-01' },
    { id: 'c1a', cat: 'ctas', type: 'fact', status: 'approved', text: 'Book a visit', ev: 'x', primary: true },
    { id: 'c1b', cat: 'ctas', type: 'fact', status: 'approved', text: 'Call us', ev: 'y' },
    { id: 'ar1', cat: 'ctas', type: 'fact', status: 'approved', text: 'احجز زيارة', ev: 'z', primary: true },
    { id: 'ap', cat: 'overview', type: 'fact', status: 'approved', text: 'Family clinics in Cairo', ev: 'q', src: 's1' },
  ],
});
const ready = (c: Company, extra = {}) =>
  useApp.setState({ boot: 'ready', lang: 'en', user: { id: 'u1', email: 'a@b.co' }, companies: { [c.id]: c }, order: [c.id], active: c.id, notice: null, facts: {}, demo: false, ...extra });
const show = (path = '/know') => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const co = () => useApp.getState().companies.c1;
const initial = useApp.getState();
beforeEach(() => { useApp.setState(initial, true); useToasts.setState({ list: [] }); });

test('the drawer shows the quote in its source, closes on Escape and returns focus', async () => {
  ready(company());
  show();
  const opener = within(document.getElementById('kr-f1')!).getByRole('button', { name: 'Evidence & edit' });
  await userEvent.click(opener);
  const dlg = screen.getByRole('dialog', { name: 'Check this statement' });
  expect(within(dlg).getByText('We offer a 14-day free trial for every new clinic.', { selector: 'mark' })).toBeInTheDocument();
  expect(within(dlg).getByRole('heading', { name: 'Where it appears in Home page' })).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(opener);
});

test('editing text and category saves and marks the fact edited', async () => {
  ready(company());
  show('/know?f=f1');
  const dlg = screen.getByRole('dialog');
  await userEvent.click(within(dlg).getByRole('button', { name: 'Edit' }));
  const input = within(dlg).getByLabelText('Edit finding');
  await userEvent.clear(input);
  await userEvent.type(input, 'A 14-day trial for new clinics.');
  await userEvent.selectOptions(within(dlg).getByLabelText('Category'), 'value');
  await userEvent.click(within(dlg).getByRole('button', { name: 'Save' }));
  expect(co().findings[0]).toMatchObject({ text: 'A 14-day trial for new clinics.', cat: 'value', edited: true });
  expect(co().kdirty).toBe(true);
});

test('only one primary call to action per language', async () => {
  ready(company());
  show('/know?f=c1b');
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Make primary' }));
  const by = (id: string) => co().findings.find((f) => f.id === id)!;
  expect(by('c1b').primary).toBe(true);
  expect(by('c1a').primary).toBe(false);
  expect(by('ar1').primary).toBe(true);
});

test('the approval line shows who approved it, and Re-approve on an expired fact', async () => {
  const at = '2026-11-30T09:00:00.000Z';
  ready(company(), { facts: { c1: { tracked: true, map: { ap: { id: 'ap', status: 'approved', approval: { by: 'owner@nile.example', at, reviewBy: '2027-11-30' } } } } } });
  const r = show('/know?f=ap');
  expect(screen.getByRole('dialog').querySelector('[data-appr="recorded"]')).toHaveTextContent('Approved by owner@nile.example on 2026-11-30 · review by 2027-11-30');
  r.unmount();
  ready(company(), { facts: { c1: { tracked: true, map: { ap: { id: 'ap', status: 'expired', approval: { by: 'x', at, reviewBy: '2026-12-01' } } } } } });
  show('/know?f=ap');
  const dlg = screen.getByRole('dialog');
  expect(dlg.querySelector('[data-appr="expired"]')).toHaveTextContent('Review due since 2026-12-01. Not used until you re-approve it.');
  await userEvent.click(within(dlg).getByRole('button', { name: 'Re-approve for 12 months' }));
  expect(co().findings.find((f) => f.id === 'ap')!.dec).toBe('ra');
  expect(useToasts.getState().list.map((t) => t.text)).toContain('Re-approved for 12 months.');
});

test('adding a fact saves it as confirmed, entered manually', async () => {
  ready(company());
  show();
  const sec = screen.getByRole('heading', { level: 3, name: 'Company overview' }).closest('section')!;
  await userEvent.click(within(sec).getByText('Add a fact'));
  await userEvent.type(within(sec).getByLabelText('New fact: Company overview'), 'Open since 2009');
  await userEvent.click(within(sec).getByRole('button', { name: 'Add' }));
  expect(co().findings.at(-1)).toMatchObject({ cat: 'overview', text: 'Open since 2009', type: 'user', status: 'approved', ev: 'Entered manually' });
});

test('adding a theme over the limit or a duplicate is refused with the old message', async () => {
  const c = company();
  c.findings.push({ id: 't1', cat: 'themes', type: 'fact', status: 'approved', text: 'Customer stories', ev: 'q' });
  ready(c);
  show();
  const input = screen.getByLabelText('New content theme');
  await userEvent.type(input, 'x'.repeat(61));
  expect(input).toHaveAttribute('maxlength', '60');
  await userEvent.clear(input);
  await userEvent.type(input, 'customer   STORIES');
  await userEvent.click(screen.getByRole('button', { name: 'Add theme' }));
  expect(useToasts.getState().list.map((t) => t.text)).toContain('This theme is already in the list.');
  expect(co().findings.filter((f) => f.cat === 'themes')).toHaveLength(1);
});

test('the drawer closes on Escape even when focus has left it, and Tab skips controls inside closed sections', async () => {
  ready(company());
  show('/know?f=f1');
  const dlg = screen.getByRole('dialog');
  const closedDetails = dlg.querySelector('details:not([open])')!;
  const hidden = closedDetails.querySelector('input, button, a');
  const last = [...dlg.querySelectorAll<HTMLElement>('button, summary')].filter((x) => !x.closest('details:not([open])') || x.tagName === 'SUMMARY').at(-1)!;
  last.focus();
  await userEvent.tab();
  expect(document.activeElement).not.toBe(hidden);
  expect(dlg.contains(document.activeElement)).toBe(true);
  (document.activeElement as HTMLElement).blur();
  document.body.focus();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();
});
