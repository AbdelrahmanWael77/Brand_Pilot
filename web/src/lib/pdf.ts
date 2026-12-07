/* Reading text out of a PDF, ported from public/index.html 5032–5050. pdf.js is served by the app server at
   /vendor/pdf.min.mjs and loaded only when a PDF is chosen. */
import { SRC_MAX } from './sources.ts';

/* Some PDFs (pages printed from a browser) store Arabic as presentation-form glyphs in visual order, and pdf.js then
   reverses only the runs of plain Arabic letters. Such a line is put back into visual order and then turned into
   reading order: reversed as a whole, Latin / digit runs turned back, glyph forms replaced by their letters (Persian
   yeh / heh / kaf forms become the Arabic letters; vowel marks are dropped). Text without presentation forms is kept. */
const PDF_PF = /[ﭐ-﷿ﹰ-ﻼ]/;
const pdfRev = (x: string) => [...x].reverse().join('');
const pdfVis = (x: string) => (PDF_PF.test(x) ? x.replace(/[؀-ۿ](?:[^A-Za-z0-9ﭐ-﷿ﹰ-ﻼ]*[؀-ۿ])+/g, pdfRev) : x);
export const pdfLine = (x: string): string =>
  PDF_PF.test(x)
    ? pdfRev(pdfVis(x.replace(/[ً-ْﹰ-ﹿ]/g, '')))
      .replace(/[A-Za-z0-9](?:[^؀-ۿﭐ-﷿ﹰ-ﻼ]*[A-Za-z0-9])+/g, pdfRev)
      .normalize('NFKC').replace(/ی/g, 'ي').replace(/ھ/g, 'ه').replace(/ک/g, 'ك')
    : x;

export type PdfLine = { t: string; h: number };
/** Pages of lines (text + height) → text. A short line clearly larger than the body text (the height most characters
 *  have) becomes a "## " heading; the tallest such line on page 1 (≥ 1.5× the body) becomes the "# " title. */
export function pdfText(pages: PdfLine[][]): string {
  const hs: Record<number, number> = {};
  pages.forEach((ls) => ls.forEach((l) => { hs[l.h] = (hs[l.h] || 0) + l.t.length; }));
  const body = +Object.keys(hs).sort((x, y) => hs[+y] - hs[+x])[0] || 0, top = Math.max(0, ...pages[0].map((l) => l.h));
  return pages.map((ls, pi) => ls.map((l) => (body && l.h >= body * 1.15 && l.t.length <= 120 && !/^#/.test(l.t) ? (pi === 0 && l.h === top && l.h >= body * 1.5 ? '# ' : '## ') : '') + l.t).join('\n')).join('\n\n');
}

export const PDF_FILE_MAX = 20e6;
export type PdfRead = { ok: true; text: string; pages: number } | { ok: false; why: 'too_large' | 'reader' | 'password' | 'damaged' | 'unfinished' | 'scanned' };

type PdfJs = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(o: { data: Uint8Array }): { promise: Promise<{ numPages: number; getPage(n: number): Promise<{ getTextContent(): Promise<{ items: { str?: string; height?: number; hasEOL?: boolean }[] }> }>; destroy(): void }> };
};
let PDF_P: Promise<PdfJs> | null = null;
/* a variable, so the bundler leaves it alone: the file is served by the app server at run time */
const PDF_URL = '/vendor/pdf.min.mjs';
const loadPDF = () => PDF_P || (PDF_P = import(/* @vite-ignore */ PDF_URL).then((m: PdfJs) => { m.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.mjs'; return m; }, (e) => { PDF_P = null; throw e; }));

/** Reads a PDF's text page by page (stops once 200,000 characters are read). `progress` is told every 20 pages of long files. */
export async function readPdf(file: File, progress?: (page: number, of: number) => void): Promise<PdfRead> {
  if (file.size > PDF_FILE_MAX) return { ok: false, why: 'too_large' };
  let lib: PdfJs;
  try { lib = await loadPDF(); } catch { return { ok: false, why: 'reader' }; }
  let doc;
  try { doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; } catch (e) { return { ok: false, why: (e as { name?: string })?.name === 'PasswordException' ? 'password' : 'damaged' }; }
  const pages: PdfLine[][] = [], n = doc.numPages;
  let len = 0;
  try {
    for (let p = 1; p <= n && len < SRC_MAX; p++) {
      if (n > 20 && p % 20 === 1) progress?.(p, n);
      const tc = await (await doc.getPage(p)).getTextContent(), lines: PdfLine[] = [];
      let line = '', lh = 0;
      const end = () => { const t = pdfLine(line).replace(/\s+/g, ' ').trim(); if (t) { lines.push({ t, h: lh }); len += t.length; } line = ''; lh = 0; };
      tc.items.forEach((it) => { if (typeof it.str !== 'string') return; line += it.str; if (it.str.trim()) lh = Math.max(lh, Math.round((it.height || 0) * 10) / 10); if (it.hasEOL) end(); });
      end();
      if (lines.length) pages.push(lines);
    }
  } catch {
    return { ok: false, why: 'unfinished' };
  } finally {
    try { doc.destroy(); } catch { /* already closed */ }
  }
  if (!pages.length) return { ok: false, why: 'scanned' };
  return { ok: true, text: pdfText(pages), pages: n };
}

/** The old page's message for each reason a PDF was not added. */
export const PDF_WHY: Record<Exclude<PdfRead, { ok: true }>['why'], [string, string]> = {
  too_large: ['PDF over 20 MB — too large to read here. Split the file or paste its text.', 'ملف PDF أكبر من 20 ميغابايت — أكبر من أن يُقرأ هنا. قسّم الملف أو الصق نصه.'],
  reader: ['the PDF reader could not be loaded — nothing was added. Check your connection and try again.', 'تعذّر تحميل قارئ PDF — لم يُضف شيء. تحقق من اتصالك وحاول مجدداً.'],
  password: ['this PDF is password-protected — it was not added. Remove the password or paste the text.', 'ملف PDF هذا محمي بكلمة مرور — لم يُضف. أزل كلمة المرور أو الصق النص.'],
  damaged: ['this PDF could not be opened (damaged, or not a PDF) — it was not added.', 'تعذّر فتح ملف PDF هذا (تالف أو ليس PDF) — لم يُضف.'],
  unfinished: ['this PDF could not be read to the end (damaged file) — it was not added.', 'تعذّرت قراءة ملف PDF هذا حتى نهايته (ملف تالف) — لم يُضف.'],
  scanned: ['this PDF holds scanned pages — there is no text to read, so it was not added. Paste the text instead.', 'ملف PDF هذا يحتوي على صفحات ممسوحة ضوئياً — لا نص يمكن قراءته، فلم يُضف. الصق النص بدلاً من ذلك.'],
};
