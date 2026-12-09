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

test('main menu: Home, Ask, four groups; then Data and Settings', () => {
  ready();
  show();
  const nav = screen.getByRole('navigation', { name: 'Main menu' });
  const tops = within(nav).getAllByRole('button').map((b) => b.textContent?.trim());
  expect(tops).toEqual(['Home', 'Ask', 'Next steps', 'Content', 'Performance', 'Company']);
  expect(screen.getByRole('button', { name: 'Data' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument();
});

test('the group holding the current screen is open and its item is marked current', () => {
  ready();
  show('/track');
  expect(screen.getByRole('button', { name: 'Next steps' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('button', { name: 'Track record' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('button', { name: 'Content' })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('button', { name: 'Campaigns' })).toBeNull();
});

test('a closed group opens on click and its item opens the screen', async () => {
  ready();
  show('/');
  await userEvent.click(screen.getByRole('button', { name: 'Performance' }));
  await userEvent.click(screen.getByRole('button', { name: 'Reports' }));
  expect(screen.getByTestId('not-moved')).toHaveAttribute('data-view', 'reports');
  expect(screen.getByRole('button', { name: 'Reports' })).toHaveAttribute('aria-current', 'page');
});

test('Campaigns stays marked on Brand QA and Export', () => {
  ready();
  show('/export');
  expect(screen.getByRole('button', { name: 'Campaigns' })).toHaveAttribute('aria-current', 'page');
});

test('the header shows the section name and switches the language', async () => {
  const setLang = vi.fn();
  ready({ setLang });
  show('/growth');
  expect(screen.getByRole('banner')).toHaveTextContent('Performance');
  await userEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'العربية' }));
  expect(setLang).toHaveBeenCalledWith('ar');
});

test('the account menu switches company (current one shown), and an unnamed company shows Untitled', async () => {
  const setActive = vi.fn();
  ready({ setActive });
  show();
  const acct = screen.getByLabelText('Account and company');
  expect(acct).toHaveTextContent('Nile Bakery');
  await userEvent.click(acct);
  expect(screen.getByText('Switch company')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('menuitem', { name: 'Untitled' }));
  expect(setActive).toHaveBeenCalledWith('b');
});

test('with one company the account menu has no switch list', async () => {
  ready({ companies: { a: co('a', 'Nile Bakery') }, order: ['a'] });
  show();
  await userEvent.click(screen.getByLabelText('Account and company'));
  expect(screen.queryByText('Switch company')).toBeNull();
});

test('New company in the account menu calls newCompany', async () => {
  const newCompany = vi.fn(async () => {});
  ready({ newCompany });
  show();
  await userEvent.click(screen.getByLabelText('Account and company'));
  await userEvent.click(screen.getByRole('menuitem', { name: 'New company' }));
  expect(newCompany).toHaveBeenCalledOnce();
});

test('Arabic labels when lang is ar', () => {
  ready({ lang: 'ar' });
  show();
  expect(screen.getByRole('button', { name: 'الرئيسية' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'الخطوات التالية' })).toBeInTheDocument();
  show('/director');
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
  expect(document.querySelector('main')).toHaveAttribute('data-view', 'dash');
});

test('save status is shown', () => {
  ready({ saveStatus: 'error' });
  show();
  expect(document.querySelector('.gs-foot [role=status]')).toHaveTextContent("Couldn't save");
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
  await userEvent.click(screen.getByLabelText('Account and company'));
  await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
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
