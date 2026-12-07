import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { useApp } from '../state/store.ts';
import { useL } from '../i18n/useL.ts';
import { Icon } from '../ui/Icon.tsx';
import { NAV_GROUPS, NAV_STEPS, isView, stepView, type View } from './nav.ts';

/** Sidebar + top bar + the current screen. Markup and classes follow the old page (sideHTML / wtopHTML). */
export function Shell() {
  const L = useL();
  const s = useApp();
  const nav = useNavigate();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const seg = loc.pathname.split('/')[1];
  const v: View = isView(seg) ? seg : 'dash';
  const go = (to: View) => { setOpen(false); nav(to === 'dash' ? '/' : '/' + to); };
  const cur = (on: boolean) => (on ? ({ 'aria-current': 'page' } as const) : {});
  const step = NAV_STEPS.find((x) => x.views.includes(v));
  const title = v === 'dash' ? L('Home', 'الرئيسية') : v === 'trust' ? L('Settings', 'الإعدادات') : step ? L(step.en, step.ar) : '';
  const save = { idle: '', saving: L('Saving…', 'جارٍ الحفظ…'), saved: L('Saved', 'تم الحفظ'), error: L("Couldn't save", 'تعذّر الحفظ') }[s.saveStatus];

  return (
    <div className={'app g' + (open ? ' nav-on' : '')}>
      <aside className={'gside' + (open ? ' open' : '')} id="gside" aria-label={L('BrandPilot menu', 'قائمة BrandPilot')}>
        <div className="gs-top">
          <div className="logo"><i><Icon name="logo" size={20} /></i><span>BrandPilot</span></div>
          <button className="btn sm ghost gs-x" aria-label={L('Close menu', 'أغلق القائمة')} onClick={() => setOpen(false)}><Icon name="x" size={20} /></button>
        </div>
        <div className="gs-co">
          <label className="gs-l" htmlFor="coSel">{L('Company', 'الشركة')}</label>
          <div className="cosel">
            <select id="coSel" value={s.active} onChange={(e) => s.setActive(e.target.value)}>
              {s.order.map((id) => (
                <option key={id} value={id}>{s.companies[id]?.name || L('Untitled', 'بدون اسم')}</option>
              ))}
            </select>
            <button className="btn sm ghost" aria-label={L('New company', 'شركة جديدة')} title={L('New company', 'شركة جديدة')} onClick={() => void s.newCompany()}>
              <Icon name="plus" size={16} />
            </button>
          </div>
        </div>
        <nav className="gs-nav" aria-label={L('Your path', 'مسارك')}>
          <ul>
            <li>
              <button className={'gs-i' + (v === 'dash' ? ' on' : '')} {...cur(v === 'dash')} onClick={() => go('dash')}>
                <Icon name="dash" size={19} /><span>{L('Home', 'الرئيسية')}</span>
              </button>
            </li>
          </ul>
          {NAV_GROUPS.map((g, gi) => (
            <div key={gi}>
              <div className="gs-h" aria-hidden="true">{L(g[0], g[1])}</div>
              <ul>
                {NAV_STEPS.filter((x) => x.group === gi).map((x) => {
                  const on = x.views.includes(v);
                  const n = NAV_STEPS.indexOf(x) + 1;
                  return (
                    <li key={x.key}>
                      <button className={'gs-i gs-st' + (on ? ' on' : '')} {...cur(on)} aria-label={L(`Step ${n}: ${x.en}`, `الخطوة ${n}: ${x.ar}`)} onClick={() => go(stepView(x))}>
                        <Icon name={x.icon} size={19} /><span>{L(x.en, x.ar)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="gs-foot">
          <ul>
            <li>
              <button className={'gs-i' + (v === 'trust' ? ' on' : '')} {...cur(v === 'trust')} onClick={() => go('trust')}>
                <Icon name="trust" size={19} /><span>{L('Settings', 'الإعدادات')}</span>
              </button>
            </li>
            <li>
              <button className="gs-i gs-lang" onClick={() => s.setLang(s.lang === 'ar' ? 'en' : 'ar')}>
                <Icon name="lang" size={19} /><span lang={s.lang === 'ar' ? 'en' : 'ar'}>{s.lang === 'ar' ? 'English' : 'العربية'}</span>
              </button>
            </li>
          </ul>
          <p className="small muted" role="status">{save}</p>
          {s.user && (
            <details className="acct gs-acct">
              <summary aria-label={`${L('Account', 'الحساب')}: ${s.user.email}`}>
                <span className="av" aria-hidden="true">{s.user.email.charAt(0)}</span>
                <span className="em" dir="ltr">{s.user.email}</span>
              </summary>
              <div className="acct-m">
                <button className="btn sm" onClick={() => void s.signOut()}><Icon name="out" size={15} />{L('Sign out', 'تسجيل الخروج')}</button>
              </div>
            </details>
          )}
        </div>
      </aside>
      <div className="scrim" aria-hidden="true" onClick={() => setOpen(false)}></div>
      <div className="work">
        <header className="wtop">
          <button className="btn ghost wmenu" aria-label={L('Menu', 'القائمة')} aria-expanded={open} aria-controls="gside" onClick={() => setOpen(!open)}>
            <Icon name="menu" size={22} />
          </button>
          <b className="wgoal">{title}</b>
          <span className="sp"></span>
        </header>
        <main id="main" tabIndex={-1}>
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
          <Outlet />
        </main>
      </div>
    </div>
  );
}
