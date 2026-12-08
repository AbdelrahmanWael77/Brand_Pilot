/* Meta, Google and Canva actions, ported from public/index.html 5236–5261 (googleStart, googleSave, googleSync,
   googleOff, metaStart, metaSync, metaOff) and 3961–3963 (canvaConnect, canvaCheck, canvaOff). Every action takes the
   company it started in (cid); synced rows go through importData in one updateCompany(cid, …). */
import * as ep from '../api/endpoints.ts';
import type { ApiError } from '../api/client.ts';
import { importRows, wantsTag } from '../lib/dataImport.ts';
import type { DataRow } from '../lib/dataParse.ts';
import { arabDigits, today } from '../lib/format.ts';
import { askBox } from '../ui/ask.tsx';
import { toast } from '../ui/toast.ts';
import { setLink, useLinks, type Links } from './links.ts';
import { useApp } from './store.ts';
import { useWork } from './work.ts';

type L = (en: string, ar?: string) => string;
export type SyncCtx = { L: L; lang: 'en' | 'ar'; onData?: boolean };

/** Leaving for the provider's consent screen (a test hook). */
export const nav = { assign: (u: string) => location.assign(u) };

const status = (e: unknown) => (e as ApiError)?.status;
const tagged = (r: DataRow) => !!(r.theme || r.theme_ok);
const busy = (p: Partial<Links['busy']>) => useLinks.setState((s) => ({ busy: { ...s.busy, ...p } }));
const patch = <K extends 'meta' | 'google'>(k: K, cid: string, p: Record<string, unknown>) => {
  const cur = useLinks.getState()[k][cid];
  if (cur) setLink(k, cid, { ...cur, ...p } as never);
};
const same = (m: string) => /already imported|سبق استيراد/.test(m);

/* ---- Google ---- */

export async function googleStart(cid: string, L: L): Promise<void> {
  try { nav.assign((await ep.googleStart(cid)).url); } catch (e) {
    toast(status(e) === 503 ? L('Google is not set up on this server yet.', 'لم يُعَدّ Google على هذا الخادم بعد.') : L('The Google connection could not be started right now. Try again in a moment.', 'تعذّر بدء الاتصال بـ Google الآن. حاول بعد قليل.'), 'err');
  }
}

/** Saves the GA4 property / key event or the Search Console site; the other choice is kept as it is. */
export async function googleSave(cid: string, choice: { gaProperty?: string | null; keyEvent?: string | null; gscSite?: string | null }, L: L): Promise<void> {
  const gi = useLinks.getState().google[cid] || ({} as ep.GoogleInfo);
  const body = 'gscSite' in choice
    ? { gaProperty: gi.gaProperty || null, keyEvent: gi.keyEvent || null, gscSite: choice.gscSite || null }
    : { gaProperty: choice.gaProperty || null, keyEvent: choice.keyEvent || null, gscSite: gi.gscSite || null };
  try {
    setLink('google', cid, await ep.googleSave(cid, body));
    useLinks.setState((s) => { const g = { ...s.gpick }; delete g[cid]; return { gpick: g }; });
    toast(L('Choice saved. You can sync now.', 'حُفظ الاختيار. يمكنك المزامنة الآن.'), 'ok');
  } catch (e) {
    toast(status(e) === 409 ? L('Google no longer accepts the saved permission. Connect again.', 'لم تعد Google تقبل الإذن المحفوظ. اتصل مجدداً.') : L('That choice could not be saved. Pick again from the list.', 'تعذّر حفظ هذا الاختيار. اختر مجدداً من القائمة.'), 'err');
    if (status(e) === 409) patch('google', cid, { needsReconnect: true });
  }
}

/** Sync: rows go through importData (origin google-api); earlier rows of the same dataset for the synced days are
 *  replaced, so a day is never counted twice (also when it came from a file). */
export async function googleSync(cid: string, k: 'ga4' | 'gsc', ctx: SyncCtx): Promise<void> {
  const { L, lang } = ctx;
  if (useLinks.getState().busy.google) return;
  busy({ google: { cid, k } });
  const name = k === 'ga4' ? 'GA4' : 'Search Console';
  try {
    const r = await ep.googleSync(cid, k);
    if (!r.rows.length) toast(L(`${name} returned no data for the last 90 days.`, `لم يُرجع ${name} بيانات لآخر 90 يوماً.`));
    else {
      let msg: [string, '' | 'ok' | 'err'] = ['', ''];
      useApp.getState().updateCompany(cid, (c) => {
        const old = c.data[k].length;
        try {
          const imp = importRows(c, JSON.stringify(r.rows), 'google-api', k + '-sync-' + today() + '.json', k, L, arabDigits(lang, c)).info;
          const before = c.data[k].length;
          c.data[k] = c.data[k].filter((x, i) => i >= old || (x.date as string) < (r.from as string) || (x.date as string) > (r.to as string));
          const repl = before - c.data[k].length;
          msg = [L(`${imp.rows} row(s) synced from ${name} (${r.from} → ${r.to})${repl ? `, ${repl} earlier row(s) for the same days replaced` : ''}${r.capped ? '; stopped at the per-sync limit' : ''}${k === 'ga4' && !r.enquiries ? '. Enquiries are not counted — choose a key event to count them' : ''}.`, `زُومن ${imp.rows} صفاً من ${name} (${r.from} → ${r.to})${repl ? `، واستُبدل ${repl} صفاً سابقاً للأيام نفسها` : ''}${r.capped ? '؛ وتوقفت عند حد المزامنة' : ''}${k === 'ga4' && !r.enquiries ? '. الاستفسارات غير محسوبة — اختر حدثاً رئيسياً لاحتسابها' : ''}.`), 'ok'];
        } catch (e) {
          const m = (e as Error).message;
          msg = same(m) ? [L('Nothing changed since the last sync.', 'لا جديد منذ آخر مزامنة.'), ''] : [m, 'err'];
        }
      });
      toast(msg[0], msg[1]);
    }
    patch('google', cid, { lastSyncAt: new Date().toISOString() });
  } catch (e) {
    const s = status(e);
    if (s === 409) patch('google', cid, { needsReconnect: true });
    toast(s === 409 ? L('Google no longer accepts the saved permission. Connect again.', 'لم تعد Google تقبل الإذن المحفوظ. اتصل مجدداً.')
      : s === 429 ? L('Too many requests to Google in a short time. Try again in a few minutes.', 'طلبات كثيرة إلى Google في وقت قصير. حاول بعد بضع دقائق.')
        : s === 403 ? L('This Google account is not allowed to read that property or site.', 'لا يُسمح لحساب Google هذا بقراءة هذه الخاصية أو الموقع.')
          : L(`The sync with ${name} failed. Try again in a moment.`, `فشلت المزامنة مع ${name}. حاول بعد قليل.`), 'err');
  }
  busy({ google: undefined });
}

export async function googleOff(cid: string, L: L): Promise<void> {
  if (!(await askBox(L('Disconnect Google (GA4 and Search Console)? BrandPilot gives the permission back to Google and forgets it. Data already synced stays until you remove it.', 'فصل Google (GA4 وSearch Console)؟ يعيد BrandPilot الإذن إلى Google وينساه. تبقى البيانات المزامَنة حتى تزيلها.')))) return;
  try {
    await ep.googleOff(cid);
    setLink('google', cid, undefined);
    useLinks.setState((s) => { const g = { ...s.gopt }; delete g[cid]; return { gopt: g }; });
    toast(L('Google disconnected.', 'تم فصل Google.'), 'ok');
  } catch { toast(L('Could not disconnect right now. Try again in a moment.', 'تعذّر الفصل الآن. حاول بعد قليل.'), 'err'); }
}

/* ---- Meta ---- */

export async function metaStart(cid: string, L: L): Promise<void> {
  try { nav.assign((await ep.metaStart(cid)).url); } catch (e) {
    toast(status(e) === 503 ? L('Meta is not set up on this server yet.', 'لم يُعَدّ Meta على هذا الخادم بعد.') : L('The Meta connection could not be started right now. Try again in a moment.', 'تعذّر بدء الاتصال بـ Meta الآن. حاول بعد قليل.'), 'err');
  }
}

/** Sync: rows in the Meta schema go through importData like a file (origin meta-api). A post synced again replaces its
 *  older row and keeps its confirmed theme, so numbers are current and nothing is counted twice. */
export async function metaSync(cid: string, v: string, ctx: SyncCtx): Promise<void> {
  const { L, lang } = ctx;
  const only = v === 'facebook' || v === 'instagram' ? v : null;
  if (useLinks.getState().busy.meta) return;
  busy({ meta: cid });
  try {
    const r = await ep.metaSync(cid, only as string);
    if (only) r.rows = r.rows.filter((x) => x.platform === only);
    if (!r.rows.length) toast(L('Meta returned no posts with statistics for the last 90 days.', 'لم تُرجع Meta منشورات بإحصاءات لآخر 90 يوماً.'));
    else {
      let msg: [string, '' | 'ok' | 'err'] = ['', ''];
      let open = false, untagged = true;
      useApp.getState().updateCompany(cid, (c) => {
        const M = () => c.data.meta as DataRow[];
        const old = M().length;
        try {
          const res = importRows(c, JSON.stringify(r.rows), 'meta-api', (only || 'meta') + '-sync-' + today() + '.json', 'meta', L, arabDigits(lang, c));
          const imp = res.info;
          open = wantsTag('meta', 'meta-api', res.rows);
          const key = (x: DataRow) => x.platform + '|' + x.post_id;
          const fresh = new Set(M().slice(old).filter((x) => x.post_id).map(key));
          const keep = new Map(M().slice(0, old).filter((x) => x.post_id && tagged(x)).map((x) => [key(x), x]));
          M().slice(old).forEach((x) => {
            const o = (x.post_id && keep.get(key(x))) as DataRow | undefined | '' | 0;
            if (o) (['theme', 'theme_ok'] as const).forEach((k) => { if (o[k] !== undefined) x[k] = o[k]; });
          });
          const before = M().length;
          c.data.meta = M().filter((x, i) => i >= old || !x.post_id || !fresh.has(key(x)));
          const repl = before - M().length;
          untagged = M().some((x) => !tagged(x));
          const sk = (r.skipped?.noInsights || 0) + (r.skipped?.errors || 0);
          msg = [L(`${imp.rows} post(s) synced from Meta (${r.from} → ${r.to})${repl ? `, ${repl} older copy(ies) replaced` : ''}${sk ? `; ${sk} without statistics skipped` : ''}${r.capped ? '; stopped at the per-sync limit' : ''}.`, `زُومن ${imp.rows} منشوراً من Meta (${r.from} → ${r.to})${repl ? `، واستُبدلت ${repl} نسخة أقدم` : ''}${sk ? `؛ وتُخطّي ${sk} بلا إحصاءات` : ''}${r.capped ? '؛ وتوقفت عند حد المزامنة' : ''}.`), 'ok'];
        } catch (e) {
          const m = (e as Error).message;
          msg = same(m) ? [L('Nothing changed since the last sync.', 'لا جديد منذ آخر مزامنة.'), ''] : [m, 'err'];
        }
      });
      /* as on the old Data screen: untagged new posts open Tag posts; nothing left untagged closes it */
      if (open && ctx.onData && useWork.getState().dataOn && useApp.getState().active === cid) useWork.setState((w) => ({ tag: { cid, f: null, p: w.tag && w.tag.cid === cid ? w.tag.p : '' } }));
      if (!untagged && useWork.getState().tag?.cid === cid) useWork.setState({ tag: null });
      toast(msg[0], msg[1]);
    }
    patch('meta', cid, { lastSyncAt: new Date().toISOString() });
  } catch (e) {
    const s = status(e);
    if (s === 409) patch('meta', cid, { needsReconnect: true });
    toast(s === 409 ? L('Meta no longer accepts the saved permission. Connect again.', 'لم تعد Meta تقبل الإذن المحفوظ. اتصل مجدداً.')
      : s === 429 ? L('Too many requests to Meta in a short time. Try again in a few minutes.', 'طلبات كثيرة إلى Meta في وقت قصير. حاول بعد بضع دقائق.')
        : L('The sync with Meta failed. Try again in a moment.', 'فشلت المزامنة مع Meta. حاول بعد قليل.'), 'err');
  }
  busy({ meta: undefined });
}

export async function metaOff(cid: string, L: L): Promise<void> {
  if (!(await askBox(L('Disconnect Meta? BrandPilot forgets the saved permission. Data already synced stays until you remove it.', 'فصل Meta؟ ينسى BrandPilot الإذن المحفوظ. تبقى البيانات المزامَنة حتى تزيلها.')))) return;
  try {
    await ep.metaOff(cid);
    setLink('meta', cid, undefined);
    toast(L('Meta disconnected.', 'تم فصل Meta.'), 'ok');
  } catch { toast(L('Could not disconnect right now. Try again in a moment.', 'تعذّر الفصل الآن. حاول بعد قليل.'), 'err'); }
}

/* ---- Canva (per user and company) ---- */

const CANVA_ERR: Record<string, [string, string]> = {
  canva_reauth: ['Canva no longer accepts this connection. Connect again.', 'Canva لم تعد تقبل هذا الاتصال. اتصل مجدداً.'],
  canva_rate_limited: ['Too many requests to Canva. Try again in a few minutes.', 'طلبات كثيرة إلى Canva. حاول بعد دقائق.'],
  canva_forbidden: ['Canva refused: the connection lacks a permission. Connect again and allow access.', 'رفضت Canva: ينقص الاتصال إذن. اتصل مجدداً واسمح بالوصول.'],
  canva_not_configured: ['Canva is not set up on this server yet.', 'لم يُعَدّ Canva على هذا الخادم بعد.'],
};
function canvaFail(e: unknown, L: L) {
  const k = ({ 409: 'canva_reauth', 429: 'canva_rate_limited', 403: 'canva_forbidden', 503: 'canva_not_configured' } as Record<number, string>)[status(e) as number];
  const t = k && CANVA_ERR[k];
  toast(t ? L(t[0], t[1]) : L('Canva could not be reached. Try again in a moment.', 'تعذّر الوصول إلى Canva. حاول بعد قليل.'), 'err');
}
const forgetCanva = () => useLinks.setState({ canva: {} });

export async function canvaConnect(cid: string, L: L): Promise<void> {
  if (useLinks.getState().busy.canva) return;
  busy({ canva: cid });
  try { sessionStorage.setItem('cvBack', 'integ'); } catch { /* storage off */ }
  try { nav.assign((await ep.canvaStart(cid)).url); } catch (e) { busy({ canva: undefined }); canvaFail(e, L); }
}

export async function canvaCheck(cid: string, L: L): Promise<void> {
  if (useLinks.getState().busy.canva) return;
  busy({ canva: cid });
  try {
    const r = await ep.canvaCheck(cid);
    toast(L('Canva answered' + (r.name ? ' for ' + r.name : '') + '. The connection works.', 'ردّت Canva' + (r.name ? ' عن ' + r.name : '') + '. الاتصال يعمل.'), 'ok');
  } catch (e) { canvaFail(e, L); }
  busy({ canva: undefined });
  forgetCanva();
}

export async function canvaOff(cid: string, L: L): Promise<void> {
  if (useLinks.getState().busy.canva || !(await askBox(L('Disconnect Canva? BrandPilot gives the permission back to Canva and forgets it. Your designs in Canva are not touched.', 'فصل Canva؟ يعيد BrandPilot الإذن إلى Canva وينساه. تصاميمك في Canva لا تُمس.')))) return;
  busy({ canva: cid });
  try { await ep.canvaOff(cid); } catch (e) { canvaFail(e, L); }
  busy({ canva: undefined });
  forgetCanva();
}
