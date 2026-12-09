/* The command menu (Ctrl/⌘ K or /), ported from public/index.html 5501–5536: pages, actions, companies, campaigns,
   audit findings and facts — and "Ask the Director" for anything typed. The "Go to" group follows the current menu
   (NAV / NAV_FOOT) instead of the old page's older list. Rendered on <body>, outside the app area, as before. */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { useApp } from '../state/store.ts';
import { recsView } from '../state/recs.ts';
import { demoCo } from '../state/demoCompany.ts';
import { Icon } from '../ui/Icon.tsx';
import { NAV, NAV_FOOT } from './nav.ts';

type L = (en: string, ar?: string) => string;
type Item = { g: string; t: string; m?: string; i: string; ask?: boolean; run(): void };

export const KIND = (k: string, L: L) => ({ strong: L('Strength', 'نقطة قوة'), weak: L('Weakness', 'نقطة ضعف'), opp: L('Opportunity', 'فرصة'), risk: L('Risk', 'خطر'), gap: L('Information gap', 'فجوة معلومات') } as Record<string, string>)[k];

/** The items for a query (ckItems): every typed word must match; titles that start with the first word come first. */
function useItems(q: string, L: L): Item[] {
  const nav = useNavigate();
  const s = useApp();
  const c = s.companies[s.active];
  if (!c) return [];
  const go = (v: string) => nav(v === 'dash' ? '/' : '/' + v);
  const out: Item[] = [];
  const G = (g: string, arr: Omit<Item, 'g'>[]) => arr.forEach((x) => out.push({ g, ...x }));
  const goTo = L('Go to', 'انتقل إلى'), acts = L('Actions', 'إجراءات'), cos = L('Companies', 'الشركات'), camps = L('Campaigns', 'الحملات');
  G(goTo, [...NAV, ...NAV_FOOT].flatMap((g) => (g.view ? [{ t: L(g.en, g.ar), m: '', i: g.icon, run: () => go(g.view!) }] : (g.sub || []).map(([v, en, ar]) => ({ t: L(en, ar), m: L(g.en, g.ar), i: g.icon, run: () => go(v) })))));
  G(L('Demo', 'تجريبي'), s.demo ? [{ t: L('Create FlowNest demo company (synthetic)', 'أنشئ شركة FlowNest التجريبية'), m: L('Demo mode only', 'وضع العرض فقط'), i: 'layers', run: () => { void demoCo().then((id) => { if (id) nav('/'); }); } }] : []);
  G(acts, [
    { t: L('New campaign', 'حملة جديدة'), i: 'plus', run: () => nav('/studio') },
    { t: L('Import performance data', 'استورد بيانات الأداء'), i: 'upload', run: () => go('integ') },
    { t: L('Add a source', 'أضف مصدراً'), i: 'onboard', run: () => go('onboard') },
    { t: L('New company', 'شركة جديدة'), i: 'building', run: () => void s.newCompany() },
    { t: s.lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية', i: 'lang', run: () => s.setLang(s.lang === 'ar' ? 'en' : 'ar') },
  ]);
  G(cos, s.order.filter((id) => id !== c.id).map((id) => ({ t: s.companies[id]?.name || L('Untitled', 'بدون اسم'), m: L('Switch company', 'بدّل الشركة'), i: 'building', run: () => s.setActive(id) })));
  G(camps, (c.campaigns as { id: string; name: string; assets?: unknown[] }[]).map((k) => ({ t: k.name, m: (k.assets || []).length ? L('Campaign', 'حملة') : L('Draft brief', 'مسودة'), i: 'studio', run: () => nav('/studio?camp=' + encodeURIComponent(k.id)) })));
  G(L('Audit findings', 'نتائج التقييم'), recsView(c.id, s.range, s.lang).items.map((x) => ({ t: x.title, m: KIND(x.kind, L), i: 'audit', run: () => go('audit') })));
  G(L('Knowledge', 'معلومات الشركة'), c.findings.filter((f) => f.status !== 'rejected' && f.type !== 'unknown' && f.text).map((f) => ({
    t: String(f.text), m: f.status === 'approved' ? L('Approved fact', 'حقيقة معتمدة') : L('Awaiting review', 'بانتظار المراجعة'), i: 'know',
    run: () => { go('know'); flash(f.id); },
  })));
  const w = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!w.length) return out.filter((x) => x.g === goTo || x.g === acts || x.g === cos || x.g === camps);
  const r = out.filter((x) => { const h = (x.t + ' ' + (x.m || '') + ' ' + x.g).toLowerCase(); return w.every((t) => h.includes(t)); })
    .sort((a, b) => (b.t.toLowerCase().startsWith(w[0]) ? 1 : 0) - (a.t.toLowerCase().startsWith(w[0]) ? 1 : 0)).slice(0, 40);
  r.push({ g: L('Marketing Director', 'مدير التسويق'), t: L('Ask the Director: ', 'اسأل مدير التسويق: ') + '“' + q.trim() + '”', i: 'director', ask: true, run: () => nav('/director?q=' + encodeURIComponent(q.trim())) });
  return r;
}

/** ckFlash: brings a fact's Knowledge row into view and highlights it; waits (up to ~2 s) for Knowledge to render. */
export function flash(id: string, tries = 40) {
  const el = document.getElementById('kr-' + id);
  if (!el) { if (tries > 0) setTimeout(() => flash(id, tries - 1), 50); return; }
  el.scrollIntoView?.({ block: 'center', behavior: matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  el.classList.add('flash');
}

function Menu({ L, onClose }: { L: L; onClose(back: boolean): void }) {
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const list = useItems(q, L);
  const sel = Math.min(i, Math.max(0, list.length - 1));
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { inp.current?.focus(); }, []);
  useEffect(() => { document.getElementById('ck-' + sel)?.scrollIntoView?.({ block: 'nearest' }); }, [sel]);
  const run = (n: number) => { const x = list[n]; if (!x) return; onClose(false); x.run(); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(true); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = list.length; if (n) setI((sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n); }
    else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
    else if (e.key === 'Tab') { e.preventDefault(); inp.current?.focus(); }
  };
  let g = '';
  const rows: React.ReactNode[] = [];
  list.forEach((x, n) => {
    if (x.g !== g) { g = x.g; rows.push(<li key={'g' + n} className="gh" role="presentation">{g}</li>); }
    rows.push(
      <li key={n} role="option" id={'ck-' + n} className={x.ask ? 'ask' : ''} aria-selected={n === sel} onMouseMove={() => { if (n !== sel) setI(n); }} onClick={() => run(n)}>
        <Icon name={x.i} size={16} /><span className="t" dir="auto">{x.t}</span>{x.m ? <span className="m">{x.m}</span> : null}
      </li>,
    );
  });
  return (
    <div id="cmdk" onKeyDown={onKey}>
      <div className="ck-ov" onClick={() => onClose(true)}></div>
      <div className="ck" role="dialog" aria-modal="true" aria-label={L('Command menu', 'قائمة الأوامر')}>
        <div className="ck-in">
          <Icon name="search" size={18} />
          <input ref={inp} id="ckq" role="combobox" aria-expanded="true" aria-controls="ckl" aria-autocomplete="list" aria-activedescendant={list.length ? 'ck-' + sel : ''} autoComplete="off" spellCheck={false} dir="auto"
            placeholder={L('Search pages, campaigns, facts — or type a question…', 'ابحث في الصفحات والحملات والحقائق — أو اكتب سؤالاً…')} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} />
          <kbd>Esc</kbd>
        </div>
        <ul id="ckl" role="listbox" aria-label={L('Results', 'النتائج')}>
          {rows.length ? rows : <li className="nores" role="presentation">{L('Nothing matches. Type a question to ask the Director.', 'لا نتائج. اكتب سؤالاً لتسأل مدير التسويق.')}</li>}
        </ul>
        <div className="ck-f"><span><kbd>↑</kbd><kbd>↓</kbd> {L('move', 'تنقّل')}</span><span><kbd>Enter</kbd> {L('open', 'افتح')}</span><span><kbd>Esc</kbd> {L('close', 'أغلق')}</span></div>
      </div>
    </div>
  );
}

const typing = (t: EventTarget | null) => t instanceof Element && !!t.closest('input,textarea,select,[contenteditable="true"]');

/** The header button and the menu, with its keys (Ctrl/⌘+K toggles; / opens outside fields and dialogs). */
export function CommandMenu({ L }: { L: L }) {
  const [open, setOpen] = useState(false);
  const ret = useRef<Element | null>(null);
  const openNow = () => { ret.current = document.activeElement; setOpen(true); };
  const close = (back: boolean) => {
    setOpen(false);
    const r = ret.current;
    if (back && r instanceof HTMLElement) setTimeout(() => r.focus(), 0);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => { if (!o) ret.current = document.activeElement; else { const r = ret.current; if (r instanceof HTMLElement) setTimeout(() => r.focus(), 0); } return !o; });
        return;
      }
      if (e.key === '/' && !typing(e.target) && !document.querySelector('[aria-modal="true"]') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        ret.current = document.activeElement;
        setOpen(true);
      }
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, []);
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
  return (
    <>
      <button className="cmdb" aria-haspopup="dialog" aria-label={L('Search or jump to anything', 'ابحث أو انتقل إلى أي شيء')} aria-keyshortcuts="Control+K Meta+K /" onClick={openNow}>
        <Icon name="search" size={17} /><span>{L('Search or ask…', 'ابحث أو اسأل…')}</span><kbd>{mac ? '⌘' : 'Ctrl'} K</kbd>
      </button>
      {open && createPortal(<Menu L={L} onClose={close} />, document.body)}
    </>
  );
}
