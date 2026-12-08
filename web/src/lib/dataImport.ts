/* Importing performance files into a company, ported from public/index.html: importData 2547–2569 and the per-sheet
   loop of importExcel 5053–5064 (the file reading is in xlsx.ts). Golden-tested (golden/dataImport.json).
   Differences from the old page, by design: L (and arab for numbers) is passed in instead of read from S; the jump
   into Tag posts (S.ui.tag) is left to the Data screen, which asks wantsTag(). */
import type { Company } from '../state/company.ts';
import { log } from './knowledge.ts';
import { fmt, uid } from './format.ts';
import {
  SCH, ROW_MAX, cleanHour, dateParts, detectKind, impSig, impWhy, numVal, parseCSV, platformMap, realDate,
  type DataRow, type ImportRecord, type Kind,
} from './dataParse.ts';

type L = (en: string, ar?: string) => string;
export type Origin = ImportRecord['origin'];

/** An import that failed. `other`: the dataset the file does fit (it was meant for another card);
 *  `stop`: nothing more should be tried (already imported, dataset full). */
export class ImportError extends Error {
  other?: Kind;
  stop?: true;
}
const stopErr = (m: string) => { const e = new ImportError(m); e.stop = true; return e; };

/** importData, also returning the rows it added (the Data screen needs them to decide on Tag posts). */
export function importRows(c: Company, text: string, origin: Origin, fname: string, kind: Kind | undefined, L: L, arab = false): { info: ImportRecord; rows: DataRow[] } {
  let rows: unknown[][];
  const t = String(text).trim();
  if (t[0] === '[' || t[0] === '{') {
    let j: unknown;
    try { j = JSON.parse(t); } catch { throw new ImportError(L('This JSON file could not be parsed.', 'تعذّر قراءة ملف JSON.')); }
    if (!Array.isArray(j)) { const o = j as { rows?: unknown; data?: unknown }; j = o.rows || o.data || []; }
    const arr = j as Record<string, unknown>[];
    if (!arr.length) throw new ImportError(L('No rows found in the JSON file.', 'لا توجد صفوف في ملف JSON.'));
    /* Columns = every key found in any row; a key a row lacks stays absent (null), never '' — an empty number would become 0. */
    const h = [...new Set(arr.flatMap((o) => (o && typeof o === 'object' ? Object.keys(o) : [])))];
    rows = [h, ...arr.map((o) => h.map((k) => (o && o[k] !== undefined && o[k] !== null ? o[k] : null)))];
  } else rows = parseCSV(t);
  const pm = platformMap(rows as (string | number | null)[][], L);
  if (pm) { rows = pm.rows; kind = 'meta'; }
  if (rows.length < 2) throw new ImportError(L('The file has no data rows.', 'الملف لا يحتوي على صفوف بيانات.'));
  const h = rows[0].map((x) => String(x).trim().toLowerCase().replace(/\s+/g, '_'));
  kind = kind || detectKind(h) || undefined;
  if (!kind) throw new ImportError(L('Unrecognised columns. Expected a social posts file (Facebook, Instagram or LinkedIn), GA4, Search Console or leads file — download a template to see the format.', 'أعمدة غير معروفة. المتوقع ملف منشورات تواصل (فيسبوك أو إنستجرام أو لينكدإن) أو GA4 أو Search Console أو ملف عملاء — نزّل قالباً لترى الصيغة.'));
  const sc = SCH[kind];
  const miss = sc.req.filter((k) => !h.includes(k));
  if (miss.length) {
    const other = detectKind(h);
    const e = new ImportError(L('Missing required columns: ', 'أعمدة مطلوبة ناقصة: ') + miss.join(', '));
    if (other && other !== kind && !SCH[other].req.some((k) => !h.includes(k))) e.other = other;
    throw e;
  }
  const why = { date: 0, required: 0, number: 0, negative: 0 };
  const out: DataRow[] = [];
  const sig = impSig(t);
  if ((c.imports as ImportRecord[]).some((i) => i.kind === kind && i.sig === sig)) throw stopErr(L('This file was already imported for this dataset. Nothing was changed.', 'سبق استيراد هذا الملف لهذه المجموعة. لم يتغيّر شيء.'));
  const room = ROW_MAX - c.data[kind].length;
  if (room <= 0) throw stopErr(L(`This dataset already holds the maximum of ${fmt(ROW_MAX, arab)} rows. Remove its data before importing more.`, `هذه المجموعة تحتوي بالفعل على الحد الأقصى (${fmt(ROW_MAX, arab)} صف). أزل بياناتها قبل استيراد المزيد.`));
  /* Day/month order for the whole file: a first part above 12 means day first, a second part above 12 means month
     first; neither → the platform default or day first, and the import says it was assumed. */
  const di = h.indexOf('date');
  const dp = rows.slice(1).map((rw) => dateParts(rw[di])).filter((p): p is { a: number; b: number; y: string } => !!p && !('iso' in p));
  const aBig = dp.some((p) => p.a > 12), bBig = dp.some((p) => p.b > 12);
  const dord: '' | 'dmy' | 'mdy' = !dp.length ? '' : bBig && !aBig ? 'mdy' : aBig ? 'dmy' : pm ? pm.dflt : 'dmy';
  const dassumed = !!dp.length && !aBig && !bBig;
  const p2 = (x: number) => String(x).padStart(2, '0');
  rows.slice(1).forEach((rw) => {
    const o: Record<string, unknown> = {};
    h.forEach((k, i) => { if (rw[i] !== null) o[k] = String(rw[i] ?? '').trim(); });
    const p = dateParts(o.date);
    const d = !p ? '' : 'iso' in p ? p.iso : dord === 'mdy' ? p.y + '-' + p2(p.a) + '-' + p2(p.b) : p.y + '-' + p2(p.b) + '-' + p2(p.a);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !realDate(d)) { why.date++; return; }
    const hm = /[T\s,](\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?/i.exec(String(o.date || ''));
    if (hm) {
      let H = +hm[1];
      if (hm[3]) H = (H % 12) + (/pm/i.test(hm[3]) ? 12 : 0);
      if (H < 24) {
        o.hour = H;
        /* Meta post exports: Facebook and Instagram publish times are both Pacific. */
        if (pm && (pm.plat === 'facebook' || pm.plat === 'instagram')) o.htz = 'America/Los_Angeles';
      }
    }
    o.date = d;
    if (sc.req.some((k) => (o[k] ?? '') === '')) { why.required++; return; }
    let bad: '' | 'number' | 'negative' = '';
    sc.num.forEach((k) => {
      if (k in o) {
        o[k] = o[k] === '' ? 0 : numVal(o[k]);
        if (!isFinite(o[k] as number)) bad = bad || 'number';
        else if ((o[k] as number) < 0) bad = bad || 'negative';
      }
    });
    if (bad) { why[bad]++; return; }
    if (kind === 'meta') {
      delete o.format;
      /* publish hour: kept only when readable; a blank or odd cell never drops the post nor becomes 00:00 */
      if ('hour' in o) { const hv = cleanHour(o.hour); if (hv === undefined) { delete o.hour; delete o.htz; } else o.hour = hv; }
    }
    if (o.platform) o.platform = String(o.platform).toLowerCase();
    if (o.status) o.status = String(o.status).toLowerCase();
    out.push(o as DataRow);
  });
  const skipped = why.date + why.required + why.number + why.negative;
  if (!out.length) throw new ImportError(L('No valid rows: dates must be YYYY-MM-DD, DD/MM/YYYY or MM/DD/YYYY (one order per file), required columns filled, and numeric columns numbers of zero or more.', 'لا توجد صفوف صالحة: التاريخ بصيغة YYYY-MM-DD أو DD/MM/YYYY أو MM/DD/YYYY (ترتيب واحد في الملف)، والأعمدة المطلوبة معبأة، والأعمدة الرقمية أرقام لا تقل عن صفر.') + ' (' + impWhy({ why }, L) + ')');
  const capped = Math.max(0, out.length - room);
  if (capped) out.length = room;
  c.data[kind].push(...out);
  const ds = out.map((o) => o.date).sort();
  const info: ImportRecord = { id: uid('i'), kind, rows: out.length, skipped, why, capped, sig, origin, fname, at: Date.now(), from: ds[0], to: ds[ds.length - 1], cols: h };
  if (dord) { info.dord = dord; if (dassumed) info.dassumed = true; }
  if (pm) info.plat = pm.plat;
  if (kind === 'meta') info.plats = [...new Set(out.map((o) => (o.platform as string) || ''))];
  (c.imports as ImportRecord[]).unshift(info);
  log(c, 'import', `Imported ${out.length} ${kind.toUpperCase()} rows from “${fname}”`, `تم استيراد ${out.length} صف (${kind.toUpperCase()}) من «${fname}»`);
  return { info, rows: out };
}

/** Imports one CSV or JSON text into c.data. Throws ImportError. */
export const importData = (c: Company, text: string, origin: Origin, fname: string, kind: Kind | undefined, L: L, arab = false): ImportRecord =>
  importRows(c, text, origin, fname, kind, L, arab).info;

/** The old page jumped into Tag posts after a meta import from a file or the Meta sync that added an untagged post. */
export const wantsTag = (kind: Kind, origin: Origin, rows: DataRow[]) =>
  kind === 'meta' && (origin === 'file' || origin === 'meta-api') && rows.some((o) => !o.theme);

export type SheetsResult = { ok: true; info: ImportRecord; rows: DataRow[]; sheet: string; many: boolean } | { ok: false; message: string; stop?: true };

/** The sheets of one workbook ("All posts" first): imports the first sheet that works. An "already imported" or
 *  "dataset full" stops at once; any other failure tries the next sheet and the first message is kept. */
export function importSheets(c: Company, fname: string, sheets: { name: string; csv: string }[], L: L, arab = false): SheetsResult {
  const many = sheets.length > 1;
  const names = sheets.slice().sort((a, b) => (/all posts/i.test(b.name) ? 1 : 0) - (/all posts/i.test(a.name) ? 1 : 0));
  let first: Error | null = null;
  for (const s of names) {
    if (!s.csv.trim()) continue;
    try {
      const r = importRows(c, s.csv, 'file', fname + (many ? ' — ' + s.name : ''), undefined, L, arab);
      return { ok: true, ...r, sheet: s.name, many };
    } catch (e) {
      if ((e as ImportError).stop) return { ok: false, stop: true, message: (e as Error).message };
      first = first || (e as Error);
    }
  }
  return { ok: false, message: first ? first.message : L('the workbook has no data.', 'المصنف لا يحتوي على بيانات.') };
}
