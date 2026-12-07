/* Company-knowledge rules, ported from public/index.html (approveF 2646, K/srvOk 2615–2620, confOpts 3454,
   postThemes 3456, supF 3459, kScope 3461, KCH 3475, kLane 3478, kMatch 3484, kStat 3487, kSrcS 3490, kFold 3507,
   kSum 3516, publishK 5028, the knowledge export 5270, aiPieces 5311, aiAddFacts 5312). Golden-tested. */
import { CATS, REQ } from '../../../shared/categories.ts';
import type { Company, Finding, Source } from '../state/company.ts';
import { applyBrand, BRAND_DEF } from './brand.ts';
import { isAr, norm } from './text.ts';

const uid = (p: string) => p + Math.random().toString(36).slice(2, 9);
const today = () => new Date().toISOString().slice(0, 10);

/** What the server holds for one company's facts once approvals are recorded there (newDesign P4). */
export type ServerFactStatus = 'approved' | 'expired' | 'rejected' | 'pending' | string;
export type ApprovalEntry = { tracked: boolean; map: Record<string, { id: string; status: ServerFactStatus; [k: string]: unknown }> };

/** While tracking, a fact counts as approved only if the server says so, or it waits there with a local decision. */
export function srvOk(f: Finding, entry?: ApprovalEntry): boolean {
  if (!entry || !entry.tracked) return true;
  const s = entry.map[f.id];
  if (!s) return true;
  return s.status === 'approved' || (s.status === 'pending' && !!f.dec);
}

/** The approved facts of a category that every other screen may use. */
export const K = (c: Company, cat: string, entry?: ApprovalEntry): Finding[] =>
  c.findings.filter((f) => f.cat === cat && f.status === 'approved' && f.type !== 'conflict' && srvOk(f, entry));

/** Approves a finding: a website brand finding goes into the brand in use; a rules finding with colours sets the
 *  palette; the first approved call to action in each language becomes the primary one. */
export function approveF(c: Company, f: Finding): void {
  f.dec = 'a';
  f.status = 'approved';
  f.isNew = false;
  c.kdirty = true;
  if (f.web === 'brand') applyBrand(c, f);
  else if (f.colors) {
    const b = f.colors.slice(0, 5);
    while (b.length < 5) b.push(BRAND_DEF[b.length]);
    c.brand.colors = b;
  }
  if (f.cat === 'ctas' && !c.findings.some((x) => x.cat === 'ctas' && x.primary && isAr(x.text) === isAr(f.text) && x.status === 'approved')) f.primary = true;
}

/** The options of an open trial-length conflict (only while a conflict is pending, and only two or more). */
export function confOpts(c: Company): Finding[] {
  if (!c.findings.some((x) => x.type === 'conflict' && x.status === 'pending')) return [];
  const o = c.findings.filter((x) => x.cat === 'offers' && x.type !== 'conflict' && x.status !== 'rejected' && /trial|تجربة/i.test(String(x.text)) && /\d+[- ]?day|\d+ ?(يوم|أيام)/i.test(String(x.text)));
  return o.length > 1 ? o : [];
}

/** A pending plain fact that can be approved without a second look. */
export const supF = (f: Finding, c?: Company): boolean =>
  f.status === 'pending' && f.type === 'fact' && !f.needs && !f.noEv && !(c && confOpts(c).includes(f));

export type Scope = { ready: Finding[]; plain: Finding[]; claims: Finding[]; skippedUnknown: number; skippedConflict: number };
/** What "Review all" covers (optionally one category): ready = approvable, plain = source-stated, claims = the rest. */
export function kScope(c: Company, cat?: string): Scope {
  const P = c.findings.filter((f) => f.status === 'pending' && (!cat || f.cat === cat)), co = confOpts(c);
  const ready = P.filter((f) => f.type !== 'unknown' && f.type !== 'conflict' && !f.noEv && !co.includes(f));
  const plain = ready.filter((f) => supF(f, c));
  return {
    ready, plain, claims: ready.filter((f) => !plain.includes(f)),
    skippedUnknown: P.filter((f) => f.type === 'unknown').length,
    skippedConflict: P.filter((f) => f.type === 'conflict' || co.includes(f)).length,
  };
}

/** The chapters of the Company info page and their categories (KCH). */
export const KCH: { en: string; ar: string; cats: string[] }[] = [
  { en: 'Who you are', ar: 'من أنتم', cats: ['overview', 'model', 'markets', 'competitors'] },
  { en: 'What you sell', ar: 'ما تبيعونه', cats: ['products', 'offers', 'value', 'diff', 'claims'] },
  { en: 'Who you serve', ar: 'من تخدمون', cats: ['audiences', 'acquisition', 'channels', 'campaigns'] },
  { en: 'How you sound', ar: 'كيف تتحدثون', cats: ['positioning', 'personality', 'tone', 'pillars', 'themes', 'restrictions'] },
  { en: 'Brand identity & action buttons', ar: 'الهوية البصرية وأزرار الإجراء', cats: ['brandid', 'ctas'] },
];

/** Where each category is used, shown under its heading (KUSE). */
export const KUSE: Record<string, [string, string]> = {
  products: ['proof points in campaigns', 'نقاط الإثبات في الحملات'],
  offers: ['the campaign offer, checked before download', 'عرض الحملة، ويفحصه الفحص'],
  ctas: ['action buttons, checked before download', 'أزرار الإجراء، ويفحصها الفحص'],
  tone: ['the tone of campaign copy', 'نبرة نصوص الحملات'],
  brandid: ['the colours, font and logo of every design', 'ألوان وخط وشعار كل تصميم'],
  themes: ['post tags in Analytics', 'وسوم المنشورات في التحليلات'],
};

/** Conflicts, open questions and conflict options go to "Needs you first", not the list. */
export const kLane = (c: Company, f: Finding, co?: Finding[]): boolean =>
  f.type === 'conflict' || f.type === 'unknown' || (f.status === 'pending' && (co || confOpts(c)).includes(f));

/** Search: the statement or its quote contains the (lower-case) query. */
export const kMatch = (f: Finding, q: string): boolean => !q || (f.text + ' ' + (f.ev || '')).toLowerCase().includes(q);

/** A category's status dot: something to check, confirmed, or missing. */
export function kStat(c: Company, cat: string): 'pend' | 'ok' | 'miss' {
  const xs = c.findings.filter((f) => f.cat === cat && f.status !== 'rejected' && f.type !== 'conflict');
  return xs.some((f) => f.status === 'pending') ? 'pend' : xs.some((f) => f.status === 'approved') ? 'ok' : 'miss';
}

/** A short source address: no protocol or www, decoded. */
export const kSrcS = (t: unknown): string => {
  let s = String(t || '').replace(/https?:\/\/(www\.)?/g, '');
  try { s = decodeURI(s); } catch { /* keep as is */ }
  return s;
};

/** Hidden behind "Show empty topics": a category that is empty (and not essential) or holds only open questions. */
export function kFold(c: Company, cat: string): boolean {
  if (cat === 'themes' || cat === 'brandid') return false;
  const all = c.findings.filter((f) => f.cat === cat && f.status !== 'rejected');
  return all.length ? all.every((f) => f.type === 'unknown' && f.status === 'pending') : !REQ.some((r) => r.cat === cat);
}

/** The essential topics (REQ) with an approved fact, and the ones still missing (from kSum). */
export function essentials(c: Company): { have: string[]; missing: string[] } {
  const ok = (cat: string) => c.findings.some((f) => f.cat === cat && f.status === 'approved');
  return { have: REQ.filter((r) => ok(r.cat)).map((r) => r.cat), missing: REQ.filter((r) => !ok(r.cat)).map((r) => r.cat) };
}

export const THEME_MAX = 60;
export const themeKey = (s: unknown): string => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
/** The approved content themes (spacing cleaned, duplicates and "campaign" removed), then "campaign". */
export function postThemes(c: Company, entry?: ApprovalEntry): string[] {
  const seen = new Set(['campaign']), out: string[] = [];
  K(c, 'themes', entry).forEach((f) => {
    const n = String(f.text).trim().replace(/\s+/g, ' '), k = themeKey(n);
    if (n && !seen.has(k)) { seen.add(k); out.push(n); }
  });
  return out.concat('campaign');
}

/** Adds an entry to the company's activity list (newest first, at most 80), as the old log(). */
export function log(c: Company, type: string, en: string, ar?: string): void {
  c.activity.unshift({ t: Date.now(), type, en, ar: ar || en });
  if (c.activity.length > 80) c.activity.length = 80;
}

/** Publishes a knowledge version: the approved statements now, and how many were added / removed since the last. */
export function publishK(c: Company): void {
  const now = c.findings.filter((f) => f.status === 'approved').map((f) => f.cat + '|' + f.text);
  const prev = c.kver.length ? (c.kver[c.kver.length - 1].keys as string[]) : [];
  c.kver.push({ n: c.kver.length + 1, at: Date.now(), count: now.length, keys: now, added: now.filter((k) => !prev.includes(k)).length, removed: prev.filter((k) => !now.includes(k)).length });
  c.kdirty = false;
  log(c, 'knowledge', `Knowledge version v${c.kver.length} published`, `تم نشر إصدار معلومات الشركة v${c.kver.length}`);
}

/** The "Export knowledge" JSON (the approved facts with their source title). */
export function knowledgeExport(c: Company, exported: string) {
  return {
    company: c.name, version: c.kver.length, exported, definitions: c.defs,
    facts: c.findings.filter((f) => f.status === 'approved').map((f) => ({
      category: f.cat, text: f.text, type: f.type, source: (c.sources.find((s) => s.id === f.src) || {}).title || 'user', evidence: f.ev, date: f.date,
    })),
  };
}

export const AI_PIECE = 60000;
/** Text split for AI reading: pieces of at most 60,000 characters, cut at a line break when one is past half way. */
export function aiPieces(t: string): string[] {
  const out: string[] = [];
  while (t.length > AI_PIECE) {
    let i = t.lastIndexOf('\n', AI_PIECE);
    if (i < AI_PIECE / 2) i = AI_PIECE;
    out.push(t.slice(0, i));
    t = t.slice(i);
  }
  if (t.trim()) out.push(t);
  return out;
}

export type AiFact = { cat: string; text: string; ev: string; risk?: boolean };
/** Adds the facts an AI reading found in one source, skipping the ones already there: the same statement, a quote
 *  overlapping one recorded for this source and category, or a rules-engine finding holding the same sentence. */
export function aiAddFacts(c: Company, s: Source, facts: AiFact[]): { n: number; known: number } {
  let n = 0, known = 0;
  const had = c.findings.filter((f) => f.src === s.id && f.ev).map((f) => [f.cat, norm(f.ev)]);
  facts.forEach((x) => {
    const k = x.cat + '|' + norm(x.text), q = norm(x.ev);
    if (had.some((h) => h[0] === x.cat && (String(h[1]).includes(q) || q.includes(String(h[1]))))
      || c.findings.some((f) => f.cat + '|' + norm(f.text) === k || (f.by !== 'ai' && f.src === s.id && f.cat === x.cat && norm(f.text).length >= 8 && (q.includes(norm(f.text)) || norm(f.text).includes(q))))) {
      known++;
      return;
    }
    c.findings.push({ id: uid('f'), status: 'pending', date: today(), type: 'fact', needs: !!x.risk, isNew: c.kver.length > 0, src: s.id, ev: x.ev, cat: x.cat, text: x.text, by: 'ai' });
    n++;
  });
  return { n, known };
}

/** A category's name as [English, Arabic]; an unknown id is shown as it is. */
export function catName(id: string | undefined): [string, string] {
  const c = CATS.find((x) => x.id === id);
  return c ? [c.en, c.ar] : [String(id), String(id)];
}
/** The essential question of a category as [English, Arabic], or null. */
export function reqQ(cat: string | undefined): [string, string] | null {
  const r = REQ.find((x) => x.cat === cat);
  return r ? [r.en, r.ar] : null;
}
/** The badge of a finding type: [English, Arabic, badge class] (the old TYPES). */
export const TYPES: Record<string, [string, string, string]> = {
  fact: ['Stated in source', 'مذكور في المصدر', 'b-fact'],
  interp: ['Interpretation', 'تفسير', 'b-int'],
  hyp: ['Hypothesis', 'فرضية', 'b-hyp'],
  unknown: ['Unknown', 'غير معروف', 'b-unk'],
  claim: ['Claim — needs proof', 'ادعاء يحتاج إثباتاً', 'b-bad'],
  conflict: ['Conflict between sources', 'تعارض بين المصادر', 'b-bad'],
  user: ['Provided by you', 'مقدَّم منك', 'b-fact'],
};
