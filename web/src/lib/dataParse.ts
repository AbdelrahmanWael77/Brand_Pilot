/* Parsing helpers of the Data screen's import, ported from public/index.html 2505–2546 (SCH, parseCSV, detectKind,
   realDate, latinDigits, dateParts, numVal, impDate, hn, platformMap, metaNative, PLK/PLN/impPl/impOn, kindLbl,
   cardNote, impPlat/impInfo, ROW_MAX/impSig/impWhy/impNote) and cleanHour from public/schedule.js 107.
   Golden-tested against the old page (golden/dataParse.json). Message builders take L, as siteErr does. */
import { SCHEMAS, isRealDate, type Kind, type Schema } from '../../../shared/dataSchemas.ts';
import { fmt } from './format.ts';

export type { Kind } from '../../../shared/dataSchemas.ts';
type L = (en: string, ar?: string) => string;
type Cell = string | number | null | undefined;

/** One imported row (c.data[kind][i]). Values are trimmed strings or numbers; meta rows also carry tag fields. */
export type DataRow = Record<string, unknown> & { date: string };
/** An import record (c.imports[i]), newest first. */
export type ImportRecord = {
  id: string; kind: Kind; rows: number; skipped: number;
  why: { date?: number; required?: number; number?: number; negative?: number };
  capped: number; sig: string; origin: 'file' | 'fixture' | 'meta-api' | 'google-api'; fname: string; at: number;
  from: string | null; to: string | null; cols: string[];
  dord?: 'dmy' | 'mdy'; dassumed?: boolean; plat?: Plat; plats?: string[];
  [k: string]: unknown;
};
export type Plat = 'facebook' | 'instagram' | 'linkedin';
type RecLike = Partial<ImportRecord> & { kind?: string };

export const SCH: Record<Kind, Schema & { en: string; ar: string }> = {
  meta: { ...SCHEMAS.meta, en: 'Social posts (Facebook, Instagram, LinkedIn)', ar: 'منشورات السوشيال (فيسبوك وإنستجرام وLinkedIn)' },
  ga4: { ...SCHEMAS.ga4, en: 'Google Analytics 4 — website traffic', ar: 'جوجل أناليتكس 4 — زيارات الموقع' },
  gsc: { ...SCHEMAS.gsc, en: 'Google Search Console — queries', ar: 'جوجل سيرش كونسول — عبارات البحث' },
  leads: { ...SCHEMAS.leads, en: 'Leads / CRM export', ar: 'العملاء المحتملون / تصدير CRM' },
};

export function parseCSV(t: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cur = '', q = false;
  t = t.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else cur += ch;
  }
  row.push(cur);
  if (row.some((x) => x !== '')) rows.push(row);
  return rows;
}

export const detectKind = (h: string[]): Kind | null =>
  h.includes('query') ? 'gsc' : h.includes('platform') && h.includes('reach') ? 'meta' : h.includes('sessions') ? 'ga4' : h.includes('status') && h.includes('date') ? 'leads' : null;

/** A date that exists on the calendar (2026-13-45 and 2026-02-30 do not). */
export const realDate = (d: string) => isRealDate(d);

export const latinDigits = (s: unknown) => String(s).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));

export function dateParts(v: unknown): { iso: string } | { a: number; b: number; y: string } | null {
  const s = latinDigits(String(v ?? '').trim());
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s,].*)?$/.exec(s);
  if (m) return { iso: m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0') };
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[T\s,].*)?$/.exec(s);
  return m ? { a: +m[1], b: +m[2], y: m[3] } : null;
}

export function numVal(v: unknown): number {
  let s = latinDigits(String(v).trim()).replace(/٬/g, ',').replace(/٫/g, '.');
  if (/^-?\d{1,3}([ \u00A0\u202F]\d{3})+([.,]\d+)?$/.test(s)) s = s.replace(/[ \u00A0\u202F]/g, '');
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  return s === '' ? NaN : +s;
}

export const impDate = (i: RecLike, L: L) =>
  !i.dord ? '' : i.dord === 'mdy'
    ? (i.dassumed ? L('Dates read as month/day/year (the order this platform exports).', 'قُرئت التواريخ بترتيب شهر/يوم/سنة (الترتيب الذي تصدّره هذه المنصة).') : L('Dates read as month/day/year (the file shows it).', 'قُرئت التواريخ بترتيب شهر/يوم/سنة (يدل عليه الملف).'))
    : i.dassumed ? L('Dates read as day/month/year — the file does not show which comes first. If it is month/day, export the dates as YYYY-MM-DD and import again.', 'قُرئت التواريخ بترتيب يوم/شهر/سنة — الملف لا يبيّن أيهما أولاً. إن كان شهر/يوم فصدّر التواريخ بصيغة YYYY-MM-DD واستورد من جديد.') : L('Dates read as day/month/year (the file shows it).', 'قُرئت التواريخ بترتيب يوم/شهر/سنة (يدل عليه الملف).');

export const hn = (x: unknown) => String(x ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

export type Mapped = { rows: Cell[][]; plat: Plat; dflt: 'dmy' | 'mdy' };

/** Native platform exports: a LinkedIn "All posts" sheet, or (via metaNative) a Facebook or Instagram post export.
 *  Returns rows in the meta schema, null when the file is not such an export; throws on a sheet BrandPilot cannot read. */
export function platformMap(rows: Cell[][], L: L): Mapped | null {
  const top = rows.slice(0, 6).map((r) => r.map(hn));
  const hi = top.findIndex((s) => s.includes('post link') && s.includes('created date') && s.includes('impressions'));
  if (hi < 0) {
    const fbI = top.findIndex((s) => s.includes('publish_time_pacific') && s.includes('viewers') && s.includes('interactions'));
    const igI = top.findIndex((s) => s.includes('post id') && s.includes('publish time') && s.includes('account username') && s.includes('reach'));
    if (fbI >= 0 || igI >= 0) return metaNative(rows, top[fbI >= 0 ? fbI : igI], fbI >= 0 ? rows.slice(fbI + 1) : rows.slice(igI + 1), fbI >= 0, L);
    if (top.some((s) => s.includes('date') && s.includes('impressions (organic)'))) throw Error(L('This is the daily “Metrics” sheet of a LinkedIn export. BrandPilot reads the “All posts” sheet — add the Excel file as downloaded, or that sheet saved as CSV.', 'هذه ورقة «Metrics» اليومية من تصدير LinkedIn. BrandPilot يقرأ ورقة «All posts» — أضف ملف Excel كما تم تنزيله، أو تلك الورقة محفوظة كملف CSV.'));
    return null;
  }
  const H = top[hi];
  const g = (r: Cell[], k: string) => { const i = H.indexOf(k); return i < 0 || r[i] == null ? '' : String(r[i]).trim(); };
  const n = (r: Cell[], k: string) => { const v = g(r, k); return v === '' ? 0 : numVal(v); };
  const out: Cell[][] = [['date', 'platform', 'post_id', 'reach', 'impressions', 'engagements', 'link_clicks', 'campaign', 'text']];
  rows.slice(hi + 1).forEach((r) => {
    if (r.some((x) => String(x ?? '').trim() !== '')) out.push([g(r, 'created date'), 'linkedin', g(r, 'post link'), g(r, 'impressions'), g(r, 'impressions'), String(n(r, 'likes') + n(r, 'comments') + n(r, 'reposts')), g(r, 'clicks'), g(r, 'campaign name'), g(r, 'post title').replace(/\s+/g, ' ').slice(0, 2000)]);
  });
  return { rows: out, plat: 'linkedin', dflt: 'mdy' };
}

/** Facebook and Instagram post exports (one row per post). */
export function metaNative(rows: Cell[][], H: string[], body: Cell[][], fb: boolean, L: L): Mapped {
  void rows;
  const g = (r: Cell[], k: string) => { const i = H.indexOf(k); return i < 0 || r[i] == null ? '' : String(r[i]).trim(); };
  const n = (r: Cell[], k: string) => { const v = g(r, k); return v === '' ? 0 : numVal(v); };
  const data = body.filter((r) => r.some((x) => String(x ?? '').trim() !== ''));
  if (!fb && H.includes('date') && data.some((r) => { const v = g(r, 'date').toLowerCase(); return v && v !== 'lifetime'; })) throw Error(L('This Instagram file has numbers per day, not per post. BrandPilot reads the post-level export (one row per post, “Date” = Lifetime).', 'هذا الملف من إنستجرام يحوي أرقاماً لكل يوم وليس لكل منشور. يقرأ BrandPilot تصدير المنشورات (صف لكل منشور، «Date» = Lifetime).'));
  const hasClicks = H.includes('link_clicks');
  const out: Cell[][] = [fb ? ['date', 'platform', 'reach', 'impressions', 'engagements', ...(hasClicks ? ['link_clicks'] : []), 'text'] : ['date', 'platform', 'post_id', 'reach', 'impressions', 'engagements', 'text']];
  data.forEach((r) => {
    const txt = g(r, fb ? 'post' : 'description').replace(/\s+/g, ' ').slice(0, 2000);
    out.push(fb
      ? [g(r, 'publish_time_pacific'), 'facebook', g(r, 'viewers'), g(r, 'views'), g(r, 'interactions'), ...(hasClicks ? [g(r, 'link_clicks')] : []), txt]
      : [g(r, 'publish time'), 'instagram', g(r, 'post id'), g(r, 'reach'), g(r, 'views'), String(n(r, 'likes') + n(r, 'comments') + n(r, 'shares') + n(r, 'saves')), txt]);
  });
  return { rows: out, plat: fb ? 'facebook' : 'instagram', dflt: fb ? 'dmy' : 'mdy' };
}

/* Three cards (Facebook, Instagram, LinkedIn) over ONE dataset, c.data.meta, told apart by the row's platform. */
export const PLK: Plat[] = ['facebook', 'instagram', 'linkedin'];
export const PLN: Record<string, [string, string]> = { facebook: ['Facebook', 'فيسبوك'], instagram: ['Instagram', 'إنستجرام'], linkedin: ['LinkedIn', 'LinkedIn'] };
export const impPl = (i: RecLike): string[] | null => (PLK.includes(i.plat as Plat) ? [i.plat as string] : Array.isArray(i.plats) ? i.plats : null);
export const impOn = (i: RecLike, k: string) => { const p = impPl(i); return !p || p.includes(k); };

/** Which language index L picks: the old page read S.lang directly. */
const ix = (L: L) => (L('e', 'a') === 'a' ? 1 : 0);

export function kindLbl(i: RecLike, L: L): string {
  if (i.kind !== 'meta') return String(i.kind).toUpperCase();
  const p = (i.plats || []).filter(Boolean).map((x) => (PLN[x] || [x, x])[ix(L)]);
  return p.length ? p.join(' + ') : 'social post';
}

export function cardNote(i: RecLike, cp: string, L: L): string {
  if (!cp || i.kind !== 'meta') return '';
  const pl = (i.plats || []).filter(Boolean);
  const o = pl.filter((p) => p !== cp).map((p) => (PLN[p] || [p, p])[ix(L)]);
  return o.length ? ' ' + L(`Rows of ${o.join(', ')} in this file were filed under their own platform, not under ${PLN[cp][0]}.`, `صفوف ${o.join('، ')} في هذا الملف وُضعت ضمن منصتها، وليس ضمن ${PLN[cp][1]}.`) : '';
}

const impPlat = (i: RecLike, L: L) =>
  i.plat === 'facebook' ? L('Recognised as a Facebook post export. “Viewers” is used as reach, “Views” as impressions and the file’s own “Interactions” total as engagements; link clicks come from the file. The numbers are the totals up to the export, not per day. Facebook exports no post id, so a later live sync cannot replace these rows.', 'تم التعرّف عليه كتصدير منشورات فيسبوك. «Viewers» يُستخدم كالوصول و«Views» كمرات الظهور وإجمالي «Interactions» في الملف كالتفاعلات؛ ونقرات الروابط من الملف. الأرقام إجمالية حتى وقت التصدير وليست يومية. لا يصدّر فيسبوك معرّف المنشور، لذلك لا تستطيع مزامنة مباشرة لاحقة استبدال هذه الصفوف.')
    : i.plat === 'instagram' ? L('Recognised as an Instagram post export (Date = Lifetime, so the numbers are totals up to the export, not per day). Views are used as impressions; engagements = likes + comments + shares + saves (follows are not counted); the file has no link clicks.', 'تم التعرّف عليه كتصدير منشورات إنستجرام (Date = Lifetime، فالأرقام إجمالية حتى وقت التصدير وليست يومية). المشاهدات تُستخدم كمرات الظهور؛ التفاعلات = الإعجابات + التعليقات + المشاركات + الحفظ (المتابعات لا تُحسب)؛ ولا توجد نقرات روابط في الملف.')
      : i.plat === 'linkedin' ? L('Recognised as a LinkedIn page export (“All posts”). Reach is set to impressions because LinkedIn exports no reach; engagements = likes + comments + reposts; link clicks = LinkedIn “Clicks”, which counts every click on the post.', 'تم التعرّف عليه كتصدير صفحة LinkedIn («All posts»). الوصول يساوي مرات الظهور لأن LinkedIn لا يصدّر الوصول؛ التفاعلات = الإعجابات + التعليقات + إعادات النشر؛ نقرات الروابط = «Clicks» في LinkedIn وهي تحسب كل نقرة على المنشور.')
        : '';
export const impInfo = (i: RecLike, L: L) => [impPlat(i, L), impDate(i, L)].filter(Boolean).join(' ');

/* Import honesty: rows refused for the same reasons as the server mirror, counted per cause; the same file is not
   counted twice; rows per dataset are capped. */
export const ROW_MAX = 5000;
export function impSig(t: string): string {
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return t.length + '.' + h.toString(36);
}
export function impWhy(i: RecLike, L: L): string {
  const w = i.why || {};
  return ([[w.date, L('invalid date', 'تاريخ غير صالح')], [w.required, L('required value missing', 'قيمة مطلوبة ناقصة')], [w.number, L('not a number', 'ليس رقماً')], [w.negative, L('negative number', 'رقم سالب')]] as [number | undefined, string][])
    .filter((x) => x[0]).map((x) => x[0] + ' × ' + x[1]).join(L(', ', '، '));
}
export const impNote = (i: RecLike, L: L, arab = false) =>
  (impInfo(i, L) ? ' ' + impInfo(i, L) : '')
  + (i.skipped ? L(` ${i.skipped} row(s) skipped`, ` تم تجاوز ${i.skipped} صف`) + (impWhy(i, L) ? ' (' + impWhy(i, L) + ')' : '') + '.' : '')
  + (i.capped ? L(` ${i.capped} row(s) not imported: a dataset holds at most ${fmt(ROW_MAX, arab)} rows.`, ` لم يُستورد ${i.capped} صف: الحد الأقصى للمجموعة ${fmt(ROW_MAX, arab)} صف.`) : '');

/** A publish hour from an import cell: an integer 0–23, "19", "19:00" or "7 PM". Anything else → undefined. */
export function cleanHour(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 0 && v <= 23 ? v : undefined;
  const m = /^\s*(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm)?\s*$/i.exec(String(v ?? ''));
  if (!m || (m[2] !== undefined && +m[2] > 59)) return undefined;
  let h = +m[1];
  if (m[3]) { if (h < 1 || h > 12) return undefined; h = (h % 12) + (/pm/i.test(m[3]) ? 12 : 0); }
  return h <= 23 ? h : undefined;
}
