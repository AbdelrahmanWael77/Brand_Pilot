import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { test, expect, vi, beforeEach } from 'vitest';
import { ApiError } from '../../api/client.ts';

const ep = { login: vi.fn(), register: vi.fn() };
vi.mock('../../api/endpoints.ts', async (orig) => ({ ...(await orig<object>()), ...ep }));
const signIn = vi.fn();
vi.mock('../../state/store.ts', async () => {
  const { create } = await import('zustand');
  const useApp = create<{ lang: 'en' | 'ar'; signIn: typeof signIn; setLang(l: 'en' | 'ar'): void }>()((set) => ({
    lang: 'en', signIn, setLang: (lang) => { set({ lang }); document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; },
  }));
  return { useApp };
});
const { useApp } = await import('../../state/store.ts');
const { AuthScreen } = await import('./AuthScreen.tsx');

beforeEach(() => {
  ep.login.mockReset(); ep.register.mockReset(); signIn.mockReset();
  useApp.setState({ lang: 'en' });
  document.documentElement.dir = 'ltr';
});
const show = (mode: 'login' | 'register') => render(<MemoryRouter><AuthScreen mode={mode} /></MemoryRouter>);
const fill = async (email: string, password: string) => {
  await userEvent.type(screen.getByLabelText(/email|البريد/i), email);
  await userEvent.type(screen.getByLabelText(/password|كلمة المرور/i), password);
};

test('short password shows the Arabic message when lang is ar, and no request is sent', async () => {
  useApp.setState({ lang: 'ar' });
  show('login');
  await fill('a@b.co', 'short');
  await userEvent.click(screen.getByRole('button', { name: 'تسجيل الدخول' }));
  expect(screen.getByRole('alert')).toHaveTextContent('يجب ألا تقل كلمة المرور عن 8 أحرف.');
  expect(ep.login).not.toHaveBeenCalled();
});

test('an invalid email is caught before any request', async () => {
  show('register');
  await fill('not-an-email', 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address.');
  expect(ep.register).not.toHaveBeenCalled();
});

test('successful login calls signIn with the user', async () => {
  ep.login.mockResolvedValue({ id: 'u1', email: 'a@b.co' });
  show('login');
  await fill('A@b.co ', 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(ep.login).toHaveBeenCalledWith('A@b.co', 'password123');
  expect(signIn).toHaveBeenCalledWith({ id: 'u1', email: 'a@b.co' });
});

test('wrong email or password shows its message', async () => {
  ep.login.mockRejectedValue(new ApiError(401, 'invalid_credentials'));
  show('login');
  await fill('a@b.co', 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password.');
});

test('email_taken on register shows its message with a link to sign in', async () => {
  ep.register.mockRejectedValue(new ApiError(409, 'email_taken'));
  show('register');
  await fill('a@b.co', 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('An account with this email already exists. Sign in instead.');
  expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
});

test('too_many_attempts shows its message', async () => {
  ep.login.mockRejectedValue(new ApiError(429, 'too_many_attempts'));
  show('login');
  await fill('a@b.co', 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts. Try again in a few minutes.');
});

test('a network failure shows the server message', async () => {
  ep.login.mockRejectedValue(new TypeError('Failed to fetch'));
  show('login');
  await fill('a@b.co', 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
});

test('language toggle switches the page to Arabic and sets dir rtl', async () => {
  show('login');
  await userEvent.click(screen.getByRole('button', { name: 'Switch to Arabic' }));
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('تسجيل الدخول');
  expect(document.documentElement.dir).toBe('rtl');
});
