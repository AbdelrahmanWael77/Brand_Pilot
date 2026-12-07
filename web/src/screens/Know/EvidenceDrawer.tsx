/* The evidence side drawer (old kDrawer 3529): opens on ?f=<id>, focus on its heading, Escape or the close button
   closes it and returns focus to whatever opened it; Tab stays inside (old trap 5555–5559). */
import { useEffect, useRef, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { catName, postThemes, THEME_MAX } from '../../lib/knowledge.ts';
import { Icon } from '../../ui/Icon.tsx';
import { FindingCard, SourceContext } from './FindingCard.tsx';
import { kAdd } from './knowActions.ts';
import { useKnow } from './useKnow.ts';

export function EvidenceDrawer() {
  const { L, c } = useKnow();
  const [params, setParams] = useSearchParams();
  const id = params.get('f');
  const f = id ? c.findings.find((x) => x.id === id) : undefined;
  const asideRef = useRef<HTMLElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    if (!f) return;
    opener.current = document.activeElement;
    document.getElementById('kev-h')?.focus();
    return () => { const o = opener.current; if (o instanceof HTMLElement && o.isConnected) o.focus(); };
  }, [f?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!f) return null;
  const close = () => setParams((p) => { const n = new URLSearchParams(p); n.delete('f'); return n; });
  const h = f.status === 'approved' ? L('Confirmed knowledge', 'معلومة مؤكدة') : f.status === 'rejected' ? L('Dismissed statement', 'عبارة مستبعدة') : L('Check this statement', 'تحقق من هذه العبارة');
  const n = catName(f.cat);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab' || !asideRef.current) return;
    const items = [...asideRef.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.hasAttribute('disabled'));
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  return <>
    <div className="kev-scrim" onClick={close}></div>
    <aside className="kev" role="dialog" aria-modal="true" aria-labelledby="kev-h" ref={asideRef} onKeyDown={onKey}>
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
