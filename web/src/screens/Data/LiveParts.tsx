/* The live connection parts of the Data screen: the Google block and buttons (googleBlock 3571, googleBtns 3581),
   the Meta pages line and buttons (inside V.integ 4851–4856), and the Canva card (mkCanva 3898). */
import { useEffect, type FormEvent, type ReactNode } from 'react';
import type { GoogleInfo, MetaInfo } from '../../api/endpoints.ts';
import { googleOpts, linkInfo, useLinks } from '../../state/links.ts';
import * as A from '../../state/linkActions.ts';
import { dt } from '../Know/useKnow.ts';
import type { CardKey } from './conn.ts';
import type { Live } from './SourceCard.tsx';

type L = (en: string, ar?: string) => string;
type Ctx = { L: L; lang: 'en' | 'ar'; cid: string };
const lastSync = (at: string | null | undefined, { L, lang }: Ctx) => `${L('Last sync', 'آخر مزامنة')}: ${at ? dt(Date.parse(at), lang) : L('never', 'لم تتم')}`;

function GoogleBlock({ k, gi, ctx }: { k: 'ga4' | 'gsc'; gi: GoogleInfo; ctx: Ctx }) {
  const { L, cid } = ctx;
  const gpick = useLinks((s) => s.gpick[cid]);
  const pick = gpick || gi.gaProperty || '';
  const o = useLinks((s) => s.gopt[cid]) || { st: 'idle' as const, ev: {} };
  useEffect(() => { googleOpts(cid, k === 'ga4' ? pick : null); }, [cid, k, pick, o.st]);
  if (gi.needsReconnect) return <p className="small muted" style={{ marginTop: 6 }}>{L('Google no longer accepts the saved permission (expired or revoked). Connect again to keep syncing.', 'لم تعد Google تقبل الإذن المحفوظ (منتهٍ أو ملغى). اتصل مجدداً لمواصلة المزامنة.')}</p>;
  if (o.st !== 'ok') return <p className="small muted" style={{ marginTop: 6 }}>{o.st === 'err' ? L('Your Google properties could not be loaded right now.', 'تعذّر تحميل خصائص Google الآن.') : L('Loading what this Google account can read…', 'جارٍ تحميل ما يمكن لحساب Google هذا قراءته…')}</p>;
  if (k === 'ga4') {
    const evs = pick ? o.ev[pick] : [];
    const save = (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      void A.googleSave(cid, { gaProperty: (fd.get('prop') as string) || null, keyEvent: (fd.get('ev') as string) || null }, L);
    };
    return (
      <>
        <p className="small" style={{ marginTop: 6 }} data-google-ga="">
          {gi.gaProperty
            ? <>{L('Property', 'الخاصية')}: <b dir="auto">{gi.gaPropertyName || gi.gaProperty}</b> · {L('Enquiries', 'الاستفسارات')}: {gi.keyEvent ? <code dir="ltr">{gi.keyEvent}</code> : L('not counted', 'غير محسوبة')} · {lastSync(gi.lastSyncAt, ctx)}</>
            : L('Choose the GA4 property to sync.', 'اختر خاصية GA4 للمزامنة.')}
        </p>
        {o.properties?.length
          ? (
            <form className="stack" style={{ marginTop: 8 }} onSubmit={save}>
              <label className="f">{L('GA4 property', 'خاصية GA4')}
                <select name="prop" value={pick} onChange={(e) => useLinks.setState((s) => ({ gpick: { ...s.gpick, [cid]: e.target.value } }))}>
                  {!pick && <option value="">{L('Choose…', 'اختر…')}</option>}
                  {o.properties.map((p) => <option key={p.id} value={p.id}>{p.name}{p.account ? ' — ' + p.account : ''}</option>)}
                </select>
              </label>
              <label className="f">{L('Which key event counts as an enquiry?', 'أي حدث رئيسي يُحتسب استفساراً؟')}
                <select name="ev" key={pick + ':' + (evs ? 'ready' : 'wait')} disabled={!!pick && evs === null} defaultValue={pick === gi.gaProperty ? gi.keyEvent || '' : ''}>
                  <option value="">{L('None — enquiries are not counted', 'لا شيء — لا تُحتسب الاستفسارات')}</option>
                  {(evs || []).map((e) => <option key={e} value={e}>{e}</option>)}
                </select>
              </label>
              <button className="btn sm" disabled={!pick}>{L('Save choice', 'احفظ الاختيار')}</button>
            </form>
          )
          : <p className="small muted">{L('This Google account cannot read any GA4 property.', 'لا يستطيع حساب Google هذا قراءة أي خاصية GA4.')}</p>}
      </>
    );
  }
  const save = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void A.googleSave(cid, { gscSite: (new FormData(e.currentTarget).get('site') as string) || null }, L); };
  return (
    <>
      <p className="small" style={{ marginTop: 6 }} data-google-sc="">
        {gi.gscSite ? <>{L('Site', 'الموقع')}: <b dir="ltr">{gi.gscSite}</b> · {lastSync(gi.lastSyncAt, ctx)}</> : L('Choose the Search Console site to sync.', 'اختر موقع Search Console للمزامنة.')}
      </p>
      {o.sites?.length
        ? (
          <form className="row" style={{ marginTop: 8 }} onSubmit={save}>
            <select name="site" aria-label={L('Search Console site', 'موقع Search Console')} style={{ flex: 1, minWidth: 0 }} defaultValue={gi.gscSite || ''} key={gi.gscSite || ''}>
              {!gi.gscSite && <option value="">{L('Choose…', 'اختر…')}</option>}
              {o.sites.map((s) => <option key={s.url} value={s.url}>{s.url}</option>)}
            </select>
            <button className="btn sm">{L('Save choice', 'احفظ الاختيار')}</button>
          </form>
        )
        : <p className="small muted">{L('This Google account has no verified Search Console site.', 'لا يملك حساب Google هذا موقعاً موثّقاً في Search Console.')}</p>}
    </>
  );
}

function GoogleBtns({ k, gi, ctx }: { k: 'ga4' | 'gsc'; gi: GoogleInfo; ctx: Ctx }) {
  const { L, cid } = ctx;
  const gb = useLinks((s) => s.busy.google);
  const live = gi.connected, ready = k === 'ga4' ? gi.gaProperty : gi.gscSite;
  const off = <button className="btn sm dng" onClick={() => void A.googleOff(cid, L)}>{L('Disconnect Google', 'افصل Google')}</button>;
  if (live && !gi.needsReconnect) {
    return (
      <>
        <button className="btn sm pri" disabled={!!gb || !ready} onClick={() => void A.googleSync(cid, k, { ...ctx, onData: true })}>{gb && gb.k === k ? L('Syncing…', 'جارٍ المزامنة…') : L('Sync last 90 days', 'زامن آخر 90 يوماً')}</button>
        {off}
      </>
    );
  }
  return <><button className="btn sm pri" onClick={() => void A.googleStart(cid, L)}>{live ? L('Reconnect Google', 'أعد الاتصال بـ Google') : L('Connect Google', 'اتصل بـ Google')}</button>{live && off}</>;
}

function MetaLine({ k, mi, ctx }: { k: 'facebook' | 'instagram'; mi: MetaInfo; ctx: Ctx }) {
  const { L } = ctx;
  const pages = (mi.pages || []).filter((p) => k !== 'instagram' || p.instagram);
  return (
    <p className="small" style={{ marginTop: 6 }} data-meta-pages="">
      {k === 'instagram' ? L('Instagram accounts (linked to Pages)', 'حسابات إنستجرام (المرتبطة بالصفحات)') : L('Pages', 'الصفحات')}:{' '}
      {pages.length ? pages.map((p, i) => <span key={p.id}>{i > 0 && ' · '}<b dir="auto">{p.name}</b>{k === 'facebook' && p.instagram && <> <span className="muted">{L('(+ Instagram)', '(مع إنستجرام)')}</span></>}</span>) : L('none', 'لا شيء')}
      {' · '}{lastSync(mi.lastSyncAt, ctx)}
      {mi.needsReconnect && <><br /><span className="muted">{L('Meta no longer accepts the saved permission (expired or revoked). Connect again to keep syncing.', 'لم تعد Meta تقبل الإذن المحفوظ (منتهٍ أو ملغى). اتصل مجدداً لمواصلة المزامنة.')}</span></>}
    </p>
  );
}

function MetaBtns({ k, mi, ctx }: { k: 'facebook' | 'instagram'; mi: MetaInfo; ctx: Ctx }) {
  const { L, cid } = ctx;
  const mb = useLinks((s) => !!s.busy.meta);
  const live = mi.connected;
  const off = <button className="btn sm dng" onClick={() => void A.metaOff(cid, L)}>{L('Disconnect Meta (both cards)', 'افصل Meta (البطاقتين)')}</button>;
  if (live && !mi.needsReconnect) return <><button className="btn sm pri" disabled={mb} onClick={() => void A.metaSync(cid, k, { ...ctx, onData: true })}>{mb ? L('Syncing…', 'جارٍ المزامنة…') : L('Sync last 90 days', 'زامن آخر 90 يوماً')}</button>{off}</>;
  return <><button className="btn sm pri" onClick={() => void A.metaStart(cid, L)}>{live ? L('Reconnect Meta', 'أعد الاتصال بـ Meta') : L('Connect Meta (Facebook + Instagram)', 'اتصل بـ Meta (فيسبوك + إنستجرام)')}</button>{live && off}</>;
}

const state = (ci: { configured: boolean; connected: boolean; needsReconnect?: boolean } | null | undefined) =>
  ci ? (ci.connected ? (ci.needsReconnect ? 'reauth' : 'on') : ci.configured ? 'off' : 'unset') : 'load';

/** The live parts for each card of company `cid` (fetching the Meta and Google status on first use). */
export function useLive(ctx: Ctx): (k: CardKey) => Live | undefined {
  const { cid } = ctx;
  const mi = useLinks((s) => s.meta[cid]);
  const gi = useLinks((s) => s.google[cid]);
  useEffect(() => { linkInfo('meta', cid); linkInfo('google', cid); }, [cid, mi, gi]);
  return (k) => {
    if (k === 'facebook' || k === 'instagram') {
      return {
        attr: { name: 'data-meta', value: state(mi) }, connected: !!mi?.connected, reauth: !!mi?.needsReconnect,
        body: mi ? <MetaLine k={k} mi={mi} ctx={ctx} /> : undefined,
        menu: mi && mi.configured ? <MetaBtns k={k} mi={mi} ctx={ctx} /> : undefined,
      };
    }
    if (k === 'ga4' || k === 'gsc') {
      return {
        attr: { name: 'data-google', value: state(gi) }, connected: !!gi?.connected, reauth: !!gi?.needsReconnect,
        body: gi ? <GoogleBlock k={k} gi={gi} ctx={ctx} /> : undefined,
        menu: gi && gi.configured ? <GoogleBtns k={k} gi={gi} ctx={ctx} /> : undefined,
      };
    }
    return undefined;
  };
}

/** The Canva connection card (per user and company). */
export function CanvaCard({ ctx }: { ctx: Ctx }) {
  const { L, cid } = ctx;
  const i = useLinks((s) => s.canva[cid]);
  const busy = useLinks((s) => s.busy.canva === cid);
  useEffect(() => { linkInfo('canva', cid); }, [cid, i]);
  const h = (x: ReactNode) => <section className="card mkb" id="mk-canva"><div className="row" style={{ gap: 14 }}><div className="mkl" aria-hidden="true"><span>Cv</span></div>{x}</div></section>;
  const line = (t: ReactNode) => <div style={{ flex: '1 1 200px' }}><b>Canva</b><p className="muted" style={{ margin: '2px 0 0' }}>{t}</p></div>;
  if (!i) return h(line(L('Checking the connection…', 'جارٍ فحص الاتصال…')));
  if (i.err) return h(line(L('Could not read the Canva connection. Reload the page to try again.', 'تعذّرت قراءة اتصال Canva. أعد تحميل الصفحة للمحاولة مجدداً.')));
  if (!i.configured) return h(line(L('Not set up on this server yet. Whoever runs BrandPilot adds the Canva integration keys, then you can connect your account here.', 'لم يُعَدّ على هذا الخادم بعد. من يدير BrandPilot يضيف مفاتيح تكامل Canva، ثم تتصل بحسابك من هنا.')));
  if (!i.connected) {
    return h(<>{line(L('Connect your Canva account. You sign in on Canva; BrandPilot never sees your password.', 'اتصل بحسابك في Canva. تسجّل الدخول على Canva نفسها ولا يرى BrandPilot كلمة مرورك.'))}<button className="btn sm pri" disabled={busy} onClick={() => void A.canvaConnect(cid, L)}>{busy ? L('Opening Canva…', 'جارٍ فتح Canva…') : L('Connect Canva', 'اتصل بـ Canva')}</button></>);
  }
  return h(<>
    <div style={{ flex: '1 1 200px' }}>
      <b>Canva</b> <span className={'badge ' + (i.needsReconnect ? 'b-bad' : 'b-ok')}>{i.needsReconnect ? L('Needs reconnecting', 'يحتاج إعادة اتصال') : L('Connected', 'متصل')}</span>
      <p className="muted" style={{ margin: '2px 0 0' }}>
        {i.name && <>{L('Account: ', 'الحساب: ')}<span dir="auto">{i.name}</span> · </>}
        {L('Pictures and designs you generate in the Campaign Studio are made in this Canva account. Each person connects their own.', 'الصور والتصاميم التي تولّدها في إنشاء حملة تُنشأ في هذا الحساب على Canva. كل شخص يتصل بحسابه.')}
      </p>
    </div>
    {i.needsReconnect
      ? <button className="btn sm pri" disabled={busy} onClick={() => void A.canvaConnect(cid, L)}>{L('Connect again', 'اتصل مجدداً')}</button>
      : <button className="btn sm" disabled={busy} onClick={() => void A.canvaCheck(cid, L)}>{busy ? L('Checking…', 'جارٍ الفحص…') : L('Check connection', 'افحص الاتصال')}</button>}
    <button className="btn sm" disabled={busy} onClick={() => void A.canvaOff(cid, L)}>{L('Disconnect', 'افصل')}</button>
  </>);
}
