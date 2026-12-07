import type { ReactNode } from 'react';
import { useLocation } from 'react-router';
import { useL } from '../i18n/useL.ts';
import { isView, navOf } from '../shell/nav.ts';

/** The page header of every screen (the old ph()): section eyebrow, title, one-line lede, actions on the side. */
export function PageHeader({ title, lede, children }: { title: string; lede: ReactNode; children?: ReactNode }) {
  const L = useL();
  const seg = useLocation().pathname.split('/')[1];
  const sec = navOf(isView(seg) ? seg : 'dash');
  return (
    <div className="ph">
      <div>
        <div className="eyebrow"><i></i>{sec ? L(sec.en, sec.ar) : ''}</div>
        <h1>{title}</h1>
        <p>{lede}</p>
      </div>
      <div className="row">{children}</div>
    </div>
  );
}
