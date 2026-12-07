/* Text helpers ported from public/index.html (decEnt 2338, htmlToText 2578, headCat 2581, norm 2321, isAr 2320,
   isUrl 3381, guessName 5307, kSame 3485, kCut 3492, kCtx 3523). Golden-tested against the old page. */
import { CATS } from '../../../shared/categories.ts';

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', copy: '©', reg: '®', trade: '™', laquo: '«', raquo: '»', bull: '•', middot: '·' };
const ENT_RE = /&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,8}));/gi;

/** Decodes numeric and common named HTML codes, twice for double-encoded pages. */
export function decEnt(s: unknown): string {
  let t0 = String(s ?? '');
  for (let i = 0; i < 2; i++) {
    const t = t0.replace(ENT_RE, (m, d, h, n) => {
      if (n) return ENT[n.toLowerCase()] ?? m;
      const k = d ? +d : parseInt(h, 16);
      return k > 31 && k <= 0x10ffff ? String.fromCodePoint(k) : ' ';
    });
    if (t === t0) break;
    t0 = t;
  }
  return t0;
}

/** HTML to plain text: h1 → "# ", h2–h4 → "## ", li → "- ", buttons and button-like links → "[Button] ". */
export function htmlToText(h: string): string {
  return decEnt(
    h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
      .replace(/<h1[^>]*>/gi, '\n# ')
      .replace(/<h[2-4][^>]*>/gi, '\n## ')
      .replace(/<li[^>]*>/gi, '\n- ')
      .replace(/<button[^>]*>/gi, '\n[Button] ')
      .replace(/<a[^>]*class="[^"]*(btn|button|cta)[^"]*"[^>]*>/gi, '\n[Button] ')
      .replace(/<\/(p|div|h\d|li|button|a|section|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' '),
  ).replace(/[ \t]+/g, ' ');
}

/** The category a heading files under. A heading opening with "why" states reasons: differentiation, else value. */
export function headCat(h: string): string | null {
  const has = (id: string) => CATS.find((x) => x.id === id)!.keys.some((k) => h.includes(k));
  if (/^\s*(why\b|لماذا)/.test(h)) return has('diff') ? 'diff' : 'value';
  const hit = CATS.find((x) => x.keys.some((k) => h.includes(k)));
  return hit ? hit.id : null;
}

export const norm = (s: unknown): string => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
export const isAr = (s: unknown): boolean => /[؀-ۿ]/.test(String(s || ''));

export const isUrl = (v: unknown): boolean => {
  const s = String(v || '').trim();
  return !/\s/.test(s) && (/^https?:\/\/\S+\.\S+$/i.test(s) || /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(s));
};

/** A company name from a page title: the title part that matches the host name, else the host name capitalised. */
export function guessName(title: string, url: string): string {
  let h = '';
  try { h = new URL(url).hostname.replace(/^www\./, '').split('.')[0]; } catch { h = ''; }
  const k = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
  const m = h && String(title || '').split(/\s+[|–—:·•-]\s+/).map((x) => x.trim())
    .find((x) => x && x.length <= 40 && k(x).length > 2 && (k(x).includes(k(h)) || k(h).includes(k(x))));
  return m || (h ? h.charAt(0).toUpperCase() + h.slice(1) : '');
}

/** The quote is the statement itself (only case, bullets, spacing and end dots differ). */
export const kSame = (f: { ev?: unknown; text?: unknown }): boolean => {
  const n = (x: unknown) => String(x || '').toLowerCase().replace(/^[-#*\s]+/, '').replace(/[\s.。…]+$/, '').replace(/\s+/g, ' ');
  return n(f.ev) === n(f.text);
};

/** The statement stops mid-sentence: longer than 20 characters, no closing punctuation, ends on a joining word. */
export const kCut = (f: { text?: unknown }): boolean => {
  const t = String(f.text || '').trim();
  return t.length > 20 && !/[.!?…:;)"”»%\d]$/.test(t)
    && /\s(to|of|and|the|for|with|in|a|an|by|from|our|your|its|that|is|are|as|at|on|or|such|including|which|who|و|في|من|إلى|على|عن|مع|التي|الذي)$/i.test(t);
};

/** Where a quote sits in its source: exact, then any case, then its first 60 characters (at least 12);
 *  280 characters either side, with "…" where the source continues. null when it is not found. */
export function findQuote(text: string, quote: string): { before: string; mark: string; after: string } | null {
  const T = String(text), e = String(quote).trim();
  let i = T.indexOf(e), len = e.length;
  if (i < 0) {
    const lo = T.toLowerCase(), el = e.toLowerCase();
    i = lo.indexOf(el);
    if (i < 0) {
      const h = el.replace(/[….\s]+$/, '').slice(0, 60);
      i = h.length >= 12 ? lo.indexOf(h) : -1;
      len = h.length;
    }
  }
  if (i < 0) return null;
  const a = Math.max(0, i - 280), b = Math.min(T.length, i + len + 280);
  return { before: (a ? '…' : '') + T.slice(a, i), mark: T.slice(i, i + len), after: T.slice(i + len, b) + (b < T.length ? '…' : '') };
}
