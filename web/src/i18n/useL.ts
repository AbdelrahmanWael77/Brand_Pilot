import { useApp } from '../state/store.ts';
import { pick } from './lang.ts';

/** L(en, ar) bound to the current language, with the same call shape as the old page's L(). */
export function useL(): (en: string, ar?: string) => string {
  const lang = useApp((s) => s.lang);
  return (en, ar) => pick(lang, en, ar);
}
