/* Tag posts rules, ported from public/index.html 5357–5412 (TH_STOP, thStem, thRe, tagged, tagLangOf, suggestTheme,
   suggestThemes, tagFix, the tagView list, tagSet / tagOk / tagUndo / tagLang / tagAll). A post's `theme` is set only
   by the user; suggestions live in theme_suggested / theme_why / theme_src / theme_conf and never reach the audit.
   `theme_ok` marks a post the user has decided on, including "no theme". Golden-tested (golden/tagging.json). */
import type { Company } from '../state/company.ts';
import { PLK, type DataRow } from './dataParse.ts';
import { isAr } from './text.ts';
import { postThemes } from './knowledge.ts';

type L = (en: string, ar?: string) => string;
export type TagFilter = 'sug' | 'nosug' | 'done' | 'all';

export const TH_STOP = new Set('the and for with our your from about how what why you are this that into has have was were will can not all one new its out'.split(' '));
export const thStem = (w: string) => (w.length > 4 ? w.replace(/(ies|es|s)$/, '') : w);
const thRe = (k: string) => new RegExp('(^|[^\\p{L}\\p{N}])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'u');
export const tagged = (r: DataRow) => !!(r.theme || r.theme_ok);
export const tagLangOf = (r: DataRow) => (r.language as string) || (r.text ? (isAr(r.text as string) ? 'ar' : 'en') : '');
export const TAG_PAGE = 100, TAG_AI_BATCH = 40;

/** A rule suggestion for one post: [theme, why] or null. */
export function suggestTheme(r: DataRow, T: string[], L: L): [string, string] | null {
  if (r.campaign) return ['campaign', L(`it belongs to the campaign “${r.campaign}”`, `ينتمي إلى الحملة «${r.campaign}»`)];
  const tx = String(r.text || '').toLowerCase();
  if (!tx) return null;
  let best: { n: string; s: number; why: string } | null = null;
  T.forEach((name) => {
    if (name === 'campaign') return;
    const low = name.toLowerCase(), ws = low.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !TH_STOP.has(w));
    const hit = ws.filter((w) => thRe(thStem(w)).test(tx)), phrase = tx.includes(low), tag = tx.includes('#' + low.replace(/[^\p{L}\p{N}]+/gu, ''));
    const s = hit.length + (phrase ? 2 : 0) + (tag ? 2 : 0);
    if (s && (!best || s > best.s)) best = { n: name, s, why: phrase ? L(`the caption mentions “${name}”`, `النص يذكر «${name}»`) : tag ? L('the caption uses its hashtag', 'النص يستخدم وسمه') : L('the caption mentions ', 'النص يذكر ') + hit.map((w) => '“' + w + '”').join(L(', ', '، ')) };
  });
  const b = best as { n: string; why: string } | null;
  return b ? [b.n, b.why] : null;
}

const clearSug = (r: DataRow) => { delete r.theme_suggested; delete r.theme_why; delete r.theme_src; delete r.theme_conf; };

/** Rule suggestions are recomputed for every undecided post; AI suggestions stay while their theme is still allowed.
 *  `T` defaults to the company's approved themes (pass postThemes(c, entry) to follow the server's approvals). */
export function suggestThemes(c: Company, L: L, T: string[] = themesOf(c)): void {
  (c.data.meta as DataRow[]).forEach((r) => {
    if (tagged(r)) { clearSug(r); return; }
    if (r.theme_src === 'ai' && T.includes(r.theme_suggested as string)) return;
    const s = suggestTheme(r, T, L);
    if (s) { r.theme_suggested = s[0]; r.theme_why = s[1]; r.theme_src = 'rules'; delete r.theme_conf; } else clearSug(r);
  });
}
const themesOf = (c: Company) => postThemes(c);

/** Confirms a theme ('' = "No theme"): the post is decided; its language is filled from the caption. */
export function tagFix(r: DataRow, v: string): void {
  if (v) r.theme = v; else delete r.theme;
  r.theme_ok = 1;
  if (!r.language && r.text) r.language = isAr(r.text as string) ? 'ar' : 'en';
  clearSug(r);
}

export type TagRow = [DataRow, number];
export type TagList = { pl: string; G: Record<TagFilter, TagRow[]>; flt: TagFilter; list: TagRow[]; shown: TagRow[] };

/** The posts Tag posts shows: for platform p (all when it has no posts), newest first, grouped; the filter f falls
 *  back to Suggested, No suggestion, then Tagged when it is empty. */
export function tagRows(c: Company, f: TagFilter | null | undefined, p: string | null | undefined): TagList {
  const M = c.data.meta as DataRow[];
  const pl = p && M.some((r) => r.platform === p) ? p : '';
  const all = M.map((r, i) => [r, i] as TagRow).filter((x) => !pl || x[0].platform === pl).sort((a, b) => (a[0].date < b[0].date ? 1 : a[0].date > b[0].date ? -1 : a[1] - b[1]));
  const G: Record<TagFilter, TagRow[]> = { sug: all.filter((x) => !tagged(x[0]) && x[0].theme_suggested), nosug: all.filter((x) => !tagged(x[0]) && !x[0].theme_suggested), done: all.filter((x) => tagged(x[0])), all };
  const flt: TagFilter = f && G[f] && G[f].length ? f : G.sug.length ? 'sug' : G.nosug.length ? 'nosug' : 'done';
  const list = G[flt];
  return { pl, G, flt, list, shown: list.slice(0, TAG_PAGE) };
}

/* ---- actions on a company copy; each returns whether it changed anything ---- */

/** A choice in the theme select: an approved theme, '' (no theme) or the row's current theme; '?' does nothing. */
export function tagSet(c: Company, i: number, v: string, T: string[]): boolean {
  const r = c.data.meta[i] as DataRow | undefined;
  if (!r || v === '?') return false;
  if (v && !T.includes(v) && v !== r.theme) return false;
  tagFix(r, v);
  return true;
}
/** Confirms the suggestion when its theme is still approved. */
export function tagOk(c: Company, i: number, T: string[]): boolean {
  const r = c.data.meta[i] as DataRow | undefined;
  if (!r || !r.theme_suggested || !T.includes(r.theme_suggested as string)) return false;
  tagFix(r, r.theme_suggested as string);
  return true;
}
export function tagUndo(c: Company, i: number): void {
  const r = c.data.meta[i] as DataRow | undefined;
  if (!r) return;
  delete r.theme; delete r.theme_ok; delete r.theme_ai;
}
export function tagLang(c: Company, i: number, v: string): void {
  const r = c.data.meta[i] as DataRow | undefined;
  if (!r) return;
  if (v) r.language = v; else delete r.language;
}
/** Bulk: exactly the rows shown, in the order shown. 'sug' confirms suggestions; 'nosug' marks "No theme". */
export function tagAll(c: Company, k: 'sug' | 'nosug', p: string, T: string[]): number {
  let n = 0;
  (c.data.meta as DataRow[]).map((r, i) => [r, i] as TagRow).filter((x) => !p || x[0].platform === p)
    .sort((a, b) => (a[0].date < b[0].date ? 1 : a[0].date > b[0].date ? -1 : a[1] - b[1]))
    .filter((x) => !tagged(x[0]) && (k === 'sug' ? x[0].theme_suggested : !x[0].theme_suggested)).slice(0, TAG_PAGE)
    .forEach(([r]) => {
      if (k === 'sug') { if (!T.includes(r.theme_suggested as string)) return; tagFix(r, r.theme_suggested as string); } else tagFix(r, '');
      n++;
    });
  return n;
}

/** The platforms present, for the tabs (only shown with more than one). */
export const tagPlats = (c: Company) => PLK.filter((k) => c.data.meta.some((r) => r.platform === k));
