/* Sources actions on a company copy, returning the old page's messages (addSrc 3438, files 5103, addText 5003,
   delSrc 5112, basic 5071, loadDemo 5113). */
import { addSource, addText, applyDemo, SRC_MAX } from '../../lib/sources.ts';
import { log } from '../../lib/knowledge.ts';
import { loadFixtures } from '../../lib/fixtures.ts';
import { arabDigits } from '../../lib/format.ts';
import type { Company } from '../../state/company.ts';
import type { Msg } from '../Know/knowActions.ts';

const uid = (p: string) => p + Math.random().toString(36).slice(2, 9);

/** Adds text as a source; the messages say why nothing was added, or that a long text was cut. */
export function addTextMsgs(c: Company, title: string, kind: string, text: string, fallback = 'Source'): { ok: boolean; msgs: Msg[] } {
  const nm = String(title || '').trim() || fallback;
  const r = addText(c, nm, kind, text);
  if (!r.ok) {
    return {
      ok: false,
      msgs: [r.why === 'binary'
        ? { text: [nm + ': this is not readable text (it looks like a binary file) — nothing was added. Paste the text instead.', nm + ': هذا ليس نصاً مقروءاً (يبدو ملفاً ثنائياً) — لم يُضف شيء. الصق النص بدلاً من ذلك.'], kind: 'err' }
        : { text: [nm + ': no text found — nothing was added.', nm + ': لا يوجد نص — لم يُضف شيء.'], kind: 'err' }],
    };
  }
  const n = SRC_MAX.toLocaleString('en');
  return { ok: true, msgs: r.cut ? [{ text: [nm + ': longer than ' + n + ' characters — only the first ' + n + ' were kept.', nm + ': أطول من ' + n + ' حرف — تم الاحتفاظ بأول ' + n + ' حرف فقط.'], kind: '' }] : [] };
}

/** Pasted text: titled by its first line (without heading marks, at most 60 characters). */
export function pasteText(c: Company, v: string, fallback: string): { ok: boolean; msgs: Msg[] } {
  const first = (v.split('\n').map((x) => x.trim()).find(Boolean) || '').replace(/^#+\s*/, '').slice(0, 60);
  const r = addTextMsgs(c, first || fallback, 'document', v);
  if (r.ok) r.msgs.push({ text: ['Added. Reading it now…', 'أُضيف. تجري قراءته الآن…'], kind: 'ok' });
  return r;
}

export function addImage(c: Company, name: string, data: string): Msg {
  c.media.push({ id: uid('m'), name, data });
  return { text: [name + ': added as a creative asset (images are not read as text).', name + ': أُضيفت كمادة إبداعية (الصور لا تُقرأ كنص).'], kind: 'ok' };
}

export function addUnreadable(c: Company, name: string): Msg {
  addSource(c, name, 'document', null);
  return { text: [name + ': added, but its text cannot be read yet. Paste the text, or save it as PDF and upload that.', name + ': أُضيف، لكن لا يمكن قراءة نصه بعد. الصق النص، أو احفظه PDF وارفعه.'], kind: '' };
}

/** Removes a source and the findings from it that nobody has decided on yet. */
export function delSrc(c: Company, id: string): Msg {
  c.sources = c.sources.filter((s) => s.id !== id);
  c.findings = c.findings.filter((f) => !(f.src === id && f.status === 'pending'));
  return null;
}

/** A company profile field: trimmed; an objective edit drops its Arabic translation; a website gets https://. */
export function setBasic(c: Company, k: string, v: string): Msg {
  if (k === 'objective') delete c.objectiveAr;
  if (k.startsWith('s.')) (c.socials as Record<string, string>)[k.slice(2)] = v.trim();
  else (c as Record<string, unknown>)[k] = v.trim();
  if (k === 'website' && c.website && !/^https?:\/\//i.test(c.website)) c.website = 'https://' + c.website;
  return null;
}

/** Demo mode: the demo company's synthetic documents, and its baseline performance exports when it has no imports
 *  yet (loadDemo 5113). A failed fixture import is reported first; the documents are loaded either way. */
export function loadDemo(c: Company, L: (en: string, ar?: string) => string, lang: 'en' | 'ar'): Msg[] {
  const msgs: Msg[] = [];
  applyDemo(c);
  if (!c.imports.length) {
    try { loadFixtures(c, 'base', null, null, L, arabDigits(lang, c)); } catch (e) { msgs.push({ text: [(e as Error).message, (e as Error).message], kind: 'err' }); }
  }
  log(c, 'source', 'Synthetic demo materials loaded (documents + baseline performance exports)', 'تم تحميل المواد التجريبية');
  msgs.push({ text: ['Synthetic documents and baseline performance exports loaded.', 'تم تحميل المستندات وتصديرات الأداء التجريبية.'], kind: 'ok' });
  return msgs;
}
