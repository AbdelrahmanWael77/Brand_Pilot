import { useL } from '../i18n/useL.ts';
import type { View } from './nav.ts';

/** Placeholder for a screen that still lives only in the old page. */
export function NotMovedYet({ view }: { view: View }) {
  const L = useL();
  return (
    <section className="card stack" data-testid="not-moved" data-view={view}>
      <p>{L('This screen moves to the new app in a later step.', 'تنتقل هذه الشاشة إلى التطبيق الجديد في خطوة لاحقة.')}</p>
      <p>
        <a className="btn" href="/">{L('Open the current app', 'افتح التطبيق الحالي')}</a>
      </p>
    </section>
  );
}
