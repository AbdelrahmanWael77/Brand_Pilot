import { test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { normalizeCompany, type Company } from '../state/company.ts';

vi.mock('../api/endpoints.ts', () => ({
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), listCompanies: vi.fn(), getState: vi.fn(),
  createCompany: vi.fn(async () => ({ id: 'new1', name: 'FlowNest', role: 'owner' })),
  putState: vi.fn(async () => ({ ok: true, updatedAt: 't' })), getConfig: vi.fn(async () => ({ demo: false })),
  listFacts: vi.fn(async () => ({ facts: [], tracked: false })), sendDecisions: vi.fn(async () => ({ results: [] })), demoExpire: vi.fn(),
  getAudit: vi.fn(async () => ({ items: [{ id: 'mobile-gap', kind: 'weak', title: 'Fix the mobile path', ev: [] }] })), postTrack: vi.fn(), aiStatus: vi.fn(async () => ({})),
  metaInfo: vi.fn(async () => ({ configured: false, connected: false })), googleInfo: vi.fn(async () => ({ configured: false, connected: false })), canvaInfo: vi.fn(async () => ({ configured: false, connected: false })),
}));
const { useApp } = await import('../state/store.ts');
const { default: App } = await import('../App.tsx');

function Where() { const l = useLocation(); return <p data-testid="where">{l.pathname + l.search}</p>; }
function ready(extra = {}) {
  const c: Company = normalizeCompany({ id: 'c1', name: 'Nile', findings: [{ id: 'f1', cat: 'services', text: 'Dental care for children', status: 'approved' }], campaigns: [{ id: 'k1', name: 'Spring push', assets: [] }] });
  const d = normalizeCompany({ id: 'c2', name: 'Delta Foods' });
  useApp.setState({ boot: 'ready', lang: 'en', user: { id: 'u1', email: 'a@b.co' }, companies: { c1: c, c2: d }, order: ['c1', 'c2'], active: 'c1', notice: null, facts: {}, demo: false, saved: { c1: 'v' }, range: '28', ...extra });
}
const show = (p = '/know') => render(<MemoryRouter initialEntries={[p]}><App /><Routes><Route path="*" element={<Where />} /></Routes></MemoryRouter>);
const initial = useApp.getState();
beforeEach(() => useApp.setState(initial, true));
const menu = () => screen.queryByRole('dialog', { name: 'Command menu' });

test('Ctrl+K and ⌘K toggle; / opens only outside fields; Escape returns focus', async () => {
  ready();
  show();
  const btn = screen.getByRole('button', { name: 'Search or jump to anything' });
  btn.focus();
  await userEvent.keyboard('{Control>}k{/Control}');
  expect(menu()).not.toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('combobox'));
  await userEvent.keyboard('{Escape}');
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(btn);
  await userEvent.keyboard('{Meta>}k{/Meta}');
  expect(menu()).not.toBeNull();
  await userEvent.keyboard('{Meta>}k{/Meta}');
  expect(menu()).toBeNull();
  await userEvent.keyboard('/');
  expect(menu()).not.toBeNull();
  await userEvent.keyboard('{Escape}');
  await userEvent.click(screen.getByRole('searchbox', { name: 'Search statements' }));
  await userEvent.keyboard('/');
  expect(menu()).toBeNull();
});

test('an empty query lists Go to, Actions, Companies and Campaigns; typing filters every group with all words', async () => {
  ready();
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Search or jump to anything' }));
  const groups = () => [...document.querySelectorAll('#ckl li.gh')].map((x) => x.textContent);
  expect(groups()).toEqual(['Go to', 'Actions', 'Companies', 'Campaigns']);
  await userEvent.type(screen.getByRole('combobox'), 'dental children');
  await waitFor(() => expect(screen.getByRole('option', { name: /Dental care for children/ })).toBeInTheDocument());
  expect(groups()).toEqual(['Knowledge', 'Marketing Director']);
  expect(screen.getByRole('option', { name: /Ask the Director: “dental children”/ })).toBeInTheDocument();
});

test('arrows move and Enter runs; switching company and asking the Director', async () => {
  ready();
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Search or jump to anything' }));
  await userEvent.type(screen.getByRole('combobox'), 'delta');
  await userEvent.keyboard('{Enter}');
  expect(useApp.getState().active).toBe('c2');
  await userEvent.keyboard('{Control>}k{/Control}');
  await userEvent.type(screen.getByRole('combobox'), 'why so quiet');
  await userEvent.keyboard('{ArrowUp}{Enter}');
  expect(screen.getByTestId('where')).toHaveTextContent('/director?q=why%20so%20quiet');
});

test('in demo mode, Create FlowNest demo company makes a ready company', async () => {
  ready({ demo: true });
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Search or jump to anything' }));
  await userEvent.type(screen.getByRole('combobox'), 'flownest');
  await userEvent.click(screen.getByRole('option', { name: /Create FlowNest demo company/ }));
  await waitFor(() => expect(useApp.getState().active).toBe('new1'));
  expect(useApp.getState().companies.new1.findings.some((f) => f.status === 'approved')).toBe(true);
  await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/));
});

test('Arabic labels', async () => {
  ready({ lang: 'ar' });
  show();
  await userEvent.click(screen.getByRole('button', { name: 'ابحث أو انتقل إلى أي شيء' }));
  expect(screen.getByRole('dialog', { name: 'قائمة الأوامر' })).toBeInTheDocument();
});

test('flash (ckFlash) highlights the Knowledge row of the fact, even when it renders a moment later', async () => {
    const { flash } = await import('./CommandMenu');
    flash('f9');
    const li = document.createElement('li'); li.className = 'kr'; li.id = 'kr-f9';
    document.body.appendChild(li);
    await new Promise((r) => setTimeout(r, 120));
    expect(li.classList.contains('flash')).toBe(true);
    li.remove();
});
