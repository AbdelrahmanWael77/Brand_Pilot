/* Company info (view `know`), ported from V.know in public/index.html (3539–3548). The evidence drawer opens on
   ?f=<id>; the analysis status bar comes with Task 10. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { catName, confOpts, kFold, KCH, kLane, kMatch, kScope, reqQ } from '../../lib/knowledge.ts';
import { useApp } from '../../state/store.ts';
import { Empty } from '../../ui/Empty.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { BulkDialog, KnowBulkBar, KnowNeeds, KnowSummary, KnowToc, type Chapter } from './KnowParts.tsx';
import { KnowSection, kSrc, type RowActs } from './KnowSection.tsx';
import { kApprove, kGo, kPickGo, kReject, kUnreject } from './knowActions.ts';
import { useKnow } from './useKnow.ts';
import { AddFactForm, EvidenceDrawer, ThemeBlock } from './EvidenceDrawer.tsx';
import { BrandKit } from './BrandFinding.tsx';
import { useWork } from '../../state/work.ts';
import { brandScan } from '../../state/website.ts';
import { WorkStatus } from '../Sources/WorkNotes.tsx';
import { SitePicker } from '../Sources/ReadTracker.tsx';
import { portfolio, type ProjectGroup } from '../../lib/portfolio.ts';

export function KnowScreen() {
  const { L, c, run } = useKnow();
  const nav = useNavigate();
  const syncApprovals = useApp((s) => s.syncApprovals);
  const [params, setParams] = useSearchParams();
  const q0 = params.get('q') || '';
  const q = q0.trim().toLowerCase();
  const [picked, setPicked] = useState<string[]>([]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [showEmpty, setShowEmpty] = useState(false);
  const [dialog, setDialog] = useState<string | null>(null);
  /* the statement to focus after the next render (set by Confirm / Dismiss) */
  const focusRow = useRef<string | null>(null);
  const [picker, setPicker] = useState(false);
  const brandBusy = useWork((w) => w.brandBusy === c?.id);
  const brandNotes = useWork((w) => (w.brandNotes && w.brandNotes.cid === c?.id ? w.brandNotes.notes : null));

  /* The server's approval statuses, so confirmed facts show who approved them (the old page waited for a save). */
  const cid = c?.id;
  useEffect(() => { if (cid) void syncApprovals(cid); }, [cid, syncApprovals]);

  /* After Confirm / Dismiss in the list, focus moves to the next statement to check (old wrapper at 5554). */
  useEffect(() => {
    const id = focusRow.current;
    if (!id) return;
    focusRow.current = null;
    document.querySelector<HTMLElement>('#' + CSS.escape(id) + ' .kr-a .btn')?.focus({ preventScroll: true });
  });

  const setQ = (v: string) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set('q', v); else n.delete('q'); return n; }, { replace: true });
  const openEvidence = (id: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('f', id); return n; });

  const co = useMemo(() => (c ? confOpts(c) : []), [c]);
  if (!c) return null;
  const lede = L(`What BrandPilot knows about ${c.name || 'your company'}. Only confirmed facts are used.`, `ما يعرفه BrandPilot عن ${c.name || 'شركتك'}. تُستخدم المعلومات المؤكدة فقط.`);
  const title = L('Company info', 'معلومات الشركة');

  if (!c.findings.length) return (
    <>
      <PageHeader title={title} lede={lede} />
      <WorkStatus onPick={() => nav('/onboard')} />
      <Empty title={L('No knowledge yet', 'لا معلومات بعد')} text={L('Add your website or a document — it is analysed as soon as it is added. BrandPilot never fills this in on its own.', 'أضف موقعك أو مستنداً — يُحلَّل فور إضافته. BrandPilot لا يملأ هذا من تلقاء نفسه.')} button={L('Add a source', 'أضف مصدراً')} to="/onboard" />
    </>
  );

  const chs: Chapter[] = KCH.map((x) => ({ ...x }));
  const used = new Set(chs.flatMap((x) => x.cats));
  const oth = [...new Set(c.findings.map((f) => String(f.cat)))].filter((k) => !used.has(k));
  if (oth.length) chs.push({ en: 'Other', ar: 'أخرى', cats: oth });
  const ready = kScope(c).ready.length;
  const dismissed = c.findings.filter((f) => f.status === 'rejected');
  const hits = q ? c.findings.filter((f) => f.status !== 'rejected' && !kLane(c, f, co) && kMatch(f, q)).length : 0;
  const folded = q ? 0 : chs.flatMap((x) => x.cats).filter((cat) => kFold(c, cat)).length;

  const nextRow = (id: string) => {
    const rows = [...document.querySelectorAll('#main .kl .kp-p')].map((x) => x.id);
    return rows[rows.indexOf('kr-' + id) + 1] || null;
  };
  const acts: RowActs = {
    picked,
    approve: (id) => { const nx = nextRow(id); focusRow.current = nx; run((x) => kApprove(x, id)); },
    reject: (id) => { const nx = nextRow(id); focusRow.current = nx; run((x) => kReject(x, id)); },
    open: openEvidence,
    pick: (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])),
  };
  const jump = (cat: string) => {
    if (q0) setQ('');
    if (!document.getElementById('ks-' + cat)) setShowEmpty(true);
    requestAnimationFrame?.(() => {
      const el = document.getElementById('ks-' + cat);
      if (!el) return;
      el.scrollIntoView?.({ block: 'start' });
      const h = el.querySelector('h3');
      if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    });
  };
  const askAll = () => {
    const s = kScope(c);
    if (!s.ready.length) return;
    if (s.claims.length) setDialog('');
    else run((x) => kGo(x, 'all', ''));
  };
  const plainCat = (cat: string) => run((x) => kGo(x, 'plain', cat));

  return (
    <>
      <PageHeader title={title} lede={lede}>
        <button className="btn" onClick={() => nav('/onboard')}>{L('Add a source', 'أضف مصدراً')}</button>
        {ready > 0 && <button className="btn pri" onClick={askAll}>{L(`Review all ${ready} pending`, `راجع كل المعلّق (${ready})`)}</button>}
      </PageHeader>
      <WorkStatus onPick={() => setPicker(true)} />
      <KnowSummary onJump={jump} />
      <KnowNeeds co={co} onEvidence={openEvidence} />
      <div className="kp">
        <KnowToc chs={chs} q={q0} onQ={setQ} onJump={jump} />
        <div className="kp-doc">
          {q && <p className="kq-n" role="status">{L(`${hits} statement(s) match “${q0.trim()}”`, `${hits} عبارة تطابق «${q0.trim()}»`)}</p>}
          {(() => {
            const body = chs.map((ch) => {
              const secs = ch.cats.map((cat) => (
                <KnowSection key={cat} cat={cat} q={q} co={co} showEmpty={showEmpty} open={!!open[cat]}
                  onMore={() => setOpen((o) => ({ ...o, [cat]: !o[cat] }))} onPlain={() => plainCat(cat)} acts={acts}
                  extra={cat === 'themes' ? <ThemeBlock /> : cat === 'brandid' ? <><BrandKit onDetails={openEvidence} onScan={() => void brandScan(c.id, c.website)} busy={brandBusy} notes={brandNotes} /><AddFactForm cat={cat} /></> : <AddFactForm cat={cat} />} />
              ));
              const visible = ch.cats.some((cat) => {
                const all = c.findings.filter((f) => f.cat === cat && f.status !== 'rejected' && !kLane(c, f, co));
                return q ? all.some((f) => kMatch(f, q)) : showEmpty || !kFold(c, cat);
              });
              return visible ? <section key={ch.en} className="kch"><h2 className="kch-h">{L(ch.en, ch.ar)}</h2>{secs}</section> : null;
            }).filter(Boolean);
            return body.length ? body : <p className="ks-empty">{L('No statement matches your search.', 'لا عبارة تطابق بحثك.')}</p>;
          })()}
          {folded > 0 && (
            <button className="btn sm ghost ks-more" onClick={() => setShowEmpty(!showEmpty)} aria-expanded={showEmpty}>
              {showEmpty ? L('Hide topics with nothing yet', 'أخفِ المواضيع الفارغة') : L(`Show ${folded} topics with nothing confirmed yet`, `اعرض ${folded} مواضيع بلا معلومة مؤكدة بعد`)}
            </button>
          )}
          {dismissed.length > 0 && (
            <details className="kdis">
              <summary>{L(`Dismissed (${dismissed.length})`, `المستبعدة (${dismissed.length})`)}</summary>
              <ul className="kl">
                {dismissed.map((f) => { const rq = f.type === 'unknown' ? reqQ(f.cat) : null, n = catName(f.cat); return (
                  <li key={f.id} className="kr">
                    <div className="kr-b">
                      <p className="kr-t" dir="auto">{rq ? L(rq[0], rq[1]) : f.text}</p>
                      <p className="kr-s"><span>{L(n[0], n[1])}</span> · <span dir="auto">{kSrc(c, f, L)}</span></p>
                    </div>
                    <button className="btn sm" onClick={() => run((x) => kUnreject(x, f.id))}>{L('Restore', 'استعِد')}</button>
                  </li>
                ); })}
              </ul>
            </details>
          )}
        </div>
      </div>
      {c.findings.length > 0 && <PortfolioCard />}
      <KnowBulkBar picked={picked} onGo={(v) => {
        let left: string[] = [];
        run((x) => { const r = kPickGo(x, picked, v); left = r.picked; return r.msg; });
        setPicked(left);
      }} />
      <EvidenceDrawer />
      {picker && <SitePicker onClose={() => setPicker(false)} />}
      {dialog !== null && (
        <BulkDialog cat={dialog} onClose={() => setDialog(null)} onGo={(mode) => { run((x) => kGo(x, mode, dialog)); setDialog(null); }} />
      )}
    </>
  );
}


/** Project portfolio analysis (the old know wrapper, public/index.html 4941–4943): the company CV's projects by
 *  industry and by service. "Ask the Marketing Director" opens the Director (it asks the question there once the
 *  Director screen moves). */
function PortfolioCard() {
  const { L, c } = useKnow();
  const nav = useNavigate();
  const P = portfolio(c);
  const t = (rows: ProjectGroup[], l: string) => rows.length
    ? (
      <div className="tw"><table>
        <thead><tr>{[l, L('Projects', 'المشاريع'), L('Latest year', 'أحدث سنة'), L('With outcome', 'بنتيجة')].map((x, i) => <th key={x} className={i ? 'n' : ''}>{x}</th>)}</tr></thead>
        <tbody>{rows.map((i) => (
          <tr key={i.n}><td dir="auto">{i.n}</td><td className="n">{i.c}</td><td className="n">{Math.max(0, ...i.rs.map((p) => p.year)) || '—'}</td><td className="n">{i.rs.filter((p) => p.out).length}</td></tr>
        ))}</tbody>
      </table></div>
    )
    : <p className="muted">{L('No rows in this period.', 'لا صفوف في هذه الفترة.')}</p>;
  return (
    <section className="card" style={{ marginTop: 16 }}>
      <h2>{L('Project portfolio analysis', 'تحليل سجل المشاريع')}</h2>
      {P.pr.length
        ? <>
          <p className="muted">{L(`Derived from ${P.pr.length} project entries in your company CV (${P.pr.filter((p) => p.ok).length} approved). Only approved projects are cited in campaigns.`, `مشتق من ${P.pr.length} مشروعاً في السيرة المؤسسية (${P.pr.filter((p) => p.ok).length} معتمد). المشاريع المعتمدة فقط تُذكر في الحملات.`)}</p>
          <div className="grid g2" style={{ marginTop: 10 }}><div>{t(P.ind, L('Industry / segment', 'القطاع / الشريحة'))}</div><div>{t(P.svc, L('Service delivered', 'الخدمة المقدَّمة'))}</div></div>
          <div className="row" style={{ marginTop: 10 }}><button className="btn sm pri" onClick={() => nav('/director')}>{L('Ask the Marketing Director about this', 'اسأل مدير التسويق عن هذا')}</button></div>
        </>
        : <p className="muted">{L('No projects found. Upload a company CV, corporate profile or case studies; list projects as “name | industry | service | year | outcome” under a “Projects” heading for best results.', 'لا مشاريع. ارفع السيرة المؤسسية أو الملف التعريفي أو دراسات الحالة؛ واسرد المشاريع بصيغة «الاسم | القطاع | الخدمة | السنة | النتيجة» تحت عنوان «المشاريع».')}</p>}
    </section>
  );
}
