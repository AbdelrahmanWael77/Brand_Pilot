/* What fact finding is doing (old kWork 3532 on Company info, aiDiscNote 5335 and the "Reading finished" note on
   Sources). */
import { useNavigate } from 'react-router';
import { useWork } from '../../state/work.ts';
import { aiDisc } from '../../state/discover.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useKnow } from '../Know/useKnow.ts';
import { DISC, limitTxt } from './ReadTracker.tsx';

/** The status bar of Company info: still analysing (with progress), or analysis finished until dismissed. */
export function WorkStatus({ onPick }: { onPick(): void }) {
  const { L, c } = useKnow();
  const w = useWork();
  const ai = w.aiRead && w.aiRead.cid === c.id ? w.aiRead : null, x = w.site && w.site.cid === c.id ? w.site : null;
  const d = w.disc && w.disc.cid === c.id ? w.disc : null, web = w.scanning && !!w.rd && w.rd.cid === c.id;
  const busy = web ? L('Reading your website…', 'جارٍ قراءة موقعك…')
    : x && x.st === 'pick' ? L('Waiting for you to choose which website pages to read.', 'بانتظار اختيارك لصفحات الموقع التي تُقرأ.')
      : x && x.st === 'read' ? <>{L(`Reading website page ${x.i} of ${x.n}…`, `جارٍ قراءة صفحة الموقع ${x.i} من ${x.n}…`)}{limitTxt(x.until, L)}</>
        : d ? L('Finding the facts in your sources…', 'جارٍ استخراج الحقائق من مصادرك…')
          : ai ? <>{L(`The AI is analysing source ${ai.i || 1} of ${ai.n || 1}`, `الذكاء الاصطناعي يحلّل المصدر ${ai.i || 1} من ${ai.n || 1}`)} · <span dir="auto">«{ai.title}»</span>{limitTxt(ai.until, L)}</>
            : w.aiWait === c.id ? L('The AI is starting to analyse your sources…', 'يبدأ الذكاء الاصطناعي تحليل مصادرك…') : null;
  const pct = x && x.st === 'read' ? (x.i - 1) / (x.n || 1) : d ? d.step / DISC(L).length : ai ? ((ai.i || 1) - 1) / (ai.n || 1) : -1;
  if (busy) return (
    <div className="note kw" role="status" aria-live="polite" data-k-work>
      <span className="rd-spin" aria-hidden="true"></span>
      <div>
        <b>{L('Still analysing — more facts may appear here.', 'ما زال التحليل جارياً — قد تظهر هنا حقائق أخرى.')}</b><br />
        <span className="small">{busy}</span>
        {pct < 0 ? <div className="meter ind" aria-hidden="true"><i></i></div>
          : <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)} aria-label={L('Analysis progress', 'تقدّم التحليل')}><i style={{ width: Math.max(3, Math.round(pct * 100)) + '%' }}></i></div>}
      </div>
      {x && x.st === 'pick' && <button className="btn sm" onClick={onPick}>{L('Choose the pages', 'اختر الصفحات')}</button>}
    </div>
  );
  const on = w.ai === true;
  const aiDn = on && w.aiDone && w.aiDone.cid === c.id && !w.aiDone.seen ? w.aiDone : null;
  const ddn = !on && w.discDone && w.discDone.cid === c.id && !w.discDone.seen ? w.discDone : null;
  if (!aiDn && !ddn) return null;
  const err = aiDn?.err || '';
  const msg = aiDn
    ? L(`The AI read ${aiDn.sources} source(s) and suggested ${aiDn.n} new fact(s).`, `قرأ الذكاء الاصطناعي ${aiDn.sources} مصدر واقترح ${aiDn.n} حقيقة جديدة.`) + (err ? ' ' + L(`It could not read “${aiDn.errTitle || ''}”.`, `تعذّرت قراءة «${aiDn.errTitle || ''}».`) : '')
    : L(`${ddn!.n} new fact(s) found.`, `وُجدت ${ddn!.n} حقيقة جديدة.`);
  const seen = () => useWork.setState((s) => ({ aiDone: s.aiDone ? { ...s.aiDone, seen: true } : null, discDone: s.discDone ? { ...s.discDone, seen: true } : null }));
  return (
    <div className={'note ' + (err ? 'w' : 'g') + ' kw'} role="status" aria-live="polite" data-k-done>
      <Icon name={err ? 'alert' : 'check'} size={18} />
      <div>
        <b>{err ? L('The AI analysis stopped before the end.', 'توقف تحليل الذكاء الاصطناعي قبل نهايته.') : L('Analysis finished — all your sources are analysed.', 'اكتمل التحليل — حُلّلت كل مصادرك.')}</b><br />
        <span className="small">{msg}</span>
      </div>
      {err && <button className="btn sm" onClick={() => void aiDisc(c.id)}>{L('Read with AI', 'اقرأ بالذكاء الاصطناعي')}</button>}
      <button className="btn sm ghost" onClick={seen}>{L('OK', 'حسناً')}</button>
    </div>
  );
}

/** Sources: what AI reading sends, its progress and its result (only when AI reading is on). */
export function AiNote() {
  const { L, c } = useKnow();
  const nav = useNavigate();
  const w = useWork();
  if (w.ai !== true) return null;
  const rd = w.aiRead && w.aiRead.cid === c.id ? w.aiRead : null, d = rd || !w.aiDone || w.aiDone.cid !== c.id ? null : w.aiDone;
  return <>
    <p className="src-ai" data-ai-note><Icon name="spark" size={14} />{L('AI reading is on. The text of your sources is sent to the AI model to suggest findings — each with the sentence it came from. Nothing is approved without you.', 'قراءة الذكاء الاصطناعي مفعّلة. يُرسَل نص مصادرك إلى نموذج الذكاء الاصطناعي ليقترح نتائج — كل نتيجة مع الجملة التي جاءت منها. لا يُعتمد شيء بدونك.')}</p>
    {rd && <p className="note" style={{ marginTop: 8 }} role="status" data-ai-reading><span dir="auto">{L('The AI is reading', 'الذكاء الاصطناعي يقرأ')} «{rd.title}»…</span>{limitTxt(rd.until, L)} <span className="muted">{L('This can take up to a minute. You can keep working.', 'قد يستغرق ذلك حتى دقيقة. يمكنك متابعة العمل.')}</span></p>}
    {d && (
      <div className={'note' + (d.err ? ' w' : ' g')} style={{ marginTop: 8 }} role="status" data-ai-done>
        {d.sources || d.n ? L(`${d.n} new finding(s) suggested by the AI`, `${d.n} نتيجة جديدة اقترحها الذكاء الاصطناعي`) + (d.known ? L(`, ${d.known} already in your Company info`, `، و${d.known} موجودة بالفعل في معلومات الشركة`) : '') + (d.dropped ? L(`, ${d.dropped} dropped because the quote was not found in the source`, `، وحُذفت ${d.dropped} لأن الاقتباس غير موجود في المصدر`) : '') + '. ' : ''}
        {d.err ? L(`The AI could not read “${d.errTitle}”. The findings of the rules engine are unaffected; you can try again.`, `تعذّر على الذكاء الاصطناعي قراءة «${d.errTitle}». نتائج نظام القواعد لم تتأثر؛ يمكنك المحاولة مجدداً.`) : ''}
        {d.n > 0 && <> <button className="btn sm pri" onClick={() => nav('/know')}>{L('Review in Company info', 'راجع في معلومات الشركة')}</button></>}
        {d.err && <> <button className="btn sm" onClick={() => void aiDisc(c.id)}>{L('Read with AI', 'اقرأ بالذكاء الاصطناعي')}</button></>}
      </div>
    )}
  </>;
}

/** "Reading finished: N new finding(s)…" on Sources, after Read my sources or a new source. */
export function DiscDoneNote() {
  const { L, c } = useKnow();
  const nav = useNavigate();
  const dd = useWork((w) => (w.discDone && w.discDone.cid === c.id && !w.disc ? w.discDone : null));
  if (!dd) return null;
  const F = c.findings, needs = F.filter((f) => f.needs && f.status === 'pending').length, open = F.filter((f) => f.type === 'unknown' && f.status === 'pending').length;
  return (
    <div className="note g" role="status">
      {L(`Reading finished: ${dd.n} new finding(s). ${needs} need your decision and ${open} question(s) remain open.`, `انتهت القراءة: ${dd.n} نتيجة جديدة. ${needs} تحتاج قرارك و${open} سؤال ما زال مفتوحاً.`)}{' '}
      <button className="btn sm pri" onClick={() => nav('/know')}>{L('Review in Company info', 'راجع في معلومات الشركة')}</button>
    </div>
  );
}
