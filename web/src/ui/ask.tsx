import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { useL } from '../i18n/useL.ts';
import { Icon } from './Icon.tsx';

/* A confirmation dialog that answers true / false (the old askBox, 3047): Escape or Cancel = false. */
type Ask = { title: string; body?: string; ok?: string; cancel?: string; danger?: boolean; resolve(v: boolean): void };
const useAsk = create<{ cur: Ask | null }>()(() => ({ cur: null }));

export function askBox(title: string, o: Omit<Ask, 'title' | 'resolve'> = {}): Promise<boolean> {
  return new Promise((resolve) => useAsk.setState({ cur: { title, ...o, resolve } }));
}

export function AskBox() {
  const L = useL();
  const cur = useAsk((s) => s.cur);
  const okRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const prev = useRef<Element | null>(null);
  useEffect(() => {
    if (!cur) return;
    prev.current = document.activeElement;
    /* a destructive question starts on Cancel */
    (cur.danger ? cancelRef : okRef).current?.focus();
    return () => { if (prev.current instanceof HTMLElement && prev.current.isConnected) prev.current.focus(); };
  }, [cur]);
  if (!cur) return null;
  const done = (v: boolean) => { useAsk.setState({ cur: null }); cur.resolve(v); };
  return (
    <div className="ab-ov" onKeyDown={(e) => { if (e.key === 'Escape') done(false); }}>
      <div className="ab" role={cur.danger ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby="ab-t" aria-describedby={cur.body ? 'ab-b' : undefined}>
        <div className={'ab-i' + (cur.danger ? ' dng' : '')} aria-hidden="true"><Icon name={cur.danger ? 'alert' : 'info'} size={22} /></div>
        <div className="ab-c">
          <h2 id="ab-t" dir="auto">{cur.title}</h2>
          {cur.body && <p id="ab-b" dir="auto">{cur.body}</p>}
        </div>
        <div className="ab-a">
          <button type="button" ref={cancelRef} className="btn" onClick={() => done(false)}>{cur.cancel || L('Cancel', 'إلغاء')}</button>
          <button type="button" ref={okRef} className={'btn ' + (cur.danger ? 'dng' : 'pri')} onClick={() => done(true)}>{cur.ok || L('OK', 'حسناً')}</button>
        </div>
      </div>
    </div>
  );
}
