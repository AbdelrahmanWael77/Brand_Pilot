/* Number, date and small data helpers, ported from public/index.html 2311–2323. Where the old page read the
   language and the company's digits setting (arD), these take `arab` (= language is Arabic AND the company chose
   Arabic-Indic digits). */

export const arabDigits = (lang: string, c: object | null | undefined) => lang === 'ar' && !!c && (c as { digits?: unknown }).digits === 'arab';

export function fmt(n: number | null | undefined, arab = false): string {
  if (n == null || isNaN(n)) return '—';
  if (arab) return new Intl.NumberFormat('ar-EG', Math.abs(n) >= 1e4 ? { notation: 'compact', maximumFractionDigits: 1 } : { maximumFractionDigits: 0 }).format(Math.abs(n) >= 1e4 ? n : Math.round(n));
  return Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : Math.abs(n) >= 1e4 ? (n / 1e3).toFixed(1) + 'k' : Math.round(n).toLocaleString('en');
}

export const pc = (a: number, b: number, d = 1, arab = false): string =>
  b ? (arab ? new Intl.NumberFormat('ar-EG', { style: 'percent', minimumFractionDigits: d, maximumFractionDigits: d }).format(a / b) : ((a / b) * 100).toFixed(d) + '%') : '—';

export const sgn = (d: number) => (d >= 0 ? '+' : '') + (d * 100).toFixed(0) + '%';
export const today = () => new Date().toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const dayDiff = (a: string, b: string) => Math.round((+new Date(b + 'T00:00:00Z') - +new Date(a + 'T00:00:00Z')) / 864e5);
export const sum = (a: Record<string, unknown>[], k: string) => a.reduce((s, r) => s + (+(r[k] as number) || 0), 0);
export function groupBy<T extends Record<string, unknown>>(a: T[], k: string): Record<string, T[]> {
  const m: Record<string, T[]> = {};
  a.forEach((r) => { (m[r[k] as string] = m[r[k] as string] || []).push(r); });
  return m;
}
export const slugify = (s: string) => String(s).toLowerCase().replace(/\s+/g, ' ').trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'campaign';
/** The old page's seeded generator (a 32-bit LCG), used by the demo fixtures. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
/** A short random id with a prefix, as the old page's uid. */
export const uid = (p: string) => p + Math.random().toString(36).slice(2, 9);
