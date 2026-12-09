export type Lang = 'en' | 'ar';
export type Range = '7' | '28' | '90' | 'all';
/** gdOpen: the Guide panel is open (the old S.ui.gdOpen). */
export type Prefs = { lang: Lang; active: string; range: Range; gdOpen: boolean };
const asRange = (v: unknown): Range => (v === '7' || v === '28' || v === '90' || v === 'all' ? v : '28');

/** The React app's own preferences; separate from the old page's so the two never overwrite each other. */
export const PREFS_KEY = 'brandpilot.app.v1';
/** The old page's language key, read once as a fallback so a user keeps their language. */
const OLD_LANG_KEY = 'brandpilot.lang';

/** The Arabic text only when the language is Arabic and an Arabic text exists. */
export function pick(lang: Lang, en: string, ar?: string): string {
  return lang === 'ar' && ar ? ar : en;
}

export function applyDocumentLang(lang: Lang): void {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

const asLang = (v: unknown): Lang | null => (v === 'ar' || v === 'en' ? v : null);

export function loadPrefs(): Prefs {
  let saved: Partial<Prefs> = {};
  try {
    saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {};
  } catch {
    saved = {};
  }
  let old: string | null = null;
  try {
    old = localStorage.getItem(OLD_LANG_KEY);
  } catch {
    old = null;
  }
  return {
    lang: asLang(saved.lang) ?? asLang(old) ?? 'en',
    active: typeof saved.active === 'string' ? saved.active : '',
    range: asRange(saved.range),
    gdOpen: saved.gdOpen === true,
  };
}

export function savePrefs(p: Prefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ lang: p.lang, active: p.active, range: p.range, gdOpen: p.gdOpen }));
  } catch {
    /* private mode or full storage: preferences are a convenience, not data */
  }
}
