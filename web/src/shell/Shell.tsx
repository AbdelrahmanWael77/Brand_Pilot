import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useBidi } from '../ui/bidi.ts';
import { FLOW, curCamp } from '../lib/flow.ts';
import { inSetup } from '../lib/home.ts';
import { GuideButton, GuidePanel } from './Guide.tsx';
import { CommandMenu } from './CommandMenu.tsx';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { useApp } from '../state/store.ts';
import { useL } from '../i18n/useL.ts';
import { Icon } from '../ui/Icon.tsx';
import { NAV, NAV_FOOT, isView, navOf, navViews, type NavItem, type View } from './nav.ts';

/** Sidebar + top bar + the current screen. Markup and classes follow the old page (sideHTML / wtopHTML, newDesign P7). */
export function Shell() {
  const L = useL();
  const s = useApp();
  const nav = useNavigate();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  /* Arabic: Latin and number runs keep their order inside right-to-left text, on every screen (the old bidiPass) */
  const appRef = useRef<HTMLDivElement>(null);
  useBidi(appRef, s.lang);
  const seg = loc.pathname.split('/')[1];
  const v: View = isView(seg) ? seg : 'dash';
  const go = (to: View) => { setOpen(false); nav(to === 'dash' ? '/' : '/' + to); };
  /* moving to a screen marks it visited for the company (the old A.go: c.visits[v] = 1, read by the Guide); the
     screen you land on is not marked, as the old page restored it without go() */
  const landed = useRef(true);
  const visit = useEffectEvent((view: View) => {
    const st = useApp.getState(), co = st.companies[st.active];
    if (co && !(co.visits as Record<string, number> | undefined)?.[view]) st.updateCompany(co.id, (x) => { x.visits = { ...((x.visits as Record<string, number>) || {}), [view]: 1 }; });
  });
  useEffect(() => {
    if (landed.current) { landed.current = false; return; }
    visit(v);
  }, [v]);
  const cur = (on: boolean) => (on ? ({ 'aria-current': 'page' } as const) : {});
  const section = navOf(v);
  const save = { idle: '', saving: L('Saving…', 'جارٍ الحفظ…'), saved: L('Saved', 'تم الحفظ'), error: L("Couldn't save", 'تعذّر الحفظ') }[s.saveStatus];
  const company = s.companies[s.active];
  const coName = company?.name || L('Untitled', 'بدون اسم');

  /* the Guide: hidden on Settings, on Home while setting up, and while a campaign's posts are being edited */
  const editing = !!company && v === 'studio' && !company.mk && !!(curCamp(company)?.assets || []).length;
  const guideOn = !!company && v !== 'trust' && !(v === 'dash' && inSetup(company)) && !editing;
  const gdOpen = useApp((st) => st.gdOpen);
  const focusAfter = useRef<'panel' | 'fab' | null>(null);
  const toggleGuide = () => { focusAfter.current = gdOpen ? 'fab' : 'panel'; s.setGdOpen(!gdOpen); };
  useEffect(() => {
    const f = focusAfter.current;
    if (!f) return;
    focusAfter.current = null;
    document.querySelector<HTMLElement>(f === 'panel' ? '.gd-go,.gd-p button' : '.gd-fab')?.focus({ preventScroll: true });
  });
  /* a newly finished step is remembered (the old guideDock wrote c.guideSeen while drawing) */
  const sig = guideOn && company ? FLOW(company, L).map((x) => (x.done ? 1 : 0)).join('') : '';
  const seeGuide = useEffectEvent((g: string) => {
    const co = useApp.getState().companies[useApp.getState().active];
    if (co && g && co.guideSeen !== g) useApp.getState().updateCompany(co.id, (x) => { x.guideSeen = g; });
  });
  useEffect(() => { seeGuide(sig); }, [sig]);
  const initial = ((company?.name || s.user?.email || '?').trim().charAt(0) || '?').toUpperCase();

  const item = (g: NavItem) => {
    const on = navViews(g).includes(v);
    if (g.view) {
      const view = g.view;
      return (
        <li key={g.key}>
          <button className={'gs-i' + (on ? ' on' : '')} {...cur(on)} onClick={() => go(view)}>
            <Icon name={g.icon} size={20} /><span>{L(g.en, g.ar)}</span>
          </button>
        </li>
      );
    }
    const isOpen = on || expanded === g.key;
    const id = 'gs-sub-' + g.key;
    return (
      <li key={g.key} className={'gs-g' + (on ? ' act' : '')}>
        <button className="gs-i gs-gh" aria-expanded={isOpen} aria-controls={id} onClick={() => setExpanded(expanded === g.key ? null : g.key)}>
          <Icon name={g.icon} size={20} /><span>{L(g.en, g.ar)}</span>
          <i className="gs-chev" aria-hidden="true"><Icon name="chev" size={16} /></i>
        </button>
        <ul className="gs-sub" id={id} hidden={!isOpen}>
          {(g.sub || []).map(([sv, en, ar]) => {
            const so = sv === v || (sv === 'studio' && (v === 'qa' || v === 'export'));
            return (
              <li key={sv}>
                <button className={'gs-s' + (so ? ' on' : '')} {...cur(so)} onClick={() => go(sv)}>{L(en, ar)}</button>
              </li>
            );
          })}
        </ul>
      </li>
    );
  };

  return (
    <div className={'app g' + (open ? ' nav-on' : '')} ref={appRef}>
      <aside className={'gside g7' + (open ? ' open' : '')} id="gside" aria-label={L('BrandPilot menu', 'قائمة BrandPilot')}>
        <div className="gs-top">
          <div className="logo"><i><Icon name="logo" size={20} /></i><span>BrandPilot</span></div>
          <button className="btn sm ghost gs-x" aria-label={L('Close menu', 'أغلق القائمة')} onClick={() => setOpen(false)}><Icon name="x" size={20} /></button>
        </div>
        <nav className="gs-nav" aria-label={L('Main menu', 'القائمة الرئيسية')}>
          <ul>{NAV.map(item)}</ul>
        </nav>
        <div className="gs-foot">
          <ul>{NAV_FOOT.map(item)}</ul>
          <p className="small muted" role="status">{save}</p>
          {s.user && (
            <details className="acct gs-acct gs-card">
              <summary aria-label={L('Account and company', 'الحساب والشركة')}>
                <span className="av" aria-hidden="true">{initial}</span>
                <span className="em" dir="auto">{coName}</span>
                <Icon name="chev" size={15} />
              </summary>
              <div className="acct-m gs-menu" role="menu">
                {s.order.length > 1 && (
                  <>
                    <p className="gs-mh">{L('Switch company', 'بدّل الشركة')}</p>
                    {s.order.map((id) => (
                      <button key={id} role="menuitem" className={'gs-mi' + (id === s.active ? ' on' : '')} dir="auto" onClick={() => s.setActive(id)}>
                        {s.companies[id]?.name || L('Untitled', 'بدون اسم')}
                        {id === s.active && <Icon name="check" size={14} />}
                      </button>
                    ))}
                    <hr />
                  </>
                )}
                <button role="menuitem" className="gs-mi" onClick={() => void s.newCompany()}><Icon name="plus" size={15} />{L('New company', 'شركة جديدة')}</button>
                <button role="menuitem" className="gs-mi" onClick={() => go('trust')}><Icon name="trust" size={15} />{L('Settings', 'الإعدادات')}</button>
                <button role="menuitem" className="gs-mi" onClick={() => void s.signOut()}><Icon name="out" size={15} />{L('Sign out', 'تسجيل الخروج')}</button>
              </div>
            </details>
          )}
        </div>
      </aside>
      <div className="scrim" aria-hidden="true" onClick={() => setOpen(false)}></div>
      <div className="work">
        {company && ((!!company.demo && s.demo) || (company.imports as { origin?: string }[]).some((i) => i.origin === 'fixture')) && (
          <p className="demo-bar" role="note">{L('Demo data: these numbers are made up for trying BrandPilot, not real results.', 'بيانات تجريبية: هذه الأرقام للتجربة وليست نتائج حقيقية.')}</p>
        )}
        <header className="wtop">
          <button className="btn ghost wmenu" aria-label={L('Menu', 'القائمة')} aria-expanded={open} aria-controls="gside" onClick={() => setOpen(!open)}>
            <Icon name="menu" size={22} />
          </button>
          <b className="wgoal wgm">{section ? L(section.en, section.ar) : ''}</b>
          <span className="sp"></span>
          {guideOn && <GuideButton open={gdOpen} demo={!!company?.demo} L={L} onToggle={toggleGuide} />}
          {company && <CommandMenu L={L} />}
          <button className="wlang" lang={s.lang === 'ar' ? 'en' : 'ar'} onClick={() => s.setLang(s.lang === 'ar' ? 'en' : 'ar')}>
            <Icon name="globe" size={17} /><span>{s.lang === 'ar' ? 'English' : 'العربية'}</span>
          </button>
        </header>
        <main id="main" tabIndex={-1} data-view={v}>
          {s.signOutBlocked && (
            <div className="err row" role="alert">
              <span>{L('Your latest changes are not saved yet. Sign out anyway?', 'آخر تغييراتك لم تُحفظ بعد. هل تريد تسجيل الخروج على أي حال؟')}</span>
              <span className="sp"></span>
              <button className="btn sm" onClick={s.keepSignedIn}>{L('Stay signed in', 'ابقَ مسجلاً')}</button>
              <button className="btn sm dng" onClick={() => void s.signOut(true)}>{L('Sign out anyway', 'سجّل الخروج على أي حال')}</button>
            </div>
          )}
          {s.notice && (
            <div className="err row">
              <span>{s.notice}</span>
              <span className="sp"></span>
              <button className="btn sm" onClick={s.clearNotice}>{L('Dismiss', 'إغلاق')}</button>
            </div>
          )}
          {guideOn && gdOpen && company && <GuidePanel c={company} view={v} L={L} demo={s.demo && !!company.demo} onClose={toggleGuide} />}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
