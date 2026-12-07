import { ApiError } from '../api/client.ts';
import type { PutStateResult } from '../api/endpoints.ts';
import { companyBody, type Company } from './company.ts';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
export type SyncDeps = {
  putState(id: string, body: string, keepalive?: boolean): Promise<PutStateResult>;
  onStatus(s: SaveStatus): void;
  onDowngrade(id: string, ids: string[]): void;
};

const DEBOUNCE_MS = 800;
const RETRY_MS = 5000;
/** Browsers cap keepalive request bodies (64 KB); bigger saves on tab close go without it. */
const KEEPALIVE_MAX = 60000;

/** Saves companies whole, the way the old page does: one PUT per company after edits pause for 800 ms,
 *  never a PUT of an unchanged body, a retry after 5 s on failure (not for 413 too large or 401 signed out). */
export function createSync(deps: SyncDeps) {
  const pending = new Map<string, Company>();
  const sent = new Map<string, string>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running: Promise<void> | null = null;

  const arm = (ms: number) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { void flush(); }, ms);
  };

  async function run(keepalive: boolean): Promise<void> {
    let put = false;
    for (const [id, c] of [...pending]) {
      const body = companyBody(c);
      if (body === sent.get(id)) {
        pending.delete(id);
        continue;
      }
      deps.onStatus('saving');
      try {
        const r = await deps.putState(id, body, keepalive && body.length < KEEPALIVE_MAX);
        sent.set(id, body);
        if (pending.get(id) === c) pending.delete(id);
        put = true;
        const down = r?.knowledge?.downgraded;
        if (down && down.length) deps.onDowngrade(id, down);
      } catch (e) {
        deps.onStatus('error');
        const status = e instanceof ApiError ? e.status : 0;
        if (status !== 413 && status !== 401) arm(RETRY_MS);
        return;
      }
    }
    if (put) deps.onStatus('saved');
  }

  /** Send every pending company now. Concurrent calls wait for the running save, then send what is left. */
  async function flush(opts: { keepalive?: boolean } = {}): Promise<void> {
    if (timer) { clearTimeout(timer); timer = null; }
    while (running) await running;
    running = run(!!opts.keepalive);
    try { await running; } finally { running = null; }
  }

  return {
    schedule(c: Company): void {
      pending.set(c.id, c);
      arm(DEBOUNCE_MS);
    },
    flush,
    /** What the server already holds for this company (set after loading it), so an unchanged company is not re-sent. */
    markSent(id: string, body: string): void {
      sent.set(id, body);
    },
  };
}
