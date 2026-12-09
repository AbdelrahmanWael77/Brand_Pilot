/* Tag posts (the old tagView 5374, tagEnd 5368, postModal 5388 and the tag actions 5393–5412): confirm a theme for
   each post so the audit can compare themes. Suggestions (keyword rules, or the AI on request) are only suggestions;
   a theme counts once the user confirms it. Shown on the Data screen while useWork.tag is set for this company. */
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { suggestThemes as askAi, type ThemeSuggestion } from '../../api/endpoints.ts';
import type { ApiError } from '../../api/client.ts';
import { PLN, type DataRow } from '../../lib/dataParse.ts';
import { postThemes } from '../../lib/knowledge.ts';
import { suggestThemes, tagAll, tagged, tagLang, tagLangOf, tagOk, tagPlats, tagRows, tagSet, tagUndo, TAG_AI_BATCH, type TagFilter, type TagRow } from '../../lib/tagging.ts';
import { aiOn } from '../../state/discover.ts';
import { useApp } from '../../state/store.ts';
import { useWork } from '../../state/work.ts';
import { Icon } from '../../ui/Icon.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { toast } from '../../ui/toast.ts';
import { useDialog } from '../../ui/useDialog.ts';
import { useKnow } from '../Know/useKnow.ts';

type L = (en: string, ar?: string) => string;

/** Hashtags in a caption as highlighted spans (the old hashHL). */
function hashHL(t: string) {
  const out: ReactNode[] = [];
  const re = /(^|[\s(>])(#[\p{L}\p{N}_]+)/gu;
  let last = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(t))) {
    const at = m.index + m[1].length;
    out.push(t.slice(last, at), <span className="htag" key={k++}>{m[2]}</span>);
    last = at + m[2].length;
  }
  out.push(t.slice(last));
  return out;
}

function PostReader({ r, L, lang, onClose }: { r: DataRow; L: L; lang: 'en' | 'ar'; onClose(): void }) {
  const box = useRef<HTMLDivElement>(null);
  useDialog(box, onClose);
  const closeBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => { closeBtn.current?.focus(); }, []);
  const tg = tagged(r), th = tg ? (r.theme as string) || '' : (r.theme_suggested as string) || '', lg = tagLangOf(r);
  const pn = PLN[r.platform as string] || [(r.platform as string) || '—', (r.platform as string) || '—'];
  return (
    <div className="ov" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="postm-h" ref={box} onClick={(e) => e.stopPropagation()}>
        <div className="postm">
          <h2 id="postm-h">{L('Post', 'المنشور')}</h2>
          <div className="row" style={{ margin: '6px 0 10px' }}>
            <span className="badge b-imp">{pn[lang === 'ar' ? 1 : 0]}</span>
            <span className="badge b-date"><Icon name="cal" size={13} />{r.date}</span>
            {th && <span className={'badge ' + (tg ? 'b-ok' : 'b-hyp')}>{th} · {tg ? L('confirmed', 'مؤكَّد') : L('suggested', 'مقترح')}</span>}
            {lg && <span className="badge b-int">{lg === 'ar' ? 'العربية' : 'English'}</span>}
          </div>
          <div className="postbox" dir="auto" tabIndex={0}>{hashHL(String(r.text || ''))}</div>
          <div className="row" style={{ marginTop: 12 }}><span className="sp"></span><button className="btn pri" ref={closeBtn} onClick={onClose}>{L('Close', 'إغلاق')}</button></div>
        </div>
      </div>
    </div>
  );
}

export function TagPosts() {
  const { L, lang, c, entry } = useKnow();
  const nav = useNavigate();
  const update = useApp((s) => s.updateCompany);
  const tag = useWork((w) => w.tag)!;
  const ai = useWork((w) => w.ai);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState<number | null>(null);
  const back = useRef<number | null>(null);
  const T = postThemes(c, entry);
  const tkey = T.join('\u0001');

  useEffect(() => { void aiOn(); }, []);
  /* rule suggestions follow the theme list and the language (the old tagView ran suggestThemes on every render) */
  const resuggest = useEffectEvent(() => {
    const probe = { ...c, data: { ...c.data, meta: structuredClone(c.data.meta) } };
    suggestThemes(probe, L, T);
    if (JSON.stringify(probe.data.meta) !== JSON.stringify(c.data.meta)) update(c.id, (x) => suggestThemes(x, L, T));
  });
  useEffect(() => { resuggest(); }, [c.data.meta, tkey, lang]);
  /* focus back on the caption that opened the reader */
  useEffect(() => {
    if (reading !== null || back.current === null) return;
    document.querySelector<HTMLButtonElement>(`button[data-post="${back.current}"]`)?.focus();
    back.current = null;
  }, [reading]);

  const M = c.data.meta as DataRow[];
  const { pl, G, flt, list, shown } = tagRows(c, tag.f, tag.p);
  const all = G.all, nd = G.done.length;
  const setTag = (p: Partial<typeof tag>) => useWork.setState({ tag: { ...tag, ...p } });
  const topIfDone = () => setTimeout(() => {
    const x = useApp.getState().companies[c.id];
    if (x && x.data.meta.length && (x.data.meta as DataRow[]).every(tagged)) scrollTo({ top: 0, behavior: 'smooth' });
  }, 30);
  const act = (fn: (x: typeof c) => unknown) => { update(c.id, (x) => { fn(x); }); topIfDone(); };
  const done = (v?: 'audit') => {
    const x = useApp.getState().companies[c.id], MM = x.data.meta as DataRow[], n = MM.filter(tagged).length;
    useWork.setState({ tag: null });
    toast(n === MM.length ? L(`All ${n} posts are tagged and saved.`, `تم وسم كل المنشورات (${n}) وحفظها.`) : L(`${n} of ${MM.length} posts tagged and saved. You can continue any time from Data.`, `تم وسم ${n} من ${MM.length} منشوراً وحفظها. يمكنك المتابعة في أي وقت من البيانات.`), 'ok');
    if (v === 'audit') nav('/audit');
    scrollTo(0, 0);
  };
  const toThemes = () => { nav('/know'); setTimeout(() => document.getElementById('k-themes')?.scrollIntoView(), 0); };

  /* AI suggestions: captions of undecided posts go to the server in batches of 40; the answer only fills the
     suggestion columns. Posts the AI has read carry theme_ai so they are not sent twice unless nothing new is left. */
  const tagAi = async () => {
    if (busy) return;
    if (!(await aiOn())) return toast(L('No AI model is connected on this server.', 'لا يوجد نموذج ذكاء اصطناعي متصل على هذا الخادم.'), 'err');
    const cid = c.id;
    /* what was sent, so each answer lands on the same post even if a sync changes the list meanwhile (the old page
       kept row references) */
    type Sent = { date: string; platform: unknown; post_id: unknown; text: string };
    const pickRows = (rs: DataRow[]) => { const u = rs.filter((r) => !tagged(r) && r.text), f = u.filter((r) => !r.theme_ai); return f.length ? f : u; };
    const sent: Sent[] = pickRows(useApp.getState().companies[cid].data.meta as DataRow[]).map((r) => ({ date: r.date, platform: r.platform, post_id: r.post_id, text: String(r.text) }));
    const find = (rs: DataRow[], s: Sent) => rs.find((r) => r.text === s.text && r.date === s.date && r.platform === s.platform && (r.post_id ?? '') === (s.post_id ?? ''));
    if (!sent.length) return toast(L('No undecided post has a caption to read.', 'لا يوجد منشور غير محسوم له نص يُقرأ.'));
    setBusy(true);
    let got = 0, none = 0, fail: number | null = null;
    try {
      if (!(await useApp.getState().saveNow())) fail = 0;
      for (let k = 0; k < sent.length && fail === null; k += TAG_AI_BATCH) {
        const part = sent.slice(k, k + TAG_AI_BATCH);
        const j = await askAi(cid, { lang, posts: part.map((s, n) => ({ id: String(k + n), text: s.text })) });
        if (j.needs === 'themes') { fail = -1; break; }
        const by: Record<string, ThemeSuggestion> = {};
        (j.suggestions || []).forEach((s) => { by[s.id] = s; });
        update(cid, (x) => {
          const TT = postThemes(x, useApp.getState().facts[cid]);
          part.forEach((sp, n) => {
            const r = find(x.data.meta as DataRow[], sp);
            if (!r || tagged(r)) return;
            r.theme_ai = 1;
            const s = by[String(k + n)];
            if (s && s.theme && TT.includes(s.theme)) { r.theme_suggested = s.theme; r.theme_why = String(s.why || ''); r.theme_src = 'ai'; r.theme_conf = s.confidence; got++; } else none++;
          });
        });
      }
    } catch (e) {
      fail = (e as ApiError).status ?? 1;
      if (fail === 503) useWork.setState({ ai: false });
    }
    setBusy(false);
    const head = got || none ? L(`The AI suggested a theme for ${got} post(s) and found none for ${none}. `, `اقترح الذكاء الاصطناعي موضوعاً لـ${got} منشور ولم يجد موضوعاً لـ${none}. `) : '';
    if (fail !== null) {
      toast(head + (fail === -1 ? L('Approve at least one content theme first.', 'اعتمد موضوع محتوى واحداً على الأقل أولاً.')
        : fail === 429 ? L('Too many AI requests in a short time — try again in a few minutes. The keyword suggestions stay.', 'طلبات كثيرة للذكاء الاصطناعي في وقت قصير — حاول بعد دقائق. اقتراحات الكلمات المفتاحية باقية.')
          : fail === 0 ? L('Your latest changes could not be saved to the server, so the AI was not asked.', 'تعذّر حفظ آخر تغييراتك على الخادم، فلم يُسأل الذكاء الاصطناعي.')
            : fail === 503 ? L('No AI model is connected on this server. The keyword suggestions stay.', 'لا يوجد نموذج ذكاء اصطناعي متصل على هذا الخادم. اقتراحات الكلمات المفتاحية باقية.')
              : L('The AI was unavailable. The keyword suggestions stay.', 'تعذّر الوصول إلى الذكاء الاصطناعي. اقتراحات الكلمات المفتاحية باقية.')), 'err');
    } else toast(head + L('Nothing is tagged until you confirm.', 'لا يُوسم شيء قبل تأكيدك.'), 'ok');
  };

  const left = all.length - nd, pct = all.length ? Math.round((nd / all.length) * 100) : 0;
  const top = all.length && !left
    ? (() => {
      const by: Record<string, number> = {};
      all.forEach(([r]) => { const k = (r.theme as string) || L('No theme', 'بلا موضوع'); by[k] = (by[k] || 0) + 1; });
      return (
        <section className="card tagdone" role="status">
          <div className="row" style={{ gap: 12 }}>
            <span className="tagck" aria-hidden="true">✓</span>
            <div style={{ flex: '1 1 260px', minWidth: 0 }}>
              <h2 style={{ margin: 0 }}>{L(`All ${all.length} posts are tagged`, `تم وسم كل المنشورات (${all.length})`)}</h2>
              <p className="muted" style={{ margin: '2px 0 0' }}>{L('Your themes are saved. The audit now compares how each theme performs.', 'موضوعاتك محفوظة. يقارن التقييم الآن أداء كل موضوع.')}</p>
            </div>
          </div>
          <div className="chips" style={{ marginTop: 10 }}>{Object.entries(by).sort((x, y) => y[1] - x[1]).map(([k, n]) => <span key={k} className="chip" style={{ cursor: 'default' }} dir="auto">{k} · {n}</span>)}</div>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn pri" onClick={() => done('audit')}>{L('Done — see what works in Next steps', 'تم — اعرض ما ينجح في الخطوات التالية')}</button>
            <button className="btn" onClick={() => done()}>{L('Done — back to Data', 'تم — العودة إلى البيانات')}</button>
          </div>
        </section>
      );
    })()
    : (
      <div className="kprog" role="status">
        <div className="row">
          <b>{L(`${nd} of ${all.length} posts tagged`, `تم وسم ${nd} من ${all.length} منشوراً`)}</b>
          <span className="muted small">{L(`· ${left} left`, `· بقي ${left}`)}</span>
          <span className="sp"></span>
          <span className="muted small">{L('Every choice is saved as you make it. Only confirmed themes reach the audit.', 'كل اختيار يُحفظ فور اتخاذه. الموضوعات المؤكَّدة فقط تصل إلى التقييم.')}</span>
          {nd > 0 && <button className="btn sm" onClick={() => done()}>{L('Save and finish later', 'احفظ وأكمل لاحقاً')}</button>}
        </div>
        <div className="kbar"><i style={{ width: pct + '%' }}></i></div>
      </div>
    );

  const conf = (k: unknown) => ({ high: L('high confidence', 'ثقة عالية'), medium: L('medium confidence', 'ثقة متوسطة'), low: L('low confidence', 'ثقة منخفضة') } as Record<string, string>)[k as string] || '';
  const row = ([r, i]: TagRow) => {
    const tg = tagged(r), cur = tg ? (r.theme as string) || '' : (r.theme_suggested as string) || '?', extra = tg && !!r.theme && !T.includes(r.theme as string), lg = tagLangOf(r), cap = String(r.text || '');
    return (
      <tr key={i}>
        <td className="nw">{r.date}</td>
        <td>{(r.platform as string) || ''}</td>
        <td className="cap" dir="auto">
          {cap
            ? <button type="button" className="linklike" data-post={i} aria-haspopup="dialog" onClick={() => { back.current = i; setReading(i); }}>{cap.length > 150 ? cap.slice(0, 150) + '…' : cap}{cap.length > 150 && <> <span className="muted small">{L('Read all', 'اقرأ المنشور كاملاً')}</span></>}</button>
            : <span className="muted">{L('No caption in the file', 'لا يوجد نص في الملف')}{r.post_id ? ' · ' + String(r.post_id).slice(-24) : ''}</span>}
        </td>
        <td>
          <select aria-label={L('Theme', 'الموضوع')} value={cur} onChange={(e) => act((x) => tagSet(x, i, e.target.value, T))}>
            {!tg && <option value="?">{L('— choose —', '— اختر —')}</option>}
            {T.map((x) => <option key={x} value={x}>{x}</option>)}
            {extra && <option value={r.theme as string}>{(r.theme as string) + L(' (not in your themes)', ' (ليس ضمن موضوعاتك)')}</option>}
            <option value="">{L('No theme', 'بلا موضوع')}</option>
          </select>
          {tg
            ? <div className="row" style={{ marginTop: 4 }}><span className={'badge ' + (extra ? 'b-hyp' : 'b-ok')}>{extra ? L('From the file — not an approved theme', 'من الملف — ليس موضوعاً معتمداً') : L('Confirmed', 'مؤكَّد')}</span><button className="btn sm" onClick={() => act((x) => tagUndo(x, i))}>{L('Undo', 'تراجع')}</button></div>
            : r.theme_suggested
              ? <>
                <div className="small" style={{ marginTop: 4 }}><span className="badge b-hyp">{r.theme_src === 'ai' ? L('AI suggestion', 'اقتراح الذكاء الاصطناعي') + (r.theme_conf ? ' · ' + conf(r.theme_conf) : '') : L('Suggestion', 'اقتراح')}</span> <span className="muted" dir="auto">{r.theme_src === 'ai' ? String(r.theme_why || '') : L('because ', 'لأن ') + String(r.theme_why || '')}</span></div>
                <button className="btn sm pri" style={{ marginTop: 4 }} onClick={() => act((x) => tagOk(x, i, T))}>{L('Confirm', 'أكّد')}</button>
              </>
              : null}
        </td>
        <td>
          <select aria-label={L('Language', 'اللغة')} value={lg} onChange={(e) => act((x) => tagLang(x, i, e.target.value))}>
            <option value="">—</option><option value="en">English</option><option value="ar">العربية</option>
          </select>
        </td>
      </tr>
    );
  };

  const plats = tagPlats(c);
  const platCount = new Set(M.map((r) => r.platform).filter(Boolean)).size;
  const FL: [TagFilter, string][] = [['sug', L('Suggested', 'مقترحة')], ['nosug', L('No suggestion', 'بلا اقتراح')], ['done', L('Tagged', 'موسومة')], ['all', L('All', 'الكل')]];
  return (
    <>
      <PageHeader title={L('Tag posts by theme', 'وسم المنشورات بالموضوع')} lede={L('Themes tell the audit which topics work for you. A suggestion is only a suggestion: a theme counts once you confirm it, and every value here can be changed.', 'الموضوعات تخبر التقييم بما ينجح لديك. الاقتراح مجرد اقتراح: الموضوع يُحتسب بعد تأكيدك، وكل قيمة هنا قابلة للتغيير.')}>
        <button className="btn" onClick={() => useWork.setState({ tag: null })}>{L('Back to Data', 'العودة إلى البيانات')}</button>
      </PageHeader>
      <div className="stack">
        {top}
        {T.length < 2 && <div className="note w">{L('You have no approved content themes yet, so only “campaign” and “No theme” can be chosen. Add your themes first — suggestions appear once they exist.', 'لا توجد لديك موضوعات محتوى معتمدة بعد، لذلك لا يمكن اختيار غير «campaign» و«بلا موضوع». أضف موضوعاتك أولاً — تظهر الاقتراحات بعد وجودها.')} <button className="btn sm pri" onClick={toThemes}>{L('Add content themes', 'أضف موضوعات المحتوى')}</button></div>}
        {ai === true && nd < all.length
          ? <div className="note g row"><span style={{ flex: 1, minWidth: 220 }}>{L('The AI model can read the captions of undecided posts and suggest one of your approved themes for each. Only the captions and your theme names are sent. You still confirm every theme.', 'يستطيع نموذج الذكاء الاصطناعي قراءة نصوص المنشورات غير المحسومة واقتراح أحد موضوعاتك المعتمدة لكل منها. يُرسَل نص المنشورات وأسماء موضوعاتك فقط. وتبقى أنت من يؤكّد كل موضوع.')}</span><button className="btn sm pri" disabled={busy || T.length < 2} onClick={() => void tagAi()}>{busy ? L('Asking the AI…', 'جارٍ سؤال الذكاء الاصطناعي…') : L('Ask the AI for suggestions', 'اطلب اقتراحات الذكاء الاصطناعي')}</button></div>
          : ai === false ? <p className="muted small" data-tag-rules="">{L('Suggestions here come from keyword rules. No AI model is connected on this server.', 'الاقتراحات هنا ناتجة عن قواعد الكلمات المفتاحية. لا يوجد نموذج ذكاء اصطناعي متصل على هذا الخادم.')}</p> : null}
        {platCount > 1 && (
          <div className="tabs" role="tablist" aria-label={L('Platform', 'المنصة')} data-tag-plat="">
            {([['', L('All platforms', 'كل المنصات')]] as [string, string][]).concat(plats.map((k) => [k, PLN[k][lang === 'ar' ? 1 : 0]])).map(([k, l]) => (
              <button key={k} role="tab" aria-selected={pl === k} className={pl === k ? 'on' : ''} onClick={() => setTag({ p: k, f: null })}>{l} ({k ? M.filter((r) => r.platform === k).length : M.length})</button>
            ))}
          </div>
        )}
        <div className="row">
          <div className="tabs" role="tablist">
            {FL.map(([k, l]) => <button key={k} role="tab" aria-selected={flt === k} className={flt === k ? 'on' : ''} onClick={() => setTag({ f: k })}>{l} ({G[k].length})</button>)}
          </div>
          <span className="sp"></span>
          {flt === 'sug' && shown.length > 0 && <button className="btn pri" onClick={() => { let n = 0; update(c.id, (x) => { n = tagAll(x, 'sug', pl, T); }); topIfDone(); toast(L(`${n} suggestions confirmed.`, `تم تأكيد ${n} اقتراحاً.`), 'ok'); }}>{L(`Confirm the ${shown.length} suggestions shown`, `أكّد ${shown.length} اقتراحاً معروضاً`)}</button>}
          {flt === 'nosug' && shown.length > 0 && <button className="btn" onClick={() => { let n = 0; update(c.id, (x) => { n = tagAll(x, 'nosug', pl, T); }); topIfDone(); toast(L(`${n} posts marked “No theme”.`, `تم تعليم ${n} منشوراً «بلا موضوع».`), 'ok'); }}>{L(`Mark the ${shown.length} shown as “No theme”`, `علّم ${shown.length} معروضاً «بلا موضوع»`)}</button>}
        </div>
        {shown.length
          ? <>
            <div className="tw">
              <table className="tagt">
                <thead><tr><th>{L('Date', 'التاريخ')}</th><th>{L('Platform', 'المنصة')}</th><th>{L('Post', 'المنشور')}</th><th>{L('Theme', 'الموضوع')}</th><th>{L('Language', 'اللغة')}</th></tr></thead>
                <tbody>{shown.map(row)}</tbody>
              </table>
            </div>
            {list.length > shown.length && <p className="muted small">{L(`Showing the first ${shown.length} of ${list.length}. Confirm these to see the next ones.`, `يُعرض أول ${shown.length} من ${list.length}. أكّد هذه لترى التالية.`)}</p>}
          </>
          : <p className="muted">{L('Nothing in this view.', 'لا شيء في هذا العرض.')}</p>}
      </div>
      {reading !== null && M[reading] && <PostReader r={M[reading]} L={L} lang={lang} onClose={() => setReading(null)} />}
    </>
  );
}
