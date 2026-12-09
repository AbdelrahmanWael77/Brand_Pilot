import { ApiError } from '../api/client.ts';
import type { PutStateResult } from '../api/endpoints.ts';
import { companyBody, type Company } from './company.ts';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
/** too_large: the server refused the company (413, the 5 MB limit); retry: a save failed and will be tried again. */
export type SaveFailure = 'too_large' | 'retry';
export type SyncDeps = {
  putState(id: string, body: string, keepalive?: boolean): Promise<PutStateResult>;
  onStatus(s: SaveStatus): void;
  onDowngrade(id: string, ids: string[]): void;
  onFail?(kind: SaveFailure): void;
  /** after each successful PUT of a company (the old page ran decSync here) */
  onSaved?(id: string): void;
  /** whenever the body the server holds for a company is known (after a PUT, or from loading it) */
  onSent?(id: string, body: string): void;
};

const DEBOUNCE_MS = 800;
const RETRY_MS = 5000;
/** Browsers cap the bodies of all keepalive requests in flight together (64 KB, in bytes). */
const KEEPALIVE_BUDGET = 60000;
const bytes = (s: string) => new TextEncoder().encode(s).length;

/** Saves companies whole, the way the old page does: one PUT per company after edits pause for 800 ms,
 *  never a PUT of an unchanged body, a retry after 5 s on failure. A company the server refuses
 *  (413 too large, 400, 404 gone) never blocks the others: a 413 stays queued (it fails again until the user
 *  makes it smaller), a 400/404 is dropped. A network error, 5xx or 401 stops the round. */
export function createSync(deps: SyncDeps) {
  const pending = new Map<string, Company>();
  /** companies whose pending change only clears recorded decisions: saved, but no new approval round after */
  const quiet = new Set<string>();
  const sent = new Map<string, string>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running: Promise<boolean> | null = null;
  /** The last status reported, so an error is cleared once nothing is left unsaved. */
  let last: SaveStatus = 'idle';
  const report = (s: SaveStatus) => { last = s; deps.onStatus(s); };

  const clearTimer = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  const arm = (ms: number) => {
    clearTimer();
    timer = setTimeout(() => { void flush(); }, ms);
  };
  const done = (id: string, c: Company, body: string) => {
    sent.set(id, body);
    deps.onSent?.(id, body);
    if (pending.get(id) === c) pending.delete(id);
  };

  /** One round over the queue; true when nothing is left unsaved. */
  async function run(): Promise<boolean> {
    let put = false, failed = false;
    for (const [id, c] of [...pending]) {
      const body = companyBody(c);
      if (body === sent.get(id)) {
        pending.delete(id);
        continue;
      }
      report('saving');
      try {
        const r = await deps.putState(id, body, false);
        done(id, c, body);
        put = true;
        const down = r?.knowledge?.downgraded;
        if (down && down.length) deps.onDowngrade(id, down);
        if (quiet.has(id)) quiet.delete(id);
        else deps.onSaved?.(id);
      } catch (e) {
        failed = true;
        const status = e instanceof ApiError ? e.status : 0;
        if (status === 413) {
          deps.onFail?.('too_large');
          continue;
        }
        if (status === 400 || status === 404) {
          if (pending.get(id) === c) pending.delete(id);
          continue;
        }
        report('error');
        if (status !== 401) {
          deps.onFail?.('retry');
          arm(RETRY_MS);
        }
        return false;
      }
    }
    if (failed) report('error');
    else if (put || (last === 'error' && pending.size === 0)) report('saved');
    return pending.size === 0;
  }

  /** The page is being hidden or closed: start every PUT at once (no waiting on a save in flight, whose reply
   *  may never come), with keepalive while the bytes sent this way fit the browser's budget. */
  async function sendNow(): Promise<boolean> {
    clearTimer();
    let budget = KEEPALIVE_BUDGET;
    const jobs: Promise<unknown>[] = [];
    for (const [id, c] of [...pending]) {
      const body = companyBody(c);
      if (body === sent.get(id)) {
        pending.delete(id);
        continue;
      }
      const size = bytes(body);
      const keepalive = size < budget;
      if (keepalive) budget -= size;
      jobs.push(deps.putState(id, body, keepalive).then(() => done(id, c, body)));
    }
    const results = await Promise.allSettled(jobs);
    if (results.some((r) => r.status === 'rejected')) arm(RETRY_MS);
    return pending.size === 0;
  }

  /** Send every pending company now; resolves true when nothing is left unsaved. */
  async function flush(opts: { keepalive?: boolean } = {}): Promise<boolean> {
    if (opts.keepalive) return sendNow();
    clearTimer();
    while (running) await running;
    running = run();
    try {
      return await running;
    } finally {
      running = null;
    }
  }

  return {
    schedule(c: Company, opts: { quiet?: boolean } = {}): void {
      if (opts.quiet) { if (!pending.has(c.id)) quiet.add(c.id); } else quiet.delete(c.id);
      pending.set(c.id, c);
      arm(DEBOUNCE_MS);
    },
    flush,
    /** What the server already holds for this company (set after loading it), so an unchanged company is not re-sent. */
    markSent(id: string, body: string): void {
      sent.set(id, body);
      deps.onSent?.(id, body);
    },
    /** Stop the retry timer (the session is gone); the queue is kept. */
    stop(): void {
      clearTimer();
    },
    /** The unsent companies; empties the queue and forgets what was sent (a new session starts clean). */
    takePending(): Company[] {
      const left = [...pending.values()];
      clearTimer();
      pending.clear();
      sent.clear();
      return left;
    },
  };
}
