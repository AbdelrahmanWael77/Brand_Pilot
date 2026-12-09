/* The recommendations (the server audit), cached per company: the old recsKey / recsLoad / recsGet / audit
   (public/index.html 2786–2792). The key is what the server holds for the company (the save fingerprint), the period
   and the language. As in the old page: one request at a time per company; while a new key loads, the previous
   list stays visible (not "ok"); an error is retried only after 10 s. Server state: never saved in the company. */
import { useEffect } from 'react';
import { create } from 'zustand';
import { getAudit } from '../api/endpoints.ts';
import type { AuditItem } from '../ui/Evidence.tsx';
import { useApp } from './store.ts';

type Entry = { key?: string; all?: AuditItem[]; items?: AuditItem[]; period?: { from: string; to: string } | null; at?: number; busy?: boolean; err?: boolean };
export type RecsView = { items: AuditItem[]; all: AuditItem[]; ok: boolean; loading: boolean; err: boolean; period: Entry['period'] };

export const useRecs = create<{ e: Record<string, Entry> }>()(() => ({ e: {} }));
const put = (cid: string, v: Entry) => useRecs.setState((s) => ({ e: { ...s.e, [cid]: v } }));

export function recsKey(cid: string, range: string, lang: string): string | undefined {
  const v = useApp.getState().saved[cid];
  return v === undefined ? undefined : v + '|' + range + '|' + lang;
}

/** Starts a request when the key changed, nothing is cached, or the last one failed more than 10 s ago. */
export function recsEnsure(cid: string, range: string, lang: 'en' | 'ar'): void {
  const key = recsKey(cid, range, lang);
  const e = useRecs.getState().e[cid];
  if (key === undefined || (e && e.busy)) return;
  if (e && e.key === key && !(e.err && Date.now() - (e.at || 0) > 10000)) return;
  put(cid, { ...(e || {}), busy: true });
  getAudit(cid, range, lang).then(
    (r) => put(cid, { key, all: r.items, items: r.items.filter((x) => !x.rule), period: r.period, at: Date.now() }),
    () => put(cid, { ...(useRecs.getState().e[cid] || {}), key, err: true, busy: false, at: Date.now() }),
  );
}

/** What a screen shows for this key (no request). */
export function recsView(cid: string, range: string, lang: string, e: Entry | undefined = useRecs.getState().e[cid]): RecsView {
  const key = recsKey(cid, range, lang);
  const fresh = !!(e && e.items && e.key === key && !e.err);
  return { items: (e && e.items) || [], all: (e && e.all) || [], ok: fresh, loading: !fresh && !(e && e.err && !e.busy), err: !!(e && e.err && !e.busy), period: e && e.period };
}

/** The recommendations of a company for the chosen period and language, loading them when needed. */
export function useRecsFor(cid: string): RecsView {
  const range = useApp((s) => s.range);
  const lang = useApp((s) => s.lang);
  const saved = useApp((s) => s.saved[cid]);
  const e = useRecs((s) => s.e[cid]);
  useEffect(() => {
    recsEnsure(cid, range, lang);
    if (e && e.err && !e.busy) {
      const t = setTimeout(() => recsEnsure(cid, range, lang), Math.max(0, 10001 - (Date.now() - (e.at || 0))));
      return () => clearTimeout(t);
    }
  }, [cid, range, lang, saved, e]);
  return recsView(cid, range, lang, e);
}
