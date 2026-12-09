/* The Guide (guideDock, public/index.html 3202–3220; gdT 5229, gdAll 5230, gdDl 5582, flowGo 5228): a header
   button and a panel at the top of the screen — the step this screen belongs to, the one thing to do now, its
   checklist, all steps, and the demo checklist in demo mode. Golden-tested against the old panel HTML. */
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { FLOW, FLOW_G, flowCur, guideSteps, stepView, type Step } from '../lib/flow.ts';
import type { Company } from '../state/company.ts';
import { discover } from '../state/discover.ts';
import { Icon } from '../ui/Icon.tsx';

type L = (en: string, ar?: string) => string;

/** flowGo: where a checklist item leads. Screens not moved yet are opened by navigation. */
function useFlowGo(c: Company, view: string) {
  const nav = useNavigate();
  return (v: string) => {
    if (v === 'kit' || v === 'mkOpen') return nav('/studio');
    if (v === 'discover') { nav('/onboard'); discover(c.id); return; }
    if (v === 'newSeries' || v === 'openSeries') return nav('/series');
    if (v === 'weekly') return nav('/auto');
    if (v === view) {
      const m = document.getElementById('main');
      const t = m && (m.querySelector<HTMLElement>('input:not([type=hidden]):not([type=checkbox]),textarea,select') || m.querySelector<HTMLElement>('.btn.pri'));
      if (t) { t.scrollIntoView?.({ block: 'center', behavior: 'smooth' }); setTimeout(() => t.focus({ preventScroll: true }), 250); }
      return;
    }
    nav(v === 'dash' ? '/' : '/' + (v === 'export' ? 'qa' : v));
  };
}

/** The header button (the fab). */
export function GuideButton({ open, demo, L, onToggle }: { open: boolean; demo: boolean; L: L; onToggle(): void }) {
  return (
    <button className={'gd-fab' + (open ? ' on' : '') + (demo ? ' gd-demo' : '')} aria-expanded={open} aria-controls="gd-p" title={L('Guide', 'الدليل')} onClick={onToggle}>
      <Icon name="book" size={16} /><span className="gd-fl"><b>{L('Guide', 'الدليل')}</b></span>
    </button>
  );
}

/** The open panel. `demo`: the server is in demo mode and the company is a demo company (demoUI). */
export function GuidePanel({ c, view, L, demo, onClose }: { c: Company; view: string; L: L; demo: boolean; onClose(): void }) {
  const nav = useNavigate();
  const flowGo = useFlowGo(c, view);
  const [all, setAll] = useState(false);
  const fl = FLOW(c, L), s = fl.find((x) => x.views.includes(view)) || null, cur = flowCur(c, L), st = s || cur, done = fl.filter((x) => x.done).length;
  const go = (x: Step) => nav(stepView(x) === 'dash' ? '/' : '/' + stepView(x));
  const next = <Icon name="next" size={15} />;

  let body: ReactNode;
  if (!st) {
    body = <div className="gd-b"><b className="gd-t"><Icon name="check" size={16} /> {L('You have been through every step', 'أكملت كل الخطوات')}</b><p className="gd-w">{L('Keep going round: make posts, import results, review the week.', 'واصل الدورة: أنشئ منشورات، استورد النتائج، راجع الأسبوع.')}</p></div>;
  } else if (!s) {
    body = <div className="gd-b"><span className="gd-k">{L('Where you left off', 'حيث توقفت')}</span><b className="gd-t">{st.n}. {st.l}</b><p className="gd-w">{st.why}</p><button className="btn pri gd-go" onClick={() => go(st)}>{L('Continue', 'تابع')} {next}</button></div>;
  } else {
    const nx = fl.slice(s.n).find((x) => !x.done) || fl[s.n], todo = s.checks.filter((x) => !x.d && !x.opt), first = todo[0] || (s.opt ? s.checks.find((x) => !x.d) : null), pre = s.before[0];
    const main = pre ? <button className="btn pri gd-go" onClick={() => go(pre)}>{L('First: ', 'أولاً: ')}{pre.l} {next}</button>
      : !s.done && first ? <button className="btn pri gd-go" onClick={() => flowGo(first.go)}>{first.a} {next}</button>
        : s.done && nx ? <button className="btn pri gd-go" onClick={() => go(nx)}>{L('Next: ', 'التالي: ')}{nx.l} {next}</button> : null;
    body = (
      <div className="gd-b">
        <span className="gd-k">{L(`Step ${s.n}`, `الخطوة ${s.n}`)} · {FLOW_G(L)[s.g]}{s.opt ? ' · ' + L('optional', 'اختياري') : ''}{s.done && <> · <span className="gd-ok">{L('done', 'مكتمل')}</span></>}</span>
        <b className="gd-t">{s.l}</b>
        <p className="gd-w">{s.why}</p>
        {pre && <p className="gd-pre"><Icon name="alert" size={13} /> {L(`Comes after step ${pre.n}, ${pre.l}.`, `تأتي بعد الخطوة ${pre.n}، ${pre.l}.`)}</p>}
        {main}
        <ul className="gd-c" aria-label={L('Checklist', 'قائمة المهام')}>
          {s.checks.map((x) => (
            <li key={x.l} className={x.d ? 'd' : ''}>
              <button title={x.a} onClick={() => flowGo(x.go)}><i>{x.d ? <Icon name="check" size={11} /> : null}</i><span>{x.l}{x.opt && <> <em>{L('optional', 'اختياري')}</em></>}</span>{x.d ? null : <Icon name="next" size={13} />}</button>
            </li>
          ))}
        </ul>
        {nx && !(s.done && !pre) && <button className="linklike small gd-skip" onClick={() => go(nx)}>{L('Skip to ', 'انتقل إلى ')}{nx.l} {L('→', '←')}</button>}
      </div>
    );
  }
  const gs = demo ? guideSteps(c, (c.visits as Record<string, number>) || {}, L) : [];
  return (
    <section className={'gd-p' + (c.demo ? ' gd-demo' : '')} id="gd-p" role="region" aria-label={L('Guide', 'الدليل')}>
      <header className="gd-hd">
        <div>
          <span className="gd-k">{L(`Your guide · ${done} of ${fl.length} steps done`, `دليلك · ${done} من ${fl.length} خطوات مكتملة`)}</span>
          <span className="gd-bar" aria-hidden="true">{fl.map((x) => <i key={x.k} className={(x.done ? 'd' : '') + (x === st ? ' on' : '')}></i>)}</span>
        </div>
        <button className="gd-x" aria-label={L('Close the guide', 'أغلق الدليل')} onClick={onClose}><Icon name="x" size={16} /></button>
      </header>
      {body}
      <details className="gd-all" open={all}>
        <summary onClick={(e) => { e.preventDefault(); setAll(!all); }}>{L('All steps', 'كل الخطوات')}</summary>
        <ol>
          {fl.map((x) => (
            <li key={x.k} className={(x.done ? 'd' : '') + (x === st ? ' on' : '')}>
              <button onClick={() => go(x)}><i>{x.done ? <Icon name="check" size={11} /> : x.n}</i><span>{x.l}{x.opt && <> <em>{L('optional', 'اختياري')}</em></>}</span>{x === st && <small>{L('you are here', 'أنت هنا')}</small>}</button>
            </li>
          ))}
        </ol>
      </details>
      {demo && (
        <details className="gd-all">
          <summary>{L(`Demo checklist · ${gs.filter((x) => x[1]).length} of ${gs.length} done`, `قائمة العرض التجريبي · ${gs.filter((x) => x[1]).length} من ${gs.length} مكتملة`)}</summary>
          <ol>
            {gs.map((x, i) => (
              <li key={i} className={x[1] ? 'd' : ''}><button onClick={() => nav(x[2] === 'dash' ? '/' : '/' + (x[2] === 'export' ? 'qa' : x[2]))}><i>{x[1] ? <Icon name="check" size={11} /> : i + 1}</i><span>{x[0]}</span></button></li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
