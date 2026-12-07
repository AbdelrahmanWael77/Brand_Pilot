import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import App from '../App.tsx';
import { useApp } from '../state/store.ts';
import { normalizeCompany } from '../state/company.ts';
import { api } from '../api/client.ts';

const co = (id: string, name: string) => ({ ...normalizeCompany({ name }), id });
const ready = (over: Partial<ReturnType<typeof useApp.getState>> = {}) =>
  useApp.setState({
    boot: 'ready', lang: 'en', user: { id: 'u1', email: 'a@b.co' },
    companies: { a: co('a', 'Nile Bakery'), b: co('b', '') }, order: ['a', 'b'], active: 'a', saveStatus: 'idle', notice: null, ...over,
  });
const show = (path = '/') => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const initial = useApp.getState();
beforeEach(() => useApp.setState(initial, true));
afterEach(() => vi.unstubAllGlobals());

test('sidebar lists Home, 9 steps in 4 groups, and Settings', () => {
  ready();
  show();
  const nav = screen.getByRole('navigation', { name: 'Your path' });
  expect(within(nav).getAllByRole('button')).toHaveLength(10);
  expect(nav.querySelectorAll('.gs-h')).toHaveLength(4);
  expect(within(nav).getByRole('button', { name: 'Home' })).toBeInTheDocument();
  expect(within(nav).getByRole('button', { name: 'Step 9: Improvement' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument();
});

test('the current route is marked aria-current=page, and a step covers all its views', () => {
  ready();
  show('/onboard');
  expect(screen.getByRole('button', { name: 'Step 1: Your company' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('button', { name: 'Home' })).not.toHaveAttribute('aria-current');
});

test('a step opens its last view', async () => {
  ready();
  show('/');
  await userEvent.click(screen.getByRole('button', { name: 'Step 7: Review & publish' }));
  expect(screen.getByRole('button', { name: 'Step 7: Review & publish' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByTestId('not-moved')).toHaveAttribute('data-view', 'export');
});

test('choosing another company calls setActive; an unnamed company shows Untitled', async () => {
  const setActive = vi.fn();
  ready({ setActive });
  show();
  const sel = screen.getByLabelText('Company');
  expect(within(sel).getByRole('option', { name: 'Untitled' })).toBeInTheDocument();
  await userEvent.selectOptions(sel, 'b');
  expect(setActive).toHaveBeenCalledWith('b');
});

test('new company button calls newCompany', async () => {
  const newCompany = vi.fn(async () => {});
  ready({ newCompany });
  show();
  await userEvent.click(screen.getByRole('button', { name: 'New company' }));
  expect(newCompany).toHaveBeenCalledOnce();
});

test('Arabic labels when lang is ar', () => {
  ready({ lang: 'ar' });
  show();
  expect(screen.getByRole('button', { name: 'الرئيسية' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'الخطوة 1: شركتك' })).toBeInTheDocument();
  expect(screen.getByTestId('not-moved')).toHaveTextContent('تنتقل هذه الشاشة إلى التطبيق الجديد في خطوة لاحقة.');
});

test('a screen not moved yet links to the current app', () => {
  ready();
  show('/director');
  const card = screen.getByTestId('not-moved');
  expect(card).toHaveTextContent('This screen moves to the new app in a later step.');
  expect(within(card).getByRole('link', { name: 'Open the current app' })).toHaveAttribute('href', '/');
});

test('an unknown route goes Home', () => {
  ready();
  show('/nowhere');
  expect(screen.getByTestId('not-moved')).toHaveAttribute('data-view', 'dash');
});

test('save status is shown', () => {
  ready({ saveStatus: 'error' });
  show();
  expect(screen.getByRole('status')).toHaveTextContent("Couldn't save");
});

test('a notice is shown and can be dismissed', async () => {
  ready({ notice: '1 finding(s) have no source evidence and were returned to review.' });
  show();
  expect(screen.getByText(/returned to review/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(useApp.getState().notice).toBeNull();
});

test('offline boot shows the network message and Retry calls bootstrap', async () => {
  const bootstrap = vi.fn(async () => {});
  useApp.setState({ boot: 'offline', bootstrap });
  show();
  expect(screen.getByRole('alert')).toHaveTextContent('Cannot reach the server.');
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(bootstrap).toHaveBeenCalledOnce();
});

test('signedOut boot redirects to /login', () => {
  useApp.setState({ boot: 'signedOut' });
  show('/know');
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Sign in');
});

test('a 401 from any request ends on the sign-in screen without reloading', async () => {
  ready();
  show('/know');
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"unauthenticated"}', { status: 401 })));
  await expect(api('GET', '/api/companies')).rejects.toMatchObject({ status: 401 });
  expect(await screen.findByRole('heading', { level: 2 })).toHaveTextContent('Sign in');
});

test('sign out calls signOut', async () => {
  const signOut = vi.fn(async () => {});
  ready({ signOut });
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(signOut).toHaveBeenCalledOnce();
});

test('a blocked sign-out offers "Sign out anyway" and "Stay signed in"', async () => {
  const signOut = vi.fn(async () => {});
  ready({ signOutBlocked: true, signOut });
  show();
  expect(screen.getByText('Your latest changes are not saved yet. Sign out anyway?')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Sign out anyway' }));
  expect(signOut).toHaveBeenCalledWith(true);
  await userEvent.click(screen.getByRole('button', { name: 'Stay signed in' }));
  expect(useApp.getState().signOutBlocked).toBe(false);
});

/* ---- deferred minors ---- */
test('starting shows a loading message, not a blank page', () => {
  useApp.setState({ boot: 'loading', lang: 'ar' });
  show();
  expect(screen.getByRole('status')).toHaveTextContent('جارٍ التحميل…');
});

test('a server error at start-up shows the generic message, not "cannot reach the server"', () => {
  useApp.setState({ boot: 'offline', bootError: 'other' });
  show();
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong. Please try again.');
});
