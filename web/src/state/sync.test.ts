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
