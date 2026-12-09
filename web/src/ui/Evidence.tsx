/* The evidence behind a recommendation, ported from public/index.html 3304–3313: evClean, evList, confChip, evCard
   and recDL, plus SKEL (3249) and the period select (rangeSel 3251). Golden-tested against the old HTML
   (structure and text). Latin runs in Arabic text are isolated with <Bd> as the old bd() did. */
import type { ReactNode } from 'react';
import { fmt } from '../lib/format.ts';
import type { Range } from '../i18n/lang.ts';
import { Icon } from './Icon.tsx';
import { bdRuns } from './bidi.ts';

type L = (en: string, ar?: string) => string;
type Lang = 'en' | 'ar';

/** One recommendation from GET /audit (server/auditMeta.js decorate). */
export type AuditItem = {
  id: string; kind: 'strong' | 'weak' | 'risk' | 'opp' | 'gap' | string; cls?: string; basis?: string; title: string; why?: string; action?: string;
  ev?: string[]; evidence?: unknown[]; make?: 'campaign' | null; step?: unknown; exp?: unknown; seg?: string; metric?: string; obj?: string; need?: string;
  v?: number; e?: number; f?: number; u?: number; score?: number; conf?: 'low' | 'med' | 'high' | string;
  confidence?: { level: string; why: string }; rule?: boolean; engine?: string; period?: { from: string; to: string; range?: string } | null;
  dataset?: string; rows?: Record<string, number | null>; sources?: string[]; calc?: string[]; assumptions?: string[]; plat?: string;
  [k: string]: unknown;
};

/** Text with Latin / number runs isolated in Arabic (the old bd()). */
export function Bd({ t, lang }: { t: unknown; lang: Lang }) {
  return <>{bdRuns(t, lang).map((x, i) => (typeof x === 'string' ? x : <bdi key={i}>{x.r}</bdi>))}</>;
}

export const evClean = (e: unknown): string => {
  let t = String(e ?? '').replace(/\s*[—–-]\s*https?:\/\/\S+/g, '').replace(/https?:\/\/\S+/g, '').replace(/\s*[—–-]\s*$/, '').trim();
  try { t = decodeURIComponent(t); } catch { /* keep as is */ }
  return t;
};

export const confL = (k: string, L: L) => ({ high: L('High', 'عالية'), med: L('Medium', 'متوسطة'), low: L('Low', 'منخفضة') } as Record<string, string>)[k] || k;

export const ConfChip = ({ x, L }: { x: AuditItem; L: L }) => (
  <span className={'cf cf-' + (x.conf === 'low' ? 'low' : x.conf === 'high' ? 'high' : 'med')}>{confL(x.conf || 'med', L)}</span>
);

function EvList({ ev, L, lang }: { ev?: string[]; L: L; lang: Lang }) {
  const xs = [...new Set((ev || []).map(evClean).filter(Boolean))];
  const li = (e: string) => <li key={e} dir="auto"><Bd t={e} lang={lang} /></li>;
  if (xs.length <= 2) return <ul>{xs.map(li)}</ul>;
  return (
    <>
      <ul>{xs.slice(0, 2).map(li)}</ul>
      <details className="rdl-evm"><summary>{L(`Show all ${xs.length}`, `اعرض الكل (${xs.length})`)}</summary><ul>{xs.slice(2).map(li)}</ul></details>
    </>
  );
}

/** Evidence card: the data used and its period, the calculation, assumptions, confidence and who worked it out. */
export function EvCard({ x, L, lang, arab = false }: { x: AuditItem; L: L; lang: Lang; arab?: boolean }) {
  if (!x.confidence && !(x.calc && x.calc.length)) return null;
  const p = x.period;
  const rg: Record<string, string> = { '7': L('last 7 days', `آخر ${fmt(7, arab)} أيام`), '28': L('last 28 days', `آخر ${fmt(28, arab)} يوماً`), '90': L('last 90 days', `آخر ${fmt(90, arab)} يوماً`), all: L('all imported data', 'كل البيانات المستوردة') };
  const nm: Record<string, string> = { ga4: 'GA4', meta: 'Meta', gsc: 'Search Console', leads: L('Leads', 'العملاء المحتملون') };
  const rows = Object.entries(x.rows || {}).filter(([, n]) => n != null).map(([k, n]) => `${nm[k] || k}: ${fmt(n, arab)} ${L('rows', 'صف')}`).join(' · ');
  const sec = (t: string, body: ReactNode, k: string) => (body ? <div className="evc-s" key={k}><span className="rdl-l">{t}</span>{body}</div> : null);
  const li = (a?: string[]) => (a && a.length ? <ul>{a.map((t, i) => <li key={i} dir="auto"><Bd t={t} lang={lang} /></li>)}</ul> : null);
  const used = (p || rows || (x.sources && x.sources.length)) ? (
    <>
      {p && <p><span dir="ltr">{p.from} → {p.to}</span> · {rg[p.range || ''] || ''}</p>}
      {rows && <p>{rows}</p>}
      {x.sources && x.sources.length > 0 && <p dir="auto">{L('Sources', 'المصادر')}: {x.sources.join(' · ')}</p>}
    </>
  ) : null;
  return (
    <div className="evc" data-evc={x.id}>
      {sec(L('Data used', 'البيانات المستخدمة'), used, 'u')}
      {sec(L('Calculation', 'الحساب'), li(x.calc), 'c')}
      {sec(L('Assumptions', 'الافتراضات'), li(x.assumptions), 'a')}
      {x.confidence && sec(L('Confidence', 'الثقة'), <p><ConfChip x={x} L={L} /> <span dir="auto">{x.confidence.why.replace(/^[^:]{1,12}:\s*/, '')}</span></p>, 'f')}
      <p className="evc-eng">{L('Worked out by BrandPilot’s rules on the server from your data — not by an AI model.', 'حسبته قواعد BrandPilot على الخادم من بياناتك — وليس نموذج ذكاء اصطناعي.')}</p>
    </div>
  );
}

/** The details of a recommendation (recDL): evidence, the evidence card, the recommended action unless noAct, the
 *  measure, the objective, and the priority basis under "More detail". */
export function RecDL({ x, noAct, L, lang, arab = false }: { x: AuditItem; noAct?: boolean; L: L; lang: Lang; arab?: boolean }) {
  const met = (l: string, v = 0) => (
    <span className="rdm"><span>{l}</span><i aria-hidden="true">{[1, 2, 3].map((k) => <b key={k} className={k <= v ? 'on' : ''}></b>)}</i><span className="vh">{v}/3</span></span>
  );
  return (
    <div className="rdl">
      <div className="rdl-b rdl-ev"><span className="rdl-l"><Icon name="quote" size={14} />{L('Evidence', 'الدليل')}</span><EvList ev={x.ev} L={L} lang={lang} /></div>
      <EvCard x={x} L={L} lang={lang} arab={arab} />
      {!noAct && <div className="rdl-b rdl-act"><span className="rdl-l"><Icon name="next" size={14} />{L('Recommended action', 'الإجراء الموصى به')}</span><p dir="auto"><Bd t={x.action} lang={lang} /></p></div>}
      <div className="rdl-meta">
        <span><b>{L('Measure success by', 'يُقاس النجاح بـ')}</b>{x.metric}</span>
        <span><b>{L('Objective affected', 'الهدف المتأثر')}</b>{x.obj}</span>
        {!x.confidence && <span><b>{L('Confidence', 'الثقة')}</b><ConfChip x={x} L={L} /></span>}
      </div>
      <details className="rdl-more">
        <summary>{L('More detail', 'تفاصيل أكثر')}</summary>
        <p><b>{L('Further data needed', 'بيانات إضافية مطلوبة')}:</b> {x.need}</p>
        <div className="rdl-pr"><b>{L('Priority basis', 'أساس الأولوية')}</b>{met(L('value', 'القيمة'), x.v)}{met(L('evidence', 'الدليل'), x.e)}{met(L('urgency', 'الإلحاح'), x.u)}{met(L('effort', 'الجهد'), x.f)}</div>
      </details>
    </div>
  );
}

/** Placeholder lines while something loads (SKEL). */
export const Skel = ({ n = 3 }: { n?: number }) => (
  <span aria-hidden="true" style={{ display: 'block', marginTop: 10 }}><span className="sk t"></span>{['w8', '', 'w6', 'w4'].slice(0, n).map((w, i) => <span key={i} className={'sk ' + w}></span>)}</span>
);

/** The period select (rangeSel). */
export function RangeSelect({ value, onChange, L }: { value: Range; onChange(r: Range): void; L: L }) {
  const opts: [Range, string][] = [['7', L('Last 7 days', 'آخر 7 أيام')], ['28', L('Last 28 days', 'آخر 28 يوماً')], ['90', L('Last 90 days', 'آخر 90 يوماً')], ['all', L('All data', 'كل البيانات')]];
  return (
    <label className="row small"><span className="muted">{L('Period', 'الفترة')}</span>
      <select style={{ width: 'auto' }} aria-label={L('Period', 'الفترة')} value={value} onChange={(e) => onChange(e.target.value as Range)}>
        {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
