/* The reading tracker (old readTrack 3397) and the website page picker (old sitePick 4986). */
import { useEffect, useRef, useState } from 'react';
import { useDialog } from '../../ui/useDialog.ts';
import { useNavigate } from 'react-router';
import { pgKey, pgPath, siteGoTxt, siteHave } from '../../lib/website.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useWork, type Site, type Work } from '../../state/work.ts';
import { readAll, readSelected, sitePending, skip, tick } from '../../state/website.ts';
import { useKnow } from '../Know/useKnow.ts';

type L = (en: string, ar?: string) => string;
export const DISC = (L: L) => [
  L('Reading provided sources', 'قراءة المصادر المقدَّمة'),
  L('Splitting documents into sections', 'تقسيم المستندات إلى أقسام'),
  L('Extracting statements with their evidence', 'استخراج العبارات مع أدلتها'),
  L('Checking sources against each other', 'مقارنة المصادر ببعضها'),
  L('Listing what no source answers', 'حصر ما لم يُجب عنه أي مصدر'),
];
/** "Paused at the reading allowance — goes on by itself at HH:MM." */
export const limitTxt = (until: number | undefined, L: L) => {
  if (!until) return null;
  const t = new Date(until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return <span className="muted" data-limit-wait> {L(`Paused at the reading allowance — goes on by itself at ${t}.`, `متوقف مؤقتاً عند حد القراءة — يكمل تلقائياً عند ${t}.`)}</span>;
};

/** Whether the tracker shows for this company (readTrack's own test): reading a website, finding facts or the AI at
 *  work. On Home (home) the finished state is not shown, so Home moves on to the findings. */
export function readTrackShows(cid: string, w: Work, home = false): boolean {
  const r = w.rd && w.rd.cid === cid ? w.rd : null, x = w.site && w.site.cid === cid ? w.site : null;
  const d = w.disc && w.disc.cid === cid ? w.disc : null, ai = w.aiWait === cid || !!(w.aiRead && w.aiRead.cid === cid);
  const fin = !!r && !(w.scanning && !!r) && !d && !ai && (!x || x.st === 'done');
  return !!(r || d || ai) && !(fin && home);
}

export function ReadTracker({ onPick, onDone, home = false }: { onPick(): void; onDone(next: 'know' | ''): void; home?: boolean }) {
  const { L, c } = useKnow();
  const w = useWork();
  /* the clock for the elapsed seconds, read in the interval (never during render) */
  const [now, setNow] = useState(() => Date.now());
  const r = w.rd && w.rd.cid === c.id ? w.rd : null, x = w.site && w.site.cid === c.id ? w.site : null;
  const d = w.disc && w.disc.cid === c.id ? w.disc : null, ar = w.aiRead && w.aiRead.cid === c.id ? w.aiRead : null;
  const ai = w.aiWait === c.id || !!ar, scan = w.scanning && !!r, site = !!r, fin = !!r && !scan && !d && !ai && (!x || x.st === 'done');
  useEffect(() => { if (!scan) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [scan]);
  if (!readTrackShows(c.id, w, home)) return null;
  const F = c.findings.filter((f) => f.status === 'pending');
  const st = (a: boolean, dn: boolean) => (a ? 'a' : dn ? 'd' : '');
  const host = r ? r.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '') : '';
  const steps: [string, string, React.ReactNode][] = [];
  if (site) steps.push(
    [L('Open the website', 'فتح الموقع'), st(scan, !scan), scan ? <><span dir="ltr">{host}</span> · <b data-rd-sec>{Math.max(0, Math.round((now - r!.t0) / 1000))}</b> {L('s — usually 10 to 40 seconds', 'ث — عادةً من 10 إلى 40 ثانية')}</> : ''],
    [L('Choose the pages to read', 'اختيار الصفحات'), st(x?.st === 'pick', !!x && (x.st === 'read' || x.st === 'done') || (!scan && !x)), x?.st === 'pick' ? L('Waiting for you — tick the pages that describe the business, then read them.', 'بانتظارك — حدّد الصفحات التي تصف النشاط ثم اقرأها.') : x?.skip ? L('Skipped — only the first page is used.', 'تم التخطي — تُستخدم الصفحة الأولى فقط.') : !scan && !x ? L('No other pages were found on it.', 'لم توجد صفحات أخرى.') : ''],
    [L('Read the pages', 'قراءة الصفحات'), st(x?.st === 'read', x?.st === 'done' || (!scan && !x)), x?.st === 'read' ? <>{x.i} / {x.n} · <span dir="auto">{x.cur}</span>{limitTxt(x.until, L)}</> : x?.st === 'done' && !x.skip ? L(`${x.ok} of ${x.n} read`, `قُرئت ${x.ok} من ${x.n}`) : ''],
  );
  steps.push(
    [L('Find the facts', 'استخراج الحقائق'), st(!!d || ai, !d && !ai && c.findings.length > 0 && !scan && !sitePending(c.id)), d ? DISC(L)[Math.min(d.step, 4)] : ar ? <>{L(`The AI is analysing source ${ar.i || 1} of ${ar.n || 1}`, `الذكاء الاصطناعي يحلّل المصدر ${ar.i || 1} من ${ar.n || 1}`)} · <span dir="auto">«{ar.title}»</span>{limitTxt(ar.until, L)}</> : ai ? L('The AI is starting to analyse your sources…', 'يبدأ الذكاء الاصطناعي تحليل مصادرك…') : ''],
    [L('Ready for your review', 'جاهز لمراجعتك'), fin ? 'd' : '', fin ? L(`${F.length} fact(s) waiting — nothing is used until you approve it.`, `${F.length} حقيقة بانتظارك — لا يُستخدم شيء قبل اعتمادك.`) : ''],
  );
  return (
    <section className="rd" role="status" aria-live="polite">
      <header className="rd-hd">
        <div><span className="rd-k">{fin ? L('Done', 'اكتمل') : L('Working on it', 'جارٍ العمل')}</span><h2>{site ? L(`Getting to know ${host}`, `نتعرّف على ${host}`) : L('Reading your sources', 'قراءة مصادرك')}</h2></div>
        {!fin && <span className="rd-spin" aria-hidden="true"></span>}
      </header>
      <ol className="rd-s">
        {steps.map(([t, s, m], i) => <li key={i} className={s}><i>{s === 'd' ? <Icon name="check" size={12} /> : i + 1}</i><div><b>{t}</b>{m ? <span>{m}</span> : null}</div></li>)}
      </ol>
      {x?.st === 'pick' && (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          <button className="btn pri" onClick={onPick}>{L('Choose the pages', 'اختر الصفحات')} <Icon name="next" size={15} /></button>
          <button className="btn" onClick={() => skip(c.id)}>{L('Only the first page', 'الصفحة الأولى فقط')}</button>
        </div>
      )}
      {fin ? (
        <div className="row">
          <button className="btn pri" onClick={() => onDone('know')}>{L('Review the facts', 'راجع الحقائق')} <Icon name="next" size={15} /></button>
          <button className="btn" onClick={() => onDone('')}>{L('Add another source', 'أضف مصدراً آخر')}</button>
        </div>
      ) : <p className="muted small rd-n">{L('You can leave this page — the reading goes on, and the guide shows where it is.', 'يمكنك مغادرة هذه الصفحة — تستمر القراءة.')}</p>}
    </section>
  );
}

/** The page picker (a dialog): suggested pages first, already-read pages disabled. */
export function SitePicker({ onClose }: { onClose(): void }) {
  const { L, c } = useKnow();
  const nav = useNavigate();
  const ai = useWork((w) => w.ai);
  const x = useWork((w) => w.site) as Site | null;
  const box = useRef<HTMLDivElement>(null);
  useDialog(box, onClose);
  if (!x) return null;
  const close = <button className="btn" onClick={onClose}>{L('Close', 'إغلاق')}</button>;
  let body: React.ReactNode;
  if (x.cid !== c.id) body = <><h2>{L('Website pages', 'صفحات الموقع')}</h2><p className="muted" style={{ margin: '8px 0 14px' }}>{L('This list belongs to another company. Open its sources to continue.', 'هذه القائمة تخص شركة أخرى. افتح مصادرها للمتابعة.')}</p>{close}</>;
  else if (x.st === 'read') body = <>
    <h2>{L('Reading the website', 'جارٍ قراءة الموقع')}</h2>
    <p className="note" style={{ margin: '12px 0' }} role="status" data-site-reading>{L(`Reading page ${x.i} of ${x.n}…`, `جارٍ قراءة الصفحة ${x.i} من ${x.n}…`)} <span dir="auto">«{x.cur}»</span>{limitTxt(x.until, L)}</p>
    <p className="muted small" style={{ marginBottom: 14 }}>{L('Pages are read one at a time. You can close this and keep working — the reading continues.', 'تُقرأ الصفحات واحدة تلو الأخرى. يمكنك إغلاق هذه النافذة ومتابعة العمل — القراءة مستمرة.')}</p>{close}
  </>;
  else if (x.st === 'done') body = <>
    <h2>{L('Website pages read', 'تمت قراءة صفحات الموقع')}</h2>
    <div data-site-done>
      <p className={'note' + (x.ok ? ' g' : '')} style={{ margin: '12px 0 8px' }} role="status">
        {L(`${x.ok} of ${x.n} page(s) read and added as sources.`, `قُرئت ${x.ok} من ${x.n} صفحة وأُضيفت كمصادر.`)}
        {x.ok ? ' ' + L('They are analysed like any other source; nothing is approved without you.', 'تُحلَّل مثل أي مصدر آخر؛ لا يُعتمد شيء بدونك.') : ''}
        {x.dup ? ' ' + L(`${x.dup} led to a page that is already a source and added nothing.`, `${x.dup} أدّت إلى صفحة موجودة بالفعل كمصدر ولم تُضف شيئاً.`) : ''}
      </p>
      {x.fail.length > 0 && <div className="note w" style={{ marginBottom: 8 }}><b>{L('Not read', 'لم تُقرأ')}:</b><ul style={{ margin: '6px 0 0', paddingInlineStart: 18 }}>{x.fail.map((f, i) => <li key={i}><span dir="auto">{f.t}</span> — {f.why}</li>)}</ul></div>}
    </div>
    <div className="row" style={{ gap: 8, marginTop: 14, flexWrap: 'wrap' }}>{x.ok > 0 && <button className="btn pri" onClick={() => { onClose(); nav('/know'); }}>{L('Review in Company info', 'راجع في معلومات الشركة')}</button>}{close}</div>
  </>;
  else {
    const have = siteHave(c), sug = new Set(x.sug), sel = new Set(x.sel);
    const ord = x.links.map((_, i) => i).sort((a, b) => (sug.has(x.links[b].url) ? 1 : 0) - (sug.has(x.links[a].url) ? 1 : 0) || a - b);
    const left = x.links.filter((l) => !have.has(pgKey(l.url))).length;
    body = <>
      <h2>{L('Choose the pages to read', 'اختر الصفحات التي تُقرأ')}</h2>
      <p className="muted" style={{ margin: '6px 0 10px' }}>{!sug.size ? L('Tick the pages that describe your company.', 'حدّد الصفحات التي تصف شركتك.') : x.by === 'ai' ? L('The AI ticked the pages that usually describe a business. Change them if you like.', 'حدّد الذكاء الاصطناعي الصفحات التي تصف النشاط عادةً. غيّرها إن شئت.') : L('We ticked the pages that usually describe a business (about, services, pricing, contact). Change them if you like.', 'حدّدنا الصفحات التي تصف النشاط عادةً (من نحن، الخدمات، الأسعار، التواصل). غيّرها إن شئت.')}</p>
      <div data-site-list style={{ maxHeight: '44vh', overflow: 'auto', border: '1px solid var(--line)', borderRadius: 10, padding: '4px 10px' }}>
        {ord.map((i) => { const l = x.links[i], h = have.has(pgKey(l.url)); return (
          <label key={l.url} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '7px 0', borderBottom: '1px solid var(--line)' }}>
            <input type="checkbox" style={{ marginTop: 4 }} disabled={h} checked={!h && sel.has(l.url)} onChange={(e) => tick(l.url, e.target.checked)} />
            <span style={{ minWidth: 0 }}>
              <b dir="auto">{l.label || pgPath(l.url)}</b>{' '}
              {h ? <span className="badge">{L('Already a source', 'مصدر موجود')}</span> : sug.has(l.url) ? <span className="badge b-int">{x.by === 'ai' ? L('Suggested by AI', 'اقتراح الذكاء الاصطناعي') : L('Suggested', 'مقترحة')}</span> : null}
              <br /><span className="muted small" dir="ltr" style={{ wordBreak: 'break-all' }}>{pgPath(l.url)}</span>
            </span>
          </label>
        ); })}
      </div>
      <div style={{ height: 14 }}></div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button className="btn pri" data-site-go disabled={!x.sel.length} onClick={() => { onClose(); void readSelected(c.id); }}>{siteGoTxt(x.sel.length, L)}</button>
        {left > 0 && <button className="btn" onClick={() => { onClose(); void readAll(c.id); }}>{L(`Read all ${left} pages`, `اقرأ كل الصفحات (${left})`)}</button>}
        <button className="btn" onClick={() => { onClose(); skip(c.id); }}>{L('Only the first page', 'الصفحة الأولى فقط')}</button>
      </div>
      {ai === true && left > 0 && <p className="muted small" style={{ marginTop: 10 }} data-read-all-warn>{L('Reading every page takes longer and uses more AI.', 'قراءة كل الصفحات تستغرق وقتاً أطول وتستهلك ذكاءً اصطناعياً أكثر.')}</p>}
    </>;
  }
  return (
    <div className="ov" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" ref={box} onClick={(e) => e.stopPropagation()}>{body}</div>
    </div>
  );
}
