/* The evidence side drawer (old kDrawer 3529): opens on ?f=<id>, focus on its heading, Escape or the close button
   closes it and returns focus to whatever opened it; Tab stays inside (old trap 5555–5559). */
import { useEffect, useEffectEvent, useRef, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { catName, postThemes, THEME_MAX } from '../../lib/knowledge.ts';
import { Icon } from '../../ui/Icon.tsx';
import { FindingCard, SourceContext } from './FindingCard.tsx';
import { kAdd } from './knowActions.ts';
import { useKnow } from './useKnow.ts';

/** A control a person can reach: enabled, not hidden, and not inside a closed <details> (other than its summary). */
const visible = (x: HTMLElement) => {
  if (x.hasAttribute('disabled') || x.closest('[hidden]')) return false;
  const d = x.closest('details');
  if (!d || d.open) return true;
  return x.tagName === 'SUMMARY' && x.parentElement === d;
};

export function EvidenceDrawer() {
  const { L, c } = useKnow();
  const [params, setParams] = useSearchParams();
  const id = params.get('f');
  const f = id ? c.findings.find((x) => x.id === id) : undefined;
  const asideRef = useRef<HTMLElement>(null);
  const opener = useRef<Element | null>(null);

  /* closing replaces the history entry, so Back does not reopen the drawer */
  const close = () => setParams((p) => { const n = new URLSearchParams(p); n.delete('f'); return n; }, { replace: true });
  const closeNow = useEffectEvent(() => close());
  const fid = f?.id;

  /* runs when a different fact opens or the drawer closes */
  useEffect(() => {
    if (!fid) return;
    opener.current = document.activeElement;
    document.getElementById('kev-h')?.focus();
    /* Escape and Tab at page level (as the old page): they work even when focus has left the drawer */
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); closeNow(); return; }
      const box = asideRef.current;
      if (e.key !== 'Tab' || !box) return;
      const items = [...box.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')].filter(visible);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1], at = items.indexOf(document.activeElement as HTMLElement);
      if (at < 0) { e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
      e.preventDefault();
      items[(at + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      const o = opener.current;
      if (o instanceof HTMLElement && o.isConnected) o.focus();
    };
  }, [fid]);

  if (!f) return null;
  const h = f.status === 'approved' ? L('Confirmed knowledge', 'معلومة مؤكدة') : f.status === 'rejected' ? L('Dismissed statement', 'عبارة مستبعدة') : L('Check this statement', 'تحقق من هذه العبارة');
  const n = catName(f.cat);
  return <>
    <div className="kev-scrim" onClick={close}></div>
    <aside className="kev" role="dialog" aria-modal="true" aria-labelledby="kev-h" ref={asideRef}>
      <header className="kev-hd">
        <div><span className="kev-c">{L(n[0], n[1])}</span><h2 id="kev-h" tabIndex={-1}>{h}</h2></div>
        <button className="btn ghost kev-x" onClick={close} aria-label={L('Close', 'أغلق')}><Icon name="x" size={20} /></button>
      </header>
      <div className="kev-b">
        <FindingCard key={f.id} f={f} />
        <SourceContext f={f} />
      </div>
    </aside>
  </>;
}

/** "Add a fact" under a topic (saved as confirmed, entered manually). */
export function AddFactForm({ cat }: { cat: string }) {
  const { L, run } = useKnow();
  const n = catName(cat);
  const add = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, t = String(new FormData(form).get('t') || '');
    run((x) => kAdd(x, cat, t));
    form.reset();
  };
  return (
    <details className="ks-add">
      <summary>{L('Add a fact', 'أضف حقيقة')}</summary>
      <form className="row" onSubmit={add}>
        <input name="t" required dir="auto" aria-label={L('New fact', 'حقيقة جديدة') + ': ' + L(n[0], n[1])} placeholder={L('In your own words — saved as confirmed, with you as the source', 'بكلماتك — تُحفظ مؤكدة ومصدرها أنت')} />
        <button className="btn sm pri">{L('Add', 'أضف')}</button>
      </form>
    </details>
  );
}

/** Content themes: what they are, the themes posts can use, and a form to add one (themeHint / themeForm). */
export function ThemeBlock() {
  const { L, c, entry, run } = useKnow();
  const T = postThemes(c, entry), own = T.length - 1;
  const add = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, t = String(new FormData(form).get('t') || '');
    let ok = false;
    run((x) => { const m = kAdd(x, 'themes', t); ok = !m; return m; });
    if (ok) form.reset();
  };
  return (
    <div className="ks-th">
      <p className="muted" style={{ marginBottom: 10 }}>{L('Themes are the topics your posts are about — for example “customer stories” or “how-to tips”. They are not the same as messaging pillars, which are what you want people to believe. Only approved themes can be used to tag posts; “campaign” is always available for campaign posts.', 'الموضوعات هي ما تدور حوله منشوراتك — مثل «قصص العملاء» أو «نصائح عملية». وهي غير محاور الرسائل التي تعبّر عمّا تريد أن يقتنع به الناس. الموضوعات المعتمدة فقط تُستخدم لوسم المنشورات، و«campaign» متاح دائماً لمنشورات الحملات.')}</p>
      <p className="small" style={{ marginBottom: 10 }}>
        <b>{L('Themes posts can use', 'الموضوعات المتاحة للمنشورات')}:</b> {T.map((x) => <span key={x}><span className={'badge ' + (x === 'campaign' ? 'b-unk' : 'b-ok')} dir="auto">{x}</span> </span>)}
        {!own && <span className="muted"> {L('— no theme of your own yet.', '— لا موضوعات خاصة بك بعد.')}</span>}
      </p>
      <form className="row" style={{ marginTop: 12 }} onSubmit={add}>
        <input name="t" required maxLength={THEME_MAX} dir="auto" aria-label={L('New content theme', 'موضوع محتوى جديد')} placeholder={L('Add a theme, e.g. customer stories', 'أضف موضوعاً، مثل: قصص العملاء')} style={{ flex: 1, minWidth: 180 }} />
        <button className="btn sm pri">{L('Add theme', 'أضف موضوعاً')}</button>
      </form>
    </div>
  );
}
