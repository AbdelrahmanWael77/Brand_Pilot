/* Reading an Excel workbook (.xlsx / .xls) into CSV text per sheet, ported from importExcel / loadXLSX in
   public/index.html 5051–5064. SheetJS is loaded at runtime from the server (/vendor/xlsx.full.min.js), once. The
   import itself (importSheets in dataImport.ts) runs afterwards inside one company update. */
import { SRC_FILE_MAX } from './sources.ts';

type XLSXLib = {
  read: (buf: Uint8Array, o: Record<string, unknown>) => { SheetNames: string[]; Sheets: Record<string, unknown> };
  utils: { sheet_to_csv: (s: unknown, o: Record<string, unknown>) => string };
};
export type SheetsErr = 'too_large' | 'unreadable' | 'not_excel' | 'load' | 'bad_book';

/** Messages after the file name, as the old page toasted them ("<name>: <message>"). */
export const XLS_WHY: Record<SheetsErr, [string, string]> = {
  too_large: ['file over 5 MB — too large to read here.', 'الملف أكبر من 5 ميغابايت — أكبر من أن يُقرأ هنا.'],
  unreadable: ['the file could not be read.', 'تعذّرت قراءة الملف.'],
  not_excel: ['this is not an Excel file — its content is not a workbook. If it is a CSV file, rename it to .csv and add it again.', 'هذا ليس ملف Excel — محتواه ليس مصنفاً. إن كان ملف CSV فغيّر امتداده إلى .csv وأضفه من جديد.'],
  load: ['the Excel reader could not be loaded. Check the connection and try again, or save the sheet as CSV and add the CSV.', 'تعذّر تحميل قارئ Excel. تحقق من الاتصال وحاول مجدداً، أو احفظ الورقة كملف CSV وأضفه.'],
  bad_book: ['this Excel file could not be read. Save the sheet as CSV and add the CSV.', 'تعذّرت قراءة ملف Excel هذا. احفظ الورقة كملف CSV وأضفه.'],
};

const XLSX_URL = '/vendor/xlsx.full.min.js';
let loading: Promise<XLSXLib> | null = null;
const lib = () => (globalThis as unknown as { XLSX?: XLSXLib }).XLSX;

/** Loads SheetJS once; a failed load is tried again next time. */
function loadXLSX(): Promise<XLSXLib> {
  return loading || (loading = new Promise<XLSXLib>((ok, no) => {
    const have = lib();
    if (have) return ok(have);
    const s = document.createElement('script');
    s.src = XLSX_URL;
    s.onload = () => { const x = lib(); if (x) ok(x); else { loading = null; no(Error('load')); } };
    s.onerror = () => { loading = null; s.remove(); no(Error('load')); };
    document.head.appendChild(s);
  }));
}

/** The workbook's sheets as CSV ("All posts" first), or why it cannot be read. `many`: the workbook has more than one sheet. */
export async function readSheets(file: File): Promise<{ sheets: { name: string; csv: string }[]; many: boolean } | { error: SheetsErr }> {
  if (file.size > SRC_FILE_MAX) return { error: 'too_large' };
  let buf: Uint8Array;
  try { buf = new Uint8Array(await file.arrayBuffer()); } catch { return { error: 'unreadable' }; }
  /* A workbook starts with PK (xlsx) or D0 CF 11 E0 (xls); anything else is not Excel, whatever its name says. */
  if (!(buf[0] === 0x50 && buf[1] === 0x4b) && !(buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0)) return { error: 'not_excel' };
  let X: XLSXLib;
  try { X = await loadXLSX(); } catch { return { error: 'load' }; }
  let wb: ReturnType<XLSXLib['read']>;
  /* dateNF here, not in sheet_to_csv: real date cells would otherwise come out as 10/5/26 */
  try { wb = X.read(buf, { type: 'array', cellDates: true, dateNF: 'yyyy-mm-dd' }); } catch { return { error: 'bad_book' }; }
  const names = wb.SheetNames.slice().sort((a, b) => (/all posts/i.test(b) ? 1 : 0) - (/all posts/i.test(a) ? 1 : 0));
  return {
    sheets: names.map((name) => ({ name, csv: X.utils.sheet_to_csv(wb.Sheets[name], { dateNF: 'yyyy-mm-dd', rawNumbers: true, blankrows: false }) })),
    many: wb.SheetNames.length > 1,
  };
}

/** Test hook: forget the loaded library. */
export const resetXlsx = () => { loading = null; };
