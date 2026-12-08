/* Meta, Google and Canva connection status per company: server state, never saved in the company (the old SRV.meta,
   SRV.google, SRV.gopt, SRV.gpick, SRV.canva and their busy flags; metaInfo 3563, googleInfo 3566, googleOpts 3567,
   canvaInfo 3895). Fetched once per company; null while loading. The old page waited until the company existed on
   the server (SYNC.sent); here every company is created on the server first, so no wait is needed. */
import { create } from 'zustand';
import * as ep from '../api/endpoints.ts';
import type { CanvaInfo, GoogleInfo, MetaInfo } from '../api/endpoints.ts';

export type GOpt = { st: 'idle' | 'load' | 'ok' | 'err'; code?: number; properties?: { id: string; name: string; account?: string }[]; sites?: { url: string }[]; ev: Record<string, string[] | null> };
type Kind = 'meta' | 'google' | 'canva';
export type Links = {
  meta: Record<string, MetaInfo | null>;
  google: Record<string, GoogleInfo | null>;
  canva: Record<string, CanvaInfo | null>;
  gopt: Record<string, GOpt>;
  /** the GA4 property picked in the select, before "Save choice" */
  gpick: Record<string, string>;
  busy: { meta?: string; google?: { cid: string; k: 'ga4' | 'gsc' }; canva?: string };
};

const empty = (): Links => ({ meta: {}, google: {}, canva: {}, gopt: {}, gpick: {}, busy: {} });
export const useLinks = create<Links>()(empty);

/** Forgets every cached status (after a return from a provider, as metaReturn did), keeping busy flags. */
export const resetLinks = () => useLinks.setState((s) => ({ ...empty(), busy: s.busy }));

/* looked up on use, so a module that only shows return messages does not need the endpoints */
const GET = <K extends Kind>(k: K) => ({ meta: ep.metaInfo, google: ep.googleInfo, canva: ep.canvaInfo })[k] as (id: string) => Promise<Links[K][string]>;

/** The connection status of company `cid`: fetched on first use; null while loading. A failed request reads as
 *  "not configured" with err. */
export function linkInfo<K extends Kind>(kind: K, cid: string): Links[K][string] | null {
  const cur = (useLinks.getState()[kind] as Record<string, Links[K][string] | null | undefined>)[cid];
  if (cur !== undefined) return cur;
  const put = (v: unknown) => useLinks.setState((s) => ({ [kind]: { ...s[kind], [cid]: v } }) as Partial<Links>);
  put(null);
  GET(kind)(cid).then(put, () => put({ configured: false, connected: false, err: true }));
  return null;
}

/** Sets a company's status after a call that returns it (Google save) or clears it (disconnect). */
export const setLink = <K extends Kind>(kind: K, cid: string, v: Links[K][string] | undefined) =>
  useLinks.setState((s) => {
    const m = { ...s[kind] } as Record<string, unknown>;
    if (v === undefined) delete m[cid]; else m[cid] = v;
    return { [kind]: m } as Partial<Links>;
  });

/** What this Google account can read (properties, sites) and, for a property, its key events — each fetched once. */
export function googleOpts(cid: string, prop: string | null | undefined): GOpt {
  const get = () => useLinks.getState().gopt[cid] || { st: 'idle', ev: {} };
  const put = (f: (e: GOpt) => GOpt) => useLinks.setState((s) => ({ gopt: { ...s.gopt, [cid]: f(s.gopt[cid] || { st: 'idle', ev: {} }) } }));
  if (get().st === 'idle') {
    put((e) => ({ ...e, st: 'load' }));
    ep.googleOptions(cid).then((r) => put((e) => ({ ...e, properties: r.properties, sites: r.sites, st: 'ok' })), (x) => put((e) => ({ ...e, st: 'err', code: (x as { status?: number }).status })));
  }
  const e = get();
  if (prop && e.st === 'ok' && e.ev[prop] === undefined) {
    put((o) => ({ ...o, ev: { ...o.ev, [prop]: null } }));
    ep.googleOptions(cid, prop).then((r) => put((o) => ({ ...o, ev: { ...o.ev, [prop]: r.keyEvents || [] } })), () => put((o) => ({ ...o, ev: { ...o.ev, [prop]: [] } })));
  }
  return get();
}

/* What the provider's return code means ([en, ar, toast kind]): copied from META_BACK 3564, GOOGLE_BACK 3584, CANVA_BACK 3896. */
type Back = Record<string, [string, string, '' | 'ok' | 'err']>;
export const META_BACK: Back = { connected: ['Meta connected. Press “Sync last 90 days” to bring in your posts.', 'تم الاتصال بـ Meta. اضغط «زامن آخر 90 يوماً» لجلب منشوراتك.', 'ok'], no_pages: ['Meta connected, but it returned no Pages you manage. Connect again and tick your Pages on Meta’s screen.', 'تم الاتصال بـ Meta لكنها لم تُرجع أي صفحة تديرها. اتصل مجدداً وحدد صفحاتك في شاشة Meta.', 'err'], denied: ['The Meta connection was cancelled. Nothing was connected.', 'أُلغي الاتصال بـ Meta. لم يتم أي اتصال.', ''], invalid: ['That Meta connection link expired or belongs to another session. Start again from here.', 'انتهت صلاحية رابط الاتصال بـ Meta أو يخص جلسة أخرى. ابدأ من هنا مجدداً.', 'err'], failed: ['Meta did not complete the connection. Try again in a moment.', 'لم تُكمل Meta الاتصال. حاول بعد قليل.', 'err'], not_configured: ['Meta is not set up on this server yet.', 'لم يُعَدّ Meta على هذا الخادم بعد.', 'err'], signin: ['Your session ended before Meta returned. Sign in and connect again.', 'انتهت جلستك قبل عودة Meta. سجّل الدخول واتصل مجدداً.', 'err'] };
export const GOOGLE_BACK: Back = { connected: ['Google connected. Choose your GA4 property and Search Console site, then sync.', 'تم الاتصال بـ Google. اختر خاصية GA4 وموقع Search Console ثم زامن.', 'ok'], no_refresh: ['Google did not grant lasting access. Connect again and allow access.', 'لم تمنح Google وصولاً دائماً. اتصل مجدداً واسمح بالوصول.', 'err'], no_scope: ['Access to Analytics and Search Console was not allowed. Connect again and tick both.', 'لم يُسمح بالوصول إلى Analytics وSearch Console. اتصل مجدداً وحدد الاثنين.', 'err'], denied: ['The Google connection was cancelled. Nothing was connected.', 'أُلغي الاتصال بـ Google. لم يتم أي اتصال.', ''], invalid: ['That Google connection link expired or belongs to another session. Start again from here.', 'انتهت صلاحية رابط الاتصال بـ Google أو يخص جلسة أخرى. ابدأ من هنا مجدداً.', 'err'], failed: ['Google did not complete the connection. Try again in a moment.', 'لم تُكمل Google الاتصال. حاول بعد قليل.', 'err'], not_configured: ['Google is not set up on this server yet.', 'لم يُعَدّ Google على هذا الخادم بعد.', 'err'], signin: ['Your session ended before Google returned. Sign in and connect again.', 'انتهت جلستك قبل عودة Google. سجّل الدخول واتصل مجدداً.', 'err'] };
export const CANVA_BACK: Back = { connected: ['Canva connected.', 'تم الاتصال بـ Canva.', 'ok'], no_refresh: ['Canva did not grant lasting access. Connect again and allow access.', 'لم تمنح Canva وصولاً دائماً. اتصل مجدداً واسمح بالوصول.', 'err'], denied: ['The Canva connection was cancelled. Nothing was connected.', 'أُلغي الاتصال بـ Canva. لم يتم أي اتصال.', ''], invalid: ['That Canva connection link expired or belongs to another session. Start again from here.', 'انتهت صلاحية رابط الاتصال بـ Canva أو يخص جلسة أخرى. ابدأ من هنا مجدداً.', 'err'], failed: ['Canva did not complete the connection. Try again in a moment.', 'لم تُكمل Canva الاتصال. حاول بعد قليل.', 'err'], not_configured: ['Canva is not set up on this server yet.', 'لم يُعَدّ Canva على هذا الخادم بعد.', 'err'], signin: ['Your session ended before Canva returned. Sign in and connect again.', 'انتهت جلستك قبل عودة Canva. سجّل الدخول واتصل مجدداً.', 'err'] };
