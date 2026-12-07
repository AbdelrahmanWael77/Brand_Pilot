/* One statement in full (old findCard 3467) with its approval line (apprLine 2636) and its place in the source (kCtx
   3523): badges, the text or an edit form, the quote, source and evidence, conflict options, and the actions. */
import { useState, type FormEvent } from 'react';
import { CAT_ORDER } from '../../../../shared/categories.ts';
import { catName, confOpts, reqQ, TYPES } from '../../lib/knowledge.ts';
import { findQuote } from '../../lib/text.ts';
import { demoExpire } from '../../api/endpoints.ts';
import { approvalState } from '../../state/approvals.ts';
import type { Finding } from '../../state/company.ts';
import { useApp } from '../../state/store.ts';
import { Icon } from '../../ui/Icon.tsx';
import { toast } from '../../ui/toast.ts';
import { BrandFinding } from './BrandFinding.tsx';
import { kAnswer, kApprove, kKeep, kPrimary, kReapprove, kReject, kSave, kUnreject } from './knowActions.ts';
import { Swatches } from './KnowSection.tsx';
import { useKnow } from './useKnow.ts';

/** The viewer's own date of an ISO time (the approval time is UTC). */
const locDay = (x?: string) => { const d = new Date(String(x)); return isNaN(+d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const Day = ({ v }: { v?: string }) => <span dir="ltr" className="nw">{String(v || '').slice(0, 10)}</span>;

export function ApprovalLine({ f }: { f: Finding }) {
  const { L, c, entry, run } = useKnow();
  const demo = useApp((s) => s.demo);
  const syncApprovals = useApp((s) => s.syncApprovals);
  const st = approvalState(f, entry);
  if (!st) return null;
  const reapprove = (label: string) => <button className="btn sm pri" onClick={() => run((x) => kReapprove(x, f.id))}>{label}</button>;
  const line =
    st.kind === 'legacy' ? <p className="kap muted" data-appr="legacy">{L('Approved before tracking began.', 'اعتُمدت قبل بدء تسجيل الاعتمادات.')}</p>
      : st.kind === 'saving' ? <p className="kap muted" data-appr="saving">{L('Recording your approval…', 'جارٍ تسجيل اعتمادك…')}</p>
        : st.kind === 'expired' ? <p className="kap kap-x" data-appr="expired"><Icon name="clock" size={14} /><span>{L('Review due since', 'المراجعة مستحقة منذ')} <Day v={st.reviewBy} />. {L('Not used until you re-approve it.', 'لا تُستخدم حتى تعيد اعتمادها.')}</span>{reapprove(L('Re-approve for 12 months', 'أعد الاعتماد لمدة 12 شهراً'))}</p>
          : st.kind === 'unrecorded' ? <p className="kap kap-x" data-appr="unrecorded">{L('This approval was not recorded on the server, so it is not used. Approve it here to record it.', 'لم يُسجَّل هذا الاعتماد على الخادم، فلا يُستخدم. اعتمده هنا لتسجيله.')}{reapprove(L('Approve', 'اعتمد'))}</p>
            : <p className="kap muted" data-appr="recorded">{L('Approved by', 'اعتمدها')} <bdi>{st.by || L('a former member', 'عضو سابق')}</bdi> {L('on', 'في')} <Day v={locDay(st.at)} /> · {L('review by', 'المراجعة قبل')} <Day v={st.reviewBy} /></p>;
  const expire = async () => {
    try {
      await demoExpire(c.id, f.id);
      await syncApprovals(c.id);
      toast(L('Demo: this fact is now past its review date.', 'تجربة: هذه الحقيقة تجاوزت الآن تاريخ مراجعتها.'), 'ok');
    } catch {
      toast(L('Could not change the review date: approve the fact first.', 'تعذّر تغيير تاريخ المراجعة: اعتمد الحقيقة أولاً.'), 'err');
    }
  };
  const s = entry?.map[f.id] as { status?: string; approval?: unknown } | undefined;
  return <>
    {line}
    {demo && s && s.approval && s.status === 'approved' && (
      <p className="kap" data-demo-expire><button className="btn sm ghost" onClick={() => void expire()}><Icon name="clock" size={14} />{L('Make it past its review date (demo only)', 'اجعلها تتجاوز تاريخ مراجعتها (للتجربة فقط)')}</button></p>
    )}
  </>;
}

/** Where the quote sits in its source, the quote marked (kCtx). */
export function SourceContext({ f }: { f: Finding }) {
  const { L, c } = useKnow();
  const s = c.sources.find((x) => x.id === f.src);
  if (!s || !s.text || !f.ev || f.web) return null;
  const hit = findQuote(String(s.text), String(f.ev));
  return <>
    <h3 className="kev-sh" dir="auto">{L(`Where it appears in ${s.title}`, `أين يظهر في ${s.title}`)}</h3>
    {!hit ? <p className="ks-empty">{L('The quote is not found word for word in this source — it may have been shortened. Read the source to check it.', 'الاقتباس غير موجود حرفياً في هذا المصدر — ربما اختُصر. اقرأ المصدر للتحقق.')}</p> : <>
      <div className="kev-ctx" dir="auto">{hit.before}<mark>{hit.mark}</mark>{hit.after}</div>
      {s.date && <p className="kr-s">{L('Source added', 'أُضيف المصدر')} {s.date}</p>}
    </>}
  </>;
}

export function FindingCard({ f }: { f: Finding }) {
  const { L, c, entry, run } = useKnow();
  const [edit, setEdit] = useState(false);
  const [bEdit, setBEdit] = useState(false);
  const src = c.sources.find((s) => s.id === f.src);
  const expired = (entry?.map[f.id] as { status?: string } | undefined)?.status === 'expired';
  const ty = f.status === 'approved' ? (expired ? (['Review due', 'المراجعة مستحقة', 'b-hyp'] as const) : (['Confirmed', 'مؤكدة', 'b-ok'] as const)) : TYPES[String(f.type)] || TYPES.fact;
  const unk = f.type === 'unknown';
  const rq = reqQ(f.cat);
  const co = confOpts(c);
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    run((x) => kSave(x, f.id, String(d.get('t') || ''), String(d.get('cat') || '')));
    setEdit(false);
  };
  const answer = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const t = String(new FormData(e.currentTarget).get('t') || '');
    run((x) => kAnswer(x, f.id, t));
  };
  const cats = CAT_ORDER.includes(String(f.cat)) ? CAT_ORDER : [String(f.cat), ...CAT_ORDER];
  const body = unk
    ? <>
      <p className="ft">{rq ? L(rq[0], rq[1]) : f.text}</p>
      <form className="row" onSubmit={answer}>
        <input name="t" required dir="auto" aria-label={L('Your answer', 'إجابتك')} placeholder={L('Your answer becomes an approved fact', 'إجابتك تصبح حقيقة معتمدة')} style={{ flex: 1, minWidth: 160 }} />
        <button className="btn sm pri">{L('Save answer', 'احفظ الإجابة')}</button>
      </form>
    </>
    : edit
      ? <form className="row" style={{ margin: '6px 0' }} onSubmit={save}>
        <select name="cat" aria-label={L('Category', 'الفئة')} defaultValue={f.cat}>
          {cats.map((k) => { const n = catName(k); return <option key={k} value={k}>{L(n[0], n[1])}</option>; })}
        </select>
        <input name="t" defaultValue={f.text} dir="auto" aria-label={L('Edit finding', 'تعديل النتيجة')} style={{ flex: 1, minWidth: 160 }} />
        <button className="btn sm pri">{L('Save', 'احفظ')}</button>
      </form>
      : f.web === 'brand' ? <BrandFinding f={f} edit={bEdit} />
        : <p className="ft" dir="auto">{f.text}<Swatches f={f} /></p>;
  return (
    <div className={'find ' + f.status + (f.type === 'conflict' ? ' conf' : '')}>
      <div className="row">
        <span className={'badge ' + ty[2]}>{L(ty[0], ty[1])}</span>
        {f.status === 'approved' && f.type !== 'fact' && TYPES[String(f.type)] && <span className={'badge ' + TYPES[String(f.type)][2]}>{L(TYPES[String(f.type)][0], TYPES[String(f.type)][1])}</span>}
        {f.isNew && f.status === 'pending' && <span className="badge b-new">{L('Proposed update', 'تحديث مقترح')}</span>}
        {f.web === 'brand' && <>
          <span className="badge b-int">{L('Found on your website', 'وُجد على موقعك')}</span>
          {f.edited && <span className="badge">{L('Edited by you', 'عدّلتها أنت')}</span>}
          {f.share && <span className="badge b-hyp">{L('may be a share image, not the logo', 'قد تكون صورة مشاركة وليست الشعار')}</span>}
        </>}
        {f.by === 'ai' && <span className="badge b-int" data-ai-badge>{L('Suggested by AI', 'اقتراح الذكاء الاصطناعي')}</span>}
        {f.needs && f.status === 'pending' && <span className="badge b-hyp">{L('Needs your decision', 'يحتاج قرارك')}</span>}
        {f.primary && f.status === 'approved' && <span className="badge">{L('Main action button', 'زر الإجراء الأساسي')}</span>}
        {f.status === 'rejected' && <span className="badge b-unk">{L('Dismissed', 'مستبعدة')}</span>}
        {f.noEv && f.status === 'pending' && <span className="badge b-bad">{L('No source evidence — cannot be approved', 'بلا دليل من المصادر — لا يمكن اعتمادها')}</span>}
      </div>
      {body}
      {f.status === 'pending' && !unk && f.ev && (
        <p className="fev" dir="auto"><q>{f.ev.length > 220 ? f.ev.slice(0, 220) + '…' : f.ev}</q>{src && <span className="muted"> — {src.title}</span>}</p>
      )}
      {unk ? (
        <details>
          <summary>{L('Why am I being asked this?', 'لماذا أُسأل عن هذا؟')}</summary>
          <p className="small">{L('None of your sources says this yet, so nothing is claimed. Your answer becomes an approved fact with you as its source.', 'لا يذكر أي مصدر من مصادرك هذا بعد، لذلك لا نفترض شيئاً. تصبح إجابتك حقيقة معتمدة ومصدرها أنت.')}</p>
          <dl>
            <dt>{L('Asked on', 'سُئل في')}</dt><dd>{f.date}</dd>
            <dt>{L('Status', 'الحالة')}</dt><dd>{f.status === 'pending' ? L('Waiting for your answer', 'بانتظار إجابتك') : f.status === 'rejected' ? L('Rejected', 'مرفوض') : L('Answered', 'تمت الإجابة')}</dd>
            {src && <><dt>{L('Source', 'المصدر')}</dt><dd dir="auto">{src.title}</dd></>}
          </dl>
        </details>
      ) : (
        <details>
          <summary>{L('Source and evidence', 'المصدر والدليل')}</summary>
          <dl>
            <dt>{L('Source', 'المصدر')}</dt>
            <dd dir="auto">{src ? src.title : f.web === 'brand' ? L('Found on your website', 'وُجد على موقعك') + ' — ' + (f.pageUrl || '') : f.type === 'user' ? L('Typed by a user', 'كتبه مستخدم') : L('Derived across sources', 'مشتق من عدة مصادر')}</dd>
            <dt>{L('Evidence', 'الدليل')}</dt><dd dir="auto"><q>{f.ev}</q></dd>
            <dt>{L('Extracted', 'استُخرج')}</dt><dd>{f.date}</dd>
            <dt>{L('Status', 'الحالة')}</dt>
            <dd>{f.status === 'approved' ? L('Approved by a person', 'اعتمده شخص') : f.status === 'rejected' ? L('Dismissed', 'مستبعدة') : L('Awaiting review', 'بانتظار المراجعة')}{f.edited ? ' · ' + L('edited', 'معدَّل') : ''}</dd>
          </dl>
        </details>
      )}
      {f.type === 'conflict' && f.status === 'pending' && co.length > 0 && <>
        <div className="grid g2 copts">
          {co.map((x) => { const s2 = c.sources.find((s) => s.id === x.src); return (
            <div key={x.id} className="copt">
              <p className="ft" dir="auto">{x.text}</p>
              <p className="fev" dir="auto"><q>{x.ev || ''}</q></p>
              <p className="small muted" dir="auto">{L('Source', 'المصدر')}: {s2 ? `${s2.title} · ${s2.date}` : '—'}</p>
              <button className="btn sm pri" onClick={() => run((y) => kKeep(y, x.id))}>{L('Keep this one', 'أبقِ على هذا')}</button>
            </div>
          ); })}
        </div>
        <p className="small muted">{L('Keeping one approves it, rejects the other version(s) and closes the conflict.', 'الإبقاء على أحدها يعتمده ويرفض النسخ الأخرى ويغلق التعارض.')}</p>
      </>}
      <ApprovalLine f={f} />
      {!unk && (
        <div className="row" style={{ marginTop: 8 }}>
          {f.status === 'rejected' && <button className="btn sm pri" onClick={() => run((x) => kUnreject(x, f.id))}>{L('Back to review', 'أعِدها للمراجعة')}</button>}
          {f.type === 'conflict' ? <button className="btn sm" onClick={() => run((x) => kReject(x, f.id))}>{L('Mark resolved', 'علّم كمحلول')}</button> : <>
            {f.status !== 'approved' && <button className="btn sm pri" onClick={() => run((x) => kApprove(x, f.id))}>{L('Confirm', 'أكّد')}</button>}
            {f.status !== 'rejected' && <button className="btn sm" onClick={() => run((x) => kReject(x, f.id))}>{L('Dismiss', 'استبعد')}</button>}
            {f.web === 'brand'
              ? <button className="btn sm" onClick={() => setBEdit(!bEdit)}>{bEdit ? L('Done', 'تم') : L('Edit', 'عدّل')}</button>
              : <button className="btn sm" onClick={() => setEdit(!edit)}>{L('Edit', 'عدّل')}</button>}
            {f.cat === 'ctas' && f.status === 'approved' && !f.primary && <button className="btn sm" onClick={() => run((x) => kPrimary(x, f.id))}>{L('Make primary', 'اجعلها الأساسية')}</button>}
          </>}
        </div>
      )}
    </div>
  );
}
