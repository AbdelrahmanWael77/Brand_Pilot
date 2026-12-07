import { test, expect, vi, afterEach } from 'vitest';
import { api, ApiError, setUnauthorizedHandler } from './client.ts';
import { getMe } from './endpoints.ts';

const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } }));
afterEach(() => { vi.unstubAllGlobals(); setUnauthorizedHandler(() => {}); });

test('sends JSON with content-type; a string body is sent unchanged', async () => {
  const f = reply(200, { ok: true });
  vi.stubGlobal('fetch', f);
  await api('POST', '/api/x', { a: 1 });
  expect(f.mock.calls[0][1]!).toMatchObject({ method: 'POST', body: '{"a":1}', headers: { 'content-type': 'application/json' } });
  await api('PUT', '/api/y', '{"raw":true}', { keepalive: true });
  expect(f.mock.calls[1][1]!).toMatchObject({ body: '{"raw":true}', keepalive: true });
});

test('a GET has no body and no content-type', async () => {
  const f = reply(200, { ok: true });
  vi.stubGlobal('fetch', f);
  expect(await api('GET', '/api/z')).toEqual({ ok: true });
  expect(f.mock.calls[0][1]!.body).toBeUndefined();
  expect(f.mock.calls[0][1]!.headers).toEqual({});
});

test('error carries status, code from JSON and retryAfter from the header', async () => {
  vi.stubGlobal('fetch', reply(429, { error: 'too_many_attempts' }, { 'retry-after': '30' }));
  const e = await api('POST', '/api/auth/login', {}).catch((x) => x);
  expect(e).toBeInstanceOf(ApiError);
  expect(e).toMatchObject({ status: 429, code: 'too_many_attempts', retryAfter: 30 });
});

test('401 calls the unauthorized handler, then throws ApiError 401', async () => {
  vi.stubGlobal('fetch', reply(401, { error: 'unauthenticated' }));
  const h = vi.fn();
  setUnauthorizedHandler(h);
  const e = await api('GET', '/api/companies').catch((x) => x);
  expect(h).toHaveBeenCalledOnce();
  expect(e).toMatchObject({ status: 401 });
});

test('getMe returns null on 401 and does not call the handler', async () => {
  vi.stubGlobal('fetch', reply(401, { error: 'unauthenticated' }));
  const h = vi.fn();
  setUnauthorizedHandler(h);
  expect(await getMe()).toBeNull();
  expect(h).not.toHaveBeenCalled();
});

test('getMe returns the user when signed in', async () => {
  vi.stubGlobal('fetch', reply(200, { user: { id: 'u1', email: 'a@b.co' } }));
  expect(await getMe()).toEqual({ id: 'u1', email: 'a@b.co' });
});

test('every request carries a timeout signal', async () => {
  const f = reply(200, { ok: true });
  vi.stubGlobal('fetch', f);
  await api('GET', '/api/z');
  expect(f.mock.calls[0][1]!.signal).toBeInstanceOf(AbortSignal);
});

test('getMe carries a timeout signal too', async () => {
  const f = reply(200, { user: { id: 'u1', email: 'a@b.co' } });
  vi.stubGlobal('fetch', f);
  await getMe();
  expect(f.mock.calls[0][1]!.signal).toBeInstanceOf(AbortSignal);
});

/* ---- Plan 2 review fixes ---- */
test('a caller can give a longer timeout (AI and website reading take longer than 30 s)', async () => {
  vi.stubGlobal('fetch', reply(200, { ok: true }));
  const spy = vi.spyOn(AbortSignal, 'timeout');
  await api('POST', '/api/x', {}, { timeoutMs: 150000 });
  expect(spy).toHaveBeenLastCalledWith(150000);
  await api('GET', '/api/y');
  expect(spy).toHaveBeenLastCalledWith(30000);
  spy.mockRestore();
});

test('AI extraction waits up to 150 s and website reading up to 120 s', async () => {
  vi.stubGlobal('fetch', reply(200, { facts: [] }));
  const spy = vi.spyOn(AbortSignal, 'timeout');
  const E = await import('./endpoints.ts');
  await E.extractFacts('c1', { title: 't', kind: 'document', text: 'x', lang: 'en' });
  expect(spy).toHaveBeenLastCalledWith(150000);
  await E.websitePages('c1', 'https://x.example');
  expect(spy).toHaveBeenLastCalledWith(120000);
  await E.fetchUrl('c1', 'https://x.example');
  expect(spy).toHaveBeenLastCalledWith(120000);
  await E.websiteBrand('c1', 'https://x.example');
  expect(spy).toHaveBeenLastCalledWith(120000);
  spy.mockRestore();
});
