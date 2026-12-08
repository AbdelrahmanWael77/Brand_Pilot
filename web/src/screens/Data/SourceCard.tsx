/* One source card on the Data screen (the CONN map inside V.integ, public/index.html 4851–4856): status, last
   update, "Add a file" and the ⋯ menu. Live connection parts (Google block, Meta line, connect/sync buttons) are
   passed in by the screen (`live`). */
import type { ChangeEvent, CSSProperties, ReactNode } from 'react';
import { impOn, type ImportRecord } from '../../lib/dataParse.ts';
import type { Company } from '../../state/company.ts';
import { Icon } from '../../ui/Icon.tsx';
import { dt } from '../Know/useKnow.ts';
import { cardKind, SRCC, SRCI, type Conn } from './conn.ts';
import { hasUntagged } from './dataActions.ts';

type L = (en: string, ar?: string) => string;
export type Live = {
  /** data-meta / data-google value (a test hook in the old page) */
  attr?: { name: 'data-meta' | 'data-google'; value: string };
  connected: boolean;
  reauth: boolean;
  /** Google block or Meta pages line */
  body?: ReactNode;
  /** connection buttons for the ⋯ menu; when absent, "Connect…" shows for a card with scopes */
  menu?: ReactNode;
};

export function SourceCard({ x, c, L, lang, live, onFile, onConnect, onTemplate, onClear, onTag }: {
  x: Conn; c: Company; L: L; lang: 'en' | 'ar'; live?: Live;
  onFile(f: File): void; onConnect(): void; onTemplate(): void; onClear(): void; onTag(): void;
}) {
  const pc = x.k === 'facebook' || x.k === 'instagram' || x.k === 'linkedin';
  const kind = cardKind(x.k);
  const im = (c.imports as ImportRecord[]).filter((i) => i.kind === kind && (!pc || impOn(i, x.k)));
  const rows = pc ? c.data.meta.filter((r) => r.platform === x.k).length : c.data[kind].length;
  const li = im[0];
  const on = !!live?.connected;
  const pick = (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); };
  const attr = live?.attr ? { [live.attr.name]: live.attr.value } : {};
  const close = (e: React.MouseEvent<HTMLElement>) => { const d = e.currentTarget.closest('details'); if (d) d.open = false; };
  return (
    <section className={'card src-c' + (rows || on ? ' on' : '')} style={{ '--c': SRCC[x.k] } as CSSProperties} {...attr}>
      <div className="row">
        <span className="src-ic"><Icon name={SRCI[x.k]} size={17} /></span>
        <h2>{x.n}</h2>
        <span className="sp"></span>
        {x.k !== 'leads' && on && (live!.reauth
          ? <span className="badge b-bad">{L('Reconnect needed', 'يلزم إعادة الاتصال')}</span>
          : <span className="badge b-ok">{L('Connected', 'متصل')}</span>)}
        {rows ? <span className="src7-s ok">{L('Added', 'مضاف')}</span> : on ? null : <span className="src7-s">{L('Not added yet', 'لم يُضف بعد')}</span>}
      </div>
      {on && live?.body}
      {rows > 0 && li && <p className="src7-d">{L('Last update', 'آخر تحديث')}: {dt(li.at, lang)}</p>}
      <div className="row src7-a">
        <label className={'btn sm' + (rows || on ? '' : ' pri')} style={{ cursor: 'pointer' }}>
          {L('Add a file', 'أضف ملفاً')}
          <input type="file" accept=".csv,.json,.txt,.xls,.xlsx" style={{ position: 'absolute', opacity: 0, width: 1 }} onChange={pick} />
        </label>
        <details className="kmenu src7-m">
          <summary className="btn sm ghost" aria-label={L('More actions', 'إجراءات أخرى')}>⋯</summary>
          <div className="kmenu-p" onClick={close}>
            {live?.menu ?? (x.sc.length ? <button className="btn sm" onClick={onConnect}>{L('Connect…', 'اتصل…')}</button> : null)}
            <button className="btn sm" onClick={onTemplate}>{L('Template', 'قالب')}</button>
            {rows > 0 && <button className="btn sm rm-q" onClick={onClear}><Icon name="x" size={14} />{L('Remove data', 'أزل البيانات')}</button>}
            {pc && rows > 0 && hasUntagged(c, x.k) && <button className="btn sm" onClick={onTag}>{L('Tag posts', 'وسم المنشورات')}</button>}
          </div>
        </details>
      </div>
    </section>
  );
}
