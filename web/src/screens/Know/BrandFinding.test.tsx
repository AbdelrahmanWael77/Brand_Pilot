import { render, screen, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { test, expect, vi, beforeEach } from 'vitest';
import { normalizeCompany } from '../../state/company.ts';

vi.mock('../../api/endpoints.ts', () => ({
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), listCompanies: vi.fn(), createCompany: vi.fn(), getState: vi.fn(),
  putState: vi.fn(async () => ({ ok: true, updatedAt: 't' })), getConfig: vi.fn(async () => ({ demo: false })),
  listFacts: vi.fn(async () => ({ facts: [], tracked: false })), sendDecisions: vi.fn(async () => ({ results: [] })), demoExpire: vi.fn(),
}));
const { useApp } = await import('../../state/store.ts');
const { useToasts } = await import('../../ui/toast.ts');
const { default: App } = await import('../../App.tsx');

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const company = () => normalizeCompany({
  id: 'c1', name: 'Nile',
  media: [{ id: 'm1', name: 'logo', data: PNG, logo: true }],
  findings: [
    { id: 'col', cat: 'brandid', web: 'brand', brandKind: 'colors', type: 'fact', status: 'pending', text: 'Brand colours: #111111, #222222, #333333', colors: ['#111111', '#222222', '#333333'], ink: '#000000', surface: '#FFFFFF', ev: '' },
    { id: 'lg', cat: 'brandid', web: 'brand', brandKind: 'logo', type: 'fact', status: 'pending', text: 'Logo: https://nile.example/logo.png', logo: 'm1', ev: '' },
  ],
});
const ready = () =>
  useApp.setState({ boot: 'ready', lang: 'en', user: { id: 'u1', email: 'a@b.co' }, companies: { c1: company() }, order: ['c1'], active: 'c1', notice: null, facts: {}, demo: false });
const show = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const f = (id: string) => useApp.getState().companies.c1.findings.find((x) => x.id === id)!;
const initial = useApp.getState();
beforeEach(() => { useApp.setState(initial, true); useToasts.setState({ list: [] }); ready(); });

test('brand colours: reorder, remove, edit hex, add (max 12)', async () => {
  show('/know?f=col');
  const dlg = screen.getByRole('dialog');
  await userEvent.click(within(dlg).getByRole('button', { name: 'Move up #222222' }));
  expect(f('col').colors).toEqual(['#222222', '#111111', '#333333']);
  expect(f('col').text).toBe('Brand colours: #222222, #111111, #333333');
  await userEvent.click(within(dlg).getByRole('button', { name: 'Remove #333333' }));
  expect(f('col').colors).toEqual(['#222222', '#111111']);
  await userEvent.click(within(dlg).getByRole('button', { name: 'Edit' }));
  fireEvent.change(within(dlg).getByLabelText('Change colour #111111'), { target: { value: '#abcdef' } });
  expect(f('col').colors).toEqual(['#222222', '#ABCDEF']);
  expect(f('col').evs).toContainEqual({ hex: '#ABCDEF', from: 'set by you' });
  const add = within(dlg).getByLabelText('Add a colour');
  for (let i = 0; i < 11; i++) fireEvent.change(add, { target: { value: '#0000' + String(10 + i) } });
  expect(f('col').colors).toHaveLength(12);
  expect(useToasts.getState().list.map((t) => t.text)).toContain('At most 12 colours.');
  expect(f('col').edited).toBe(true);
});

test('a logo over 500 KB is refused', async () => {
  show('/know?f=lg');
  const dlg = screen.getByRole('dialog');
  await userEvent.click(within(dlg).getByRole('button', { name: 'Edit' }));
  const big = new File([new Uint8Array(500001)], 'big.png', { type: 'image/png' });
  await userEvent.upload(within(dlg).getByLabelText('Replace with an image…'), big);
  expect(useToasts.getState().list.map((t) => t.text)).toContain('The image is larger than 500 KB.');
  expect(f('lg').logo).toBe('m1');
});

test('the brand kit lists the colours in use and their source', () => {
  show('/know');
  const kit = document.getElementById('k-brand')!;
  expect(within(kit).getByText('In your designs')).toBeInTheDocument();
  expect(within(kit).getAllByText('BrandPilot default').length).toBeGreaterThan(0);
  expect(within(kit).getByText('No logo yet.')).toBeInTheDocument();
});

test('the colour editors act when the picker closes (change), not on every drag step (input)', async () => {
  show('/know?f=col');
  const dlg = screen.getByRole('dialog');
  await userEvent.click(within(dlg).getByRole('button', { name: 'Edit' }));
  const add = within(dlg).getByLabelText('Add a colour');
  fireEvent.input(add, { target: { value: '#010101' } });
  fireEvent.input(add, { target: { value: '#020202' } });
  expect(f('col').colors).toHaveLength(3);
  fireEvent.change(add, { target: { value: '#030303' } });
  expect(f('col').colors).toEqual(['#111111', '#222222', '#333333', '#030303']);
  const hex = within(dlg).getByLabelText('Change colour #111111');
  fireEvent.input(hex, { target: { value: '#abcdef' } });
  expect(f('col').colors![0]).toBe('#111111');
  expect((f('col').evs ?? []).some((e) => e.hex === '#ABCDEF')).toBe(false);
});

test('removing a logo version asks first, with Cancel focused', async () => {
  const c = useApp.getState().companies.c1;
  useApp.setState({ companies: { c1: { ...c, brand: { ...c.brand, logos: [{ id: 'm1', use: 'auto', from: 'user' }], logo: 'm1' } } } });
  show('/know');
  await userEvent.click(screen.getByRole('button', { name: 'Remove this logo version' }));
  const ask = screen.getByRole('alertdialog');
  expect(document.activeElement).toBe(within(ask).getByRole('button', { name: 'Cancel' }));
  await userEvent.click(within(ask).getByRole('button', { name: 'Cancel' }));
  expect(useApp.getState().companies.c1.brand.logos).toHaveLength(1);
});
