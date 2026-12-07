import { useApp } from '../../state/store.ts';
import { useL } from '../../i18n/useL.ts';
import { toast } from '../../ui/toast.ts';
import type { Company } from '../../state/company.ts';
import type { Msg } from './knowActions.ts';

/** The active company, L(), and run(action): applies an action to a copy of the company (saved by the store)
 *  and shows its message as a toast. */
export function useKnow() {
  const L = useL();
  const lang = useApp((s) => s.lang);
  const c = useApp((s) => s.companies[s.active]);
  const entry = useApp((s) => s.facts[s.active]);
  const update = useApp((s) => s.updateCompany);
  const run = (fn: (c: Company) => Msg) => {
    let msg: Msg = null;
    update(c.id, (x) => { msg = fn(x); });
    const m = msg as Msg;
    if (m) toast(L(m.text[0], m.text[1]), m.kind);
  };
  return { L, lang, c, entry, run };
}

/** The old dt(): a date and time in the reader's language, Latin digits. */
export const dt = (t: number | string, lang: 'en' | 'ar') =>
  new Date(t).toLocaleString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
