/* Home in normal mode (homeHTML, public/index.html 3352–3372): greeting and the period's sentence, "Your next step"
   from the recommendations, the key numbers against the previous period, and the ask box. Golden-tested against
   the old HTML (structure and text). */
import { useState, type FormEvent } from 'react';
import type { Range } from '../../i18n/lang.ts';
import { agg, periods, tracked } from '../../lib/metrics.ts';
import { fmt } from '../../lib/format.ts';
import { ASKQ, goalTxt, greet, stepOf } from '../../lib/home.ts';
import type { RecsView } from '../../state/recs.ts';
import type { Company } from '../../state/company.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Bd, evClean, RangeSelect, RecDL, Skel, type AuditItem } from '../../ui/Evidence.tsx';

type L = (en: string, ar?: string) => string;
export type HomeActs = {
  go(view: string): void;
  range(r: Range): void;
  task(x: AuditItem): void;
  campaign(x: AuditItem): void;
  openCampaign(id: string): void;
  ask(q: string): void;
};

export function HomeNormal({ c, recs, L, lang, range, hour, arab = false, acts }: {
  c: Company; recs: RecsView; L: L; lang: 'en' | 'ar'; range: Range; hour: number; arab?: boolean; acts: HomeActs;
}) {
  const [q, setQ] = useState('');
  const P = periods(c, range), a = P && agg(c, P.cur), b = P && P.prev && agg(c, P.prev);
  const x = recs.items.find((i) => i.kind !== 'strong') || null;
  const enqOn = !!(a && tracked(c));
  const f = (n: number) => fmt(n, arab);
  const lead = ({ '7': L('In the last 7 days', 'في آخر 7 أيام'), '28': L('In the last 28 days', `في آخر ${f(28)} يوماً`), '90': L('In the last 90 days', `في آخر ${f(90)} يوماً`), all: L('Across all your data', 'في كل بياناتك') } as Record<string, string>)[range] || '';
  const vs = ({ '7': L('Compared with the 7 days before', 'مقارنةً بالأيام السبعة السابقة'), '28': L('Compared with the 28 days before', `مقارنةً بالـ${f(28)} يوماً السابقة`), '90': L('Compared with the 90 days before', `مقارنةً بالـ${f(90)} يوماً السابقة`) } as Record<string, string>)[range] || '';
  const parts = a ? [a.g.length ? L(`${f(a.sessions)} website visits`, `${f(a.sessions)} زيارة للموقع`) : '', enqOn ? L(`${f(a.enq)} enquiries`, `${f(a.enq)} استفساراً`) : ''].filter(Boolean) : [];
  /* the sentence, with the company name isolated as the old <bdi> */
  const sentence = parts.length
    ? (() => {
      const [before, after] = L(`${lead}, \u0000 had ${parts.join(' and ')}.`, `${lead} حققت \u0000 ${parts.join(' و')}.`).split('\u0000');
      return <>{before}<bdi>{c.name}</bdi>{after}</>;
    })()
    : L('Add your results to see how your marketing is going.', 'أضف نتائجك لترى كيف يسير تسويقك.');
  const dl = (v: number, p: number | false | null | undefined) => {
    if (v == null || !p) return null;
    const d = Math.round(((v - p) / p) * 100);
    return d ? <span className={'h7-d ' + (d > 0 ? 'up' : 'dn')}>{d > 0 ? '↑' : '↓'} <bdi dir="ltr">{f(Math.abs(d))}%</bdi></span> : <span className="h7-d">{L('No change', 'بلا تغيير')}</span>;
  };
  const st: [string, number, number | false | null | undefined][] = a
    ? ([a.g.length ? [L('Website visits', 'زيارات الموقع'), a.sessions, b && b.sessions] : null, enqOn ? [L('Enquiries', 'الاستفسارات'), a.enq, b && b.enq] : null, a.l.length ? [L('Qualified leads', 'العملاء المؤهلون'), a.qual, b && b.qual] : null]
      .filter(Boolean) as [string, number, number][]).slice(0, 3)
    : [];
  const goal = goalTxt(c, lang);
  const has = x && (c.campaigns as { id: string; rec?: string }[]).find((k) => k.rec === x.id);
  const task = x && (c.tasks as { rec?: string }[]).some((t) => t.rec === x.id);
  const act = !x ? null
    : has ? <button className="btn pri" onClick={() => acts.openCampaign(has.id)}>{L('Open the campaign', 'افتح الحملة')}</button>
      : x.make === 'campaign' ? <button className="btn pri" onClick={() => acts.campaign(x)}>{L('Create campaign', 'أنشئ الحملة')}</button>
        : task ? <button className="btn pri" onClick={() => acts.go('auto')}>{L('Open my tasks', 'افتح مهامي')}</button>
          : <button className="btn pri" onClick={() => acts.task(x)}>{L('Add to my tasks', 'أضف إلى مهامي')}</button>;
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); if (q.trim()) acts.ask(q.trim()); };

  return (
    <div className="h7">
      <header className="h7-hd">
        <div>
          <h1>{greet(hour, L)}</h1>
          <p className="h7-s">{sentence}{x && <> <mark className="h7-hi" dir="auto"><Bd t={x.title} lang={lang} /></mark>.</>}</p>
        </div>
        {P && <div className="h7-per"><RangeSelect value={range} onChange={acts.range} L={L} /></div>}
      </header>
      <div className="h7-g">
        {x ? (
          <section className="h7-next" aria-labelledby="h7-xh">
            <p className="h7-k">{L('Your next step', 'خطوتك التالية')}</p>
            <h2 id="h7-xh" dir="auto"><Bd t={stepOf(x)} lang={lang} /></h2>
            {x.ev && x.ev[0] && <p className="h7-why" dir="auto"><Bd t={evClean(x.ev[0])} lang={lang} /></p>}
            <div className="h7-a">{act}<button className="h7-q" onClick={() => acts.go('audit')}>{L('All next steps', 'كل الخطوات التالية')}<Icon name="next" size={15} /></button></div>
            <details className="h7-see">
              <summary>{L('See why', 'لماذا؟')}</summary>
              <div>
                {x.action && <p dir="auto"><b>{L('What to do', 'ماذا تفعل')}:</b> <Bd t={x.action} lang={lang} /></p>}
                <p dir="auto"><Bd t={x.why} lang={lang} /></p>
                <RecDL x={x} noAct L={L} lang={lang} arab={arab} />
              </div>
            </details>
          </section>
        ) : (
          <section className="h7-next" aria-live="polite">
            <p className="h7-k">{L('Your next step', 'خطوتك التالية')}</p>
            {recs.loading
              ? <><p className="muted" role="status">{L('Working out your next step…', 'جارٍ تحديد خطوتك التالية…')}</p><Skel n={2} /></>
              : <><h2>{L('Add a source to get your first next step.', 'أضف مصدراً لتحصل على خطوتك التالية الأولى.')}</h2><div className="h7-a"><button className="btn pri" onClick={() => acts.go('onboard')}>{L('Add a source', 'أضف مصدراً')}</button></div></>}
          </section>
        )}
        <section className="h7-nums" aria-labelledby="h7-nh">
          <h2 className="vh" id="h7-nh">{L('Key numbers', 'الأرقام الرئيسية')}</h2>
          {goal && <p className="h7-goal" dir="auto"><span>{L('Your goal', 'هدفك')}</span>{goal}</p>}
          {st.length ? (
            <>
              <dl>{st.map(([l, v, p]) => <div className="h7-st" key={l}><dt>{l} {dl(v, p)}</dt><dd>{f(v)}</dd></div>)}</dl>
              {b && vs && <p className="h7-vs">{vs}</p>}
              <p className="h7-all"><button className="h7-q" onClick={() => acts.go('analytics')}>{L('All numbers', 'كل الأرقام')}<Icon name="next" size={15} /></button></p>
            </>
          ) : (
            <div className="h7-empty"><p className="muted">{L('No results yet. Add your first export.', 'لا نتائج بعد. أضف أول ملف نتائج.')}</p><button className="btn" onClick={() => acts.go('integ')}>{L('Add data', 'أضف بيانات')}</button></div>
          )}
        </section>
      </div>
      <section className="h7-ask" aria-labelledby="h7-ah">
        <h2 id="h7-ah">{L('Ask about your marketing', 'اسأل عن تسويقك')}</h2>
        <form className="h7-box" onSubmit={submit}>
          <Icon name="search" size={20} />
          <input id="h7q" name="q" required maxLength={1000} dir="auto" aria-labelledby="h7-ah" value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('For example: why do we get visits but few enquiries?', 'مثلاً: لماذا نحصل على زيارات واستفسارات قليلة؟')} />
          <button className="btn pri">{L('Ask', 'اسأل')}</button>
        </form>
        <div className="h7-pills" role="group" aria-label={L('Suggested questions', 'أسئلة مقترحة')}>
          {ASKQ(L).slice(0, 3).map((s) => <button key={s} className="h7-pill" dir="auto" onClick={() => acts.ask(s)}>{s}</button>)}
        </div>
      </section>
    </div>
  );
}
