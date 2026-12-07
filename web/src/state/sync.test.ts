import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { createSync } from './sync.ts';
import { normalizeCompany, companyBody } from './company.ts';
import { ApiError } from '../api/client.ts';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const setup = (put = vi.fn(async (_id: string, _body: string, _ka?: boolean) => ({ ok: true as const, updatedAt: 't' }))) => {
  const onStatus = vi.fn(), onDowngrade = vi.fn();
  const sync = createSync({ putState: put, onStatus, onDowngrade });
  return { sync, put, onStatus, onDowngrade };
};
const co = (name: string, extra = {}) => ({ ...normalizeCompany({ name, ...extra }), id: 'c1' });

test('three edits within 800 ms make one PUT with the last version', async () => {
  const { sync, put, onStatus } = setup();
  sync.schedule(co('A'));
  await vi.advanceTimersByTimeAsync(300);
  sync.schedule(co('B'));
  await vi.advanceTimersByTimeAsync(300);
  sync.schedule(co('C'));
  await vi.advanceTimersByTimeAsync(799);
  expect(put).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(put).toHaveBeenCalledOnce();
  expect(put.mock.calls[0][0]).toBe('c1');
  expect(JSON.parse(put.mock.calls[0][1]).name).toBe('C');
  expect(onStatus).toHaveBeenLastCalledWith('saved');
});

test('an unchanged body is not PUT again', async () => {
  const { sync, put } = setup();
  const c = co('A');
  sync.markSent('c1', companyBody(c));
  sync.schedule(c);
  await vi.advanceTimersByTimeAsync(800);
  expect(put).not.toHaveBeenCalled();
});

test('a failed PUT sets error and retries after 5000 ms', async () => {
  const put = vi.fn().mockRejectedValueOnce(new ApiError(500)).mockResolvedValue({ ok: true, updatedAt: 't' });
  const { sync, onStatus } = setup(put);
  sync.schedule(co('A'));
  await vi.advanceTimersByTimeAsync(800);
  expect(onStatus).toHaveBeenLastCalledWith('error');
  await vi.advanceTimersByTimeAsync(4999);
  expect(put).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(put).toHaveBeenCalledTimes(2);
  expect(onStatus).toHaveBeenLastCalledWith('saved');
});

test('a 413 is not retried', async () => {
  const put = vi.fn().mockRejectedValue(new ApiError(413, 'too_large'));
  const { sync, onStatus } = setup(put);
  sync.schedule(co('A'));
  await vi.advanceTimersByTimeAsync(800 + 20000);
  expect(put).toHaveBeenCalledTimes(1);
  expect(onStatus).toHaveBeenLastCalledWith('error');
});

test('keepalive is used only under 60000 characters', async () => {
  const { sync, put } = setup();
  sync.schedule(co('small'));
  await sync.flush({ keepalive: true });
  expect(put.mock.calls[0][2]).toBe(true);
  sync.schedule(co('big', { notes: 'x'.repeat(60000) }));
  await sync.flush({ keepalive: true });
  expect(put.mock.calls[1][2]).toBe(false);
});

test('flush sends a pending edit at once, without waiting for the debounce', async () => {
  const { sync, put } = setup();
  sync.schedule(co('A'));
  await sync.flush();
  expect(put).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(2000);
  expect(put).toHaveBeenCalledOnce();
});

test('a downgraded list in the reply calls onDowngrade', async () => {
  const put = vi.fn().mockResolvedValue({ ok: true, updatedAt: 't', knowledge: { downgraded: ['f1'] } });
  const { sync, onDowngrade } = setup(put);
  sync.schedule(co('A'));
  await sync.flush();
  expect(onDowngrade).toHaveBeenCalledWith('c1', ['f1']);
});

/* ---- final-review fixes ---- */
const two = () => [({ ...normalizeCompany({ name: 'A' }), id: 'a' }), ({ ...normalizeCompany({ name: 'B' }), id: 'b' })];

test('a company that is too large does not block saving another company', async () => {
  const put = vi.fn(async (id: string) => { if (id === 'a') throw new ApiError(413, 'too_large'); return { ok: true as const, updatedAt: 't' }; });
  const onFail = vi.fn();
  const sync = createSync({ putState: put, onStatus: vi.fn(), onDowngrade: vi.fn(), onFail });
  const [a, b] = two();
  sync.schedule(a); sync.schedule(b);
  expect(await sync.flush()).toBe(false);
  expect(put.mock.calls.map((c) => c[0])).toEqual(['a', 'b']);
  expect(onFail).toHaveBeenCalledWith('too_large');
  await vi.advanceTimersByTimeAsync(20000);
  expect(put).toHaveBeenCalledTimes(2);
});

test('a company the server no longer knows (404) is dropped; others still save', async () => {
  const put = vi.fn(async (id: string) => { if (id === 'a') throw new ApiError(404, 'not_found'); return { ok: true as const, updatedAt: 't' }; });
  const sync = createSync({ putState: put, onStatus: vi.fn(), onDowngrade: vi.fn(), onFail: vi.fn() });
  const [a, b] = two();
  sync.schedule(a); sync.schedule(b);
  await sync.flush();
  expect(put).toHaveBeenCalledTimes(2);
  expect(await sync.flush()).toBe(true);
  expect(put).toHaveBeenCalledTimes(2);
});

test('flush reports false while an edit is unsaved and true once saved', async () => {
  const put = vi.fn().mockRejectedValueOnce(new ApiError(500)).mockResolvedValue({ ok: true, updatedAt: 't' });
  const sync = createSync({ putState: put, onStatus: vi.fn(), onDowngrade: vi.fn(), onFail: vi.fn() });
  sync.schedule(co('A'));
  expect(await sync.flush()).toBe(false);
  expect(await sync.flush()).toBe(true);
});

test('an edit made while a PUT is in flight is sent after it', async () => {
  let release: () => void = () => {};
  const put = vi.fn()
    .mockImplementationOnce(() => new Promise((r) => { release = () => r({ ok: true, updatedAt: 't' }); }))
    .mockResolvedValue({ ok: true, updatedAt: 't' });
  const sync = createSync({ putState: put, onStatus: vi.fn(), onDowngrade: vi.fn(), onFail: vi.fn() });
  sync.schedule(co('A'));
  const first = sync.flush();
  sync.schedule(co('B'));
  release();
  await first;
  await vi.advanceTimersByTimeAsync(800);
  expect(put).toHaveBeenCalledTimes(2);
  expect(JSON.parse(put.mock.calls[1][1]).name).toBe('B');
});

test('a keepalive flush sends every company at once, even while a PUT is in flight', async () => {
  const put = vi.fn()
    .mockImplementationOnce(() => new Promise(() => {}))
    .mockResolvedValue({ ok: true, updatedAt: 't' });
  const sync = createSync({ putState: put, onStatus: vi.fn(), onDowngrade: vi.fn(), onFail: vi.fn() });
  sync.schedule(co('old'));
  void sync.flush();
  await vi.advanceTimersByTimeAsync(0);
  const [a, b] = two();
  sync.schedule({ ...a, id: 'c1', name: 'newer' });
  sync.schedule(b);
  void sync.flush({ keepalive: true });
  await vi.advanceTimersByTimeAsync(0);
  expect(put.mock.calls.slice(1).map((c) => [c[0], c[2]])).toEqual([['c1', true], ['b', true]]);
});

test('the keepalive budget counts UTF-8 bytes across all PUTs of one flush', async () => {
  const { sync, put } = setup();
  sync.schedule({ ...normalizeCompany({ name: 'ع', notes: 'ع'.repeat(35000) }), id: 'ar' });
  await sync.flush({ keepalive: true });
  expect(put.mock.calls[0][2]).toBe(false);
  const [a, b] = two();
  sync.schedule({ ...a, notes: 'x'.repeat(35000) });
  sync.schedule({ ...b, notes: 'x'.repeat(35000) });
  await sync.flush({ keepalive: true });
  expect(put.mock.calls.slice(1).map((c) => c[2])).toEqual([true, false]);
});

test('takePending returns unsent edits and empties the queue', async () => {
  const { sync, put } = setup();
  sync.schedule(co('A'));
  const left = sync.takePending();
  expect(left.map((c) => c.name)).toEqual(['A']);
  await vi.advanceTimersByTimeAsync(5000);
  expect(put).not.toHaveBeenCalled();
  expect(await sync.flush()).toBe(true);
});

test('after a failure, a round that leaves nothing unsaved clears the error', async () => {
  const put = vi.fn().mockRejectedValueOnce(new ApiError(500));
  const { sync, onStatus } = setup(put);
  const original = co('A');
  sync.markSent('c1', companyBody(original));
  sync.schedule(co('B'));
  await sync.flush();
  expect(onStatus).toHaveBeenLastCalledWith('error');
  sync.schedule(original);
  expect(await sync.flush()).toBe(true);
  expect(put).toHaveBeenCalledTimes(1);
  expect(onStatus).toHaveBeenLastCalledWith('saved');
});
