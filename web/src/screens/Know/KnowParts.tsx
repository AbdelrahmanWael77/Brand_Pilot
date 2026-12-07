/* Company info parts, ported from public/index.html: kSum 3516, kNeeds 3509, kToc 3519, kBar 3520, kDialog 3463. */
import { useRef, useState, type FormEvent } from 'react';
import { useDialog } from '../../ui/useDialog.ts';
import { REQ } from '../../../../shared/categories.ts';
import { brandOk } from '../../lib/brand.ts';
import { catName, kScope, kStat, knowledgeExport, reqQ, supF } from '../../lib/knowledge.ts';
import { download } from '../../lib/download.ts';
import type { Finding } from '../../state/company.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Quote, kSrc } from './KnowSection.tsx';
import { kAnswer, kKeep, kPublish, kReject } from './knowActions.ts';
import { dt, useKnow } from './useKnow.ts';

export type Chapter = { en: string; ar: string; cats: string[] };

/** "X of 9 key topics covered", the missing essentials (each jumps to its topic), counts and the version history. */
export function KnowSummary({ onJump }: { onJump(cat: string): void }) {
  const { L, lang, c, run } = useKnow();
  const F = c.findings.filter((f) => f.status !== 'rejected' && f.type !== 'unknown' && f.type !== 'conflict');
  const X = F.filter((f) => f.status === 'approved').length, Y = F.length - X;
  const missE = REQ.filter((r) => !c.findings.some((f) => f.cat === r.cat && f.status === 'approved'));
  const ess = REQ.length - missE.length, last = c.kver[c.kver.length - 1] as { n: number; at: number; count: number } | undefined;
  const nw = c.findings.filter((f) => f.isNew && f.status === 'pending').length;
  const slug = String(c.name || 'company').toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, '-').replace(/^-|-$/g, '') || 'company';
  return (
    <section className={'ksum ks2' + (missE.length ? ' part' : '')} aria-label={L('Summary', 'الملخص')}>
      <div className="ksum-m">
        <h2>{L(`${ess} of ${REQ.length} key topics covered${missE.length ? ` · ${missE.length} missing` : ''}`, `${ess} من ${REQ.length} موضوعات أساسية مغطاة${missE.length ? ` · ${missE.length} ناقصة` : ''}`)}</h2>
        {missE.length > 0 && (
          <p className="kmiss">
            {missE.map((r) => { const n = catName(r.cat); return <button key={r.cat} className="kmiss-b" onClick={() => onJump(r.cat)} title={L(r.en, r.ar)}>{L(n[0], n[1])}<span aria-hidden="true">›</span></button>; })}
          </p>
        )}
        <p className="ksum-n"><span><b>{X}</b> {L('confirmed', 'مؤكدة')}</span><span><b>{Y}</b> {L('to check', 'للتحقق')}</span></p>
      </div>
      <details className="kver-d" open={c.kdirty || undefined}>
        <summary>{L('History', 'السجل')}</summary>
        <div className="kver">
          <span className="kv-l">{L('Version in use', 'الإصدار المستخدم')}</span>
          {last ? <><b className="kv-n">v{last.n}</b><span className="kv-d">{dt(last.at, lang)} · {L(`${last.count} confirmed`, `${last.count} مؤكدة`)}</span></>
            : <><b className="kv-n">—</b><span className="kv-d">{L('None published yet', 'لم يُنشر إصدار بعد')}</span></>}
          {c.kdirty && <>
            <span className="kv-d">{L('Changes since then are not in a version yet.', 'التغييرات منذ ذلك الحين ليست في إصدار بعد.')}</span>
            <button className="btn sm pri" onClick={() => run(kPublish)}>{L(`Publish v${c.kver.length + 1}`, `انشر v${c.kver.length + 1}`)}</button>
          </>}
          {nw > 0 && <p className="kv-new">{L(`${nw} new ${nw === 1 ? 'proposal' : 'proposals'} from recent sources — nothing changes until you confirm.`, `${nw} مقترح جديد من مصادر حديثة — لا يتغير شيء قبل تأكيدك.`)}</p>}
          {c.kver.length > 0 && (
            <details className="kv-h">
              <summary>{L('History', 'السجل')} ({c.kver.length})</summary>
              <ul>{c.kver.slice().reverse().map((v) => { const k = v as { n: number; at: number; count: number; added: number; removed: number }; return <li key={k.n}><b>v{k.n}</b> · {dt(k.at, lang)} — {k.count} (+{k.added} / −{k.removed})</li>; })}</ul>
              <button className="btn sm" onClick={() => download(`${slug}-company-info.json`, JSON.stringify(knowledgeExport(c, new Date().toISOString()), null, 2))}>
                <Icon name="dl" size={15} />{L('Export company info (JSON)', 'صدّر معلومات الشركة (JSON)')}
              </button>
            </details>
          )}
        </div>
      </details>
    </section>
  );
}

/** Conflicts between sources and open questions: only the person can settle these. */
export function KnowNeeds({ co, onEvidence }: { co: Finding[]; onEvidence(id: string): void }) {
  const { L, c, run } = useKnow();
  const [all, setAll] = useState(false);
  const P = c.findings.filter((f) => f.status === 'pending'), cf = P.filter((f) => f.type === 'conflict'), uq = P.filter((f) => f.type === 'unknown');
  if (!cf.length && !uq.length) return null;
  const answer = (id: string) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const t = String(new FormData(e.currentTarget).get('t') || '');
    run((x) => kAnswer(x, id, t));
  };
  return (
    <section className="kneed" aria-labelledby="kneed-h">
      <header>
        <h2 id="kneed-h">{L('Needs you first', 'يحتاجك أولاً')}</h2>
        <span className="kcount">{cf.length + uq.length}</span>
        <p>{L('Only you can settle these. Nothing here reaches your campaigns until you do.', 'وحدك تستطيع حسم هذه. لا يصل شيء منها إلى حملاتك قبل ذلك.')}</p>
      </header>
      {cf.map((f) => { const n = catName(f.cat); return (
        <article key={f.id} className="kn kn-cf">
          <div className="kn-h"><span className="kn-tag"><Icon name="alert" size={16} />{L('Your sources disagree', 'مصادرك متعارضة')}</span><span className="kn-cat">{L(n[0], n[1])}</span></div>
          <p className="kn-t" dir="auto">{f.text}</p>
          {co.length > 0 && (
            <div className="kn-opts">
              {co.map((x) => { const s2 = c.sources.find((s) => s.id === x.src); return (
                <div key={x.id} className="kn-opt">
                  <p className="kr-t" dir="auto"><b>{x.text}</b></p>
                  {x.ev && <Quote ev={x.ev} />}
                  <p className="kr-s" dir="auto">{s2 ? `${s2.title} · ${s2.date || ''}` : kSrc(c, x, L)}</p>
                  <div className="kr-a">
                    <button className="btn sm pri" onClick={() => run((y) => kKeep(y, x.id))}>{L('Keep this one', 'أبقِ على هذا')}</button>
                    <button className="btn sm ghost" onClick={() => onEvidence(x.id)}>{L('See it in the source', 'اعرضه في المصدر')}</button>
                  </div>
                </div>
              ); })}
            </div>
          )}
          <div className="kr-a">
            <button className="btn sm" onClick={() => run((y) => kReject(y, f.id))}>{L('Neither — mark resolved', 'لا هذا ولا ذاك — علّمه كمحلول')}</button>
            {co.length > 0 && <span className="kr-s">{L('Keeping one confirms it and dismisses the others.', 'الإبقاء على أحدها يؤكده ويستبعد البقية.')}</span>}
          </div>
        </article>
      ); })}
      {uq.length > 0 && (
        <div className="kn kn-q kq">
          <div className="kn-h"><span className="kn-tag"><Icon name="bulb" size={16} />{L(`${uq.length} ${uq.length === 1 ? 'question' : 'questions'} only you can answer`, `${uq.length} أسئلة لا يجيب عنها غيرك`)}</span></div>
          <p className="kr-s">{L('Your sources do not say this. Each answer is saved as confirmed knowledge, with you as the source.', 'مصادرك لا تذكر هذا. تُحفظ كل إجابة معلومةً مؤكدة ومصدرها أنت.')}</p>
          <ol className="kq-l">
            {(all ? uq : uq.slice(0, 3)).map((f) => { const q = reqQ(f.cat), n = catName(f.cat); return (
              <li key={f.id}>
                <form className="kq-f" onSubmit={answer(f.id)}>
                  <label htmlFor={'kq-' + f.id}><b dir="auto">{q ? L(q[0], q[1]) : f.text}</b><span>{L(n[0], n[1])}</span></label>
                  <div className="row">
                    <input id={'kq-' + f.id} name="t" required dir="auto" placeholder={L('Your answer', 'إجابتك')} />
                    <button className="btn sm pri">{L('Save', 'احفظ')}</button>
                  </div>
                </form>
              </li>
            ); })}
          </ol>
          {uq.length > 3 && <button className="btn sm ghost" onClick={() => setAll(!all)} aria-expanded={all}>{all ? L('Show fewer', 'اعرض أقل') : L(`Show ${uq.length - 3} more`, `اعرض ${uq.length - 3} أخرى`)}</button>}
        </div>
      )}
    </section>
  );
}

/** Contents: search, then each chapter's topics with a status dot and the number confirmed. */
export function KnowToc({ chs, q, onQ, onJump }: { chs: Chapter[]; q: string; onQ(v: string): void; onJump(cat: string): void }) {
  const { L, c } = useKnow();
  return (
    <nav className="ktoc" aria-label={L('Contents', 'المحتويات')}>
      <label className="ktoc-q"><Icon name="search" size={17} />
        <input type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder={L('Search statements', 'ابحث في العبارات')} aria-label={L('Search statements', 'ابحث في العبارات')} />
      </label>
      <ol>
        {chs.map((ch) => (
          <li key={ch.en}>
            <span className="ktoc-c">{L(ch.en, ch.ar)}</span>
            <ol>
              {ch.cats.map((cat) => { const st = kStat(c, cat), n = catName(cat), cnt = c.findings.filter((f) => f.cat === cat && f.status === 'approved').length; return (
                <li key={cat}>
                  <button onClick={() => onJump(cat)}>
                    <i className={'dot ' + st} aria-hidden="true"></i><span>{L(n[0], n[1])}</span><small className="ktoc-n">{cnt || ''}</small>
                    <span className="vh">— {st === 'ok' ? L('confirmed', 'مؤكدة') : st === 'pend' ? L('to check', 'للتحقق') : L('nothing yet', 'لا شيء بعد')}</span>
                  </button>
                </li>
              ); })}
            </ol>
          </li>
        ))}
      </ol>
      <p className="ktoc-lg" aria-hidden="true">
        <span><i className="dot ok"></i>{L('Confirmed', 'مؤكدة')}</span><span><i className="dot pend"></i>{L('To check', 'للتحقق')}</span><span><i className="dot miss"></i>{L('Nothing yet', 'لا شيء بعد')}</span>
      </p>
    </nav>
  );
}

/** The bar for selected statements: confirm the plain ones, dismiss all, or clear the selection. */
export function KnowBulkBar({ picked, onGo }: { picked: string[]; onGo(v: 'ok' | 'no' | 'x'): void }) {
  const { L, c } = useKnow();
  const P = picked.map((id) => c.findings.find((f) => f.id === id)).filter((f) => f && f.status === 'pending') as Finding[];
  if (!P.length) return null;
  const ok = P.filter((f) => supF(f, c) && !brandOk(c, f)), sk = P.length - ok.length;
  return (
    <div className="kbulk" role="region" aria-label={L('Selected statements', 'العبارات المحددة')}>
      <div className="kb-m" role="status">
        <b>{L(`${P.length} selected`, `${P.length} محددة`)}</b>
        <span>{sk ? L(`${sk} need individual review and will be skipped`, `${sk} تحتاج مراجعة فردية وستُتخطى`) : L('All are quoted from your sources', 'كلها مقتبسة من مصادرك')}</span>
      </div>
      <div className="kb-a">
        <button className="btn pri" onClick={() => onGo('ok')} disabled={!ok.length}>{L(`Confirm ${ok.length}`, `أكّد ${ok.length}`)}</button>
        <button className="btn" onClick={() => onGo('no')}>{L(`Dismiss ${P.length}`, `استبعد ${P.length}`)}</button>
        <button className="btn ghost" onClick={() => onGo('x')}>{L('Clear', 'إلغاء التحديد')}</button>
      </div>
    </div>
  );
}

/** "Review all" when some ready findings need a decision: lists them, then approve all / only the source-stated. */
export function BulkDialog({ cat, onGo, onClose }: { cat: string; onGo(mode: 'all' | 'plain'): void; onClose(): void }) {
  const { L, c } = useKnow();
  const s = kScope(c, cat || undefined);
  const box = useRef<HTMLDivElement>(null);
  useDialog(box, onClose);
  const skip = [
    s.skippedUnknown ? L(`${s.skippedUnknown} open question(s) need your answer`, `${s.skippedUnknown} سؤال مفتوح يحتاج إجابتك`) : '',
    s.skippedConflict ? L(`${s.skippedConflict} item(s) in a conflict need your choice`, `${s.skippedConflict} عنصر في تعارض يحتاج اختيارك`) : '',
  ].filter(Boolean);
  const close = <button className="btn" onClick={onClose}>{L('Cancel', 'إلغاء')}</button>;
  return (
    <div className="ov" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="kdlg-h" ref={box} onClick={(e) => e.stopPropagation()}>
        {!s.ready.length ? <>
          <h2 id="kdlg-h">{L('Nothing to approve', 'لا شيء للاعتماد')}</h2>
          <div className="row" style={{ marginTop: 12 }}>{close}</div>
        </> : <>
          <h2 id="kdlg-h">{L('Approve pending findings', 'اعتماد النتائج المعلّقة')}</h2>
          <p>{L(`${s.ready.length} findings are ready, ${s.claims.length} of them need your decision: claims such as numbers, “best” or guarantees, interpretations, hypotheses, or brand identity read from your website.`, `${s.ready.length} نتيجة جاهزة، منها ${s.claims.length} تحتاج قرارك: ادعاءات مثل الأرقام أو «الأفضل» أو الضمانات، أو تفسيرات، أو فرضيات، أو هوية علامة قُرئت من موقعك.`)}</p>
          <ul className="small" style={{ maxHeight: '38vh', overflowY: 'auto', paddingInlineStart: 18, margin: '10px 0' }}>
            {s.claims.map((f) => (
              <li key={f.id} dir="auto" style={{ marginBottom: 6 }}>
                <b>{String(f.text).length > 200 ? String(f.text).slice(0, 200) + '…' : f.text}</b>
                {f.ev && !f.web && <><br /><q className="muted">{f.ev.length > 160 ? f.ev.slice(0, 160) + '…' : f.ev}</q></>}
              </li>
            ))}
          </ul>
          {skip.length > 0 && <p className="small muted">{L('Not included: ', 'غير مشمول: ') + skip.join(' · ')}</p>}
          <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
            <button className="btn pri" onClick={() => onGo('all')}>{L(`Approve all ${s.ready.length}, including the ${s.claims.length}`, `اعتمد الكل (${s.ready.length}) بما فيها ${s.claims.length}`)}</button>
            <button className="btn" onClick={() => onGo('plain')} disabled={!s.plain.length}>{L(`Approve only the ${s.plain.length} source-stated`, `اعتمد فقط ${s.plain.length} المذكورة في المصادر`)}</button>
            {close}
          </div>
        </>}
      </div>
    </div>
  );
}
