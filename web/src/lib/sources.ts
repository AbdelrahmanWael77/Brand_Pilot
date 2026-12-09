/* Company sources, ported from public/index.html (SRCK 3380, addSource 4971, addText 5003, files 5103, applyDemo 5009,
   DEFN 5287, CURS 5477). Golden-tested against the old page. */
import type { Company, Source } from '../state/company.ts';
import DEMO from './demoData.json';
import { htmlToText } from './text.ts';

const uid = (p: string) => p + Math.random().toString(36).slice(2, 9);
const today = () => new Date().toISOString().slice(0, 10);

/** A source keeps at most 200,000 characters; a text file over 5 MB is not read. */
export const SRC_MAX = 200000, SRC_FILE_MAX = 5e6;
/** The names a new company gets before it has a real one. */
export const DEFN = ['New company', 'شركة جديدة', 'My company', 'شركتي'];
export const CURS = ['EGP', 'SAR', 'AED', 'KWD', 'QAR', 'BHD', 'OMR', 'JOD', 'USD', 'EUR', 'GBP'];
export const cur = (c: Company) => (/^[A-Z]{3}$/.test(String(c?.currency || '')) ? (c.currency as string) : 'EGP');
export const SRC_ACCEPT = '.txt,.md,.html,.htm,.csv,.json,.xls,.xlsx,.pdf,.docx,.pptx,.png,.jpg,.jpeg,.svg,.webp';

/** Icon and label of a source kind. */
export const SRCK: Record<string, [string, string, string]> = {
  website: ['globe', 'Website page', 'صفحة موقع'],
  document: ['file', 'Document', 'مستند'],
  brand: ['layers', 'Brand guide', 'دليل العلامة'],
  plan: ['target', 'Plan', 'خطة'],
  portfolio: ['book', 'Company CV & portfolio', 'السيرة المؤسسية والمشاريع'],
};

/** Adds a source: HTML is turned into text, and text over 200,000 characters is cut (cut: true). */
export function addSource(c: Company, title: string, kind: string, text: string | null, demo?: boolean): Source {
  const t = text ? (/<\w+[^>]*>/.test(text) && /<\/\w+>/.test(text) ? htmlToText(text) : text) : null;
  const s: Source = { id: uid('s'), title, kind, text: t, date: today(), demo: !!demo };
  if (t && t.length > SRC_MAX) { s.text = t.slice(0, SRC_MAX); s.cut = true; }
  c.sources.push(s);
  return s;
}

export type AddText = { ok: true; source: Source; cut: boolean } | { ok: false; why: 'empty' | 'binary' };
/** Text from an upload or a paste: refuses empty and non-text content (more than 2 % control or replacement
 *  characters) instead of listing it as readable. */
export function addText(c: Company, title: string, kind: string, text: string, fallback = 'Source'): AddText {
  const t = String(text == null ? '' : text), nm = String(title || '').trim() || fallback;
  if (!t.trim()) return { ok: false, why: 'empty' };
  // eslint-disable-next-line no-control-regex -- deliberate: counts control characters to tell binary data from text (old addText 5003)
  const bad = (t.match(/[�\u0000-\u0008\u000E-\u001F]/g) || []).length;
  if (bad > t.length * 0.02) return { ok: false, why: 'binary' };
  const s = addSource(c, nm, kind, t);
  if (!s.text || !String(s.text).trim()) { c.sources.pop(); return { ok: false, why: 'empty' }; }
  return { ok: true, source: s, cut: !!s.cut };
}

/** What an uploaded file is, by its extension (the old files() handler). */
export function fileKind(name: string): 'image' | 'text' | 'html' | 'pdf' | 'data' | 'other' {
  const ext = String(name).split('.').pop()!.toLowerCase();
  if (['png', 'jpg', 'jpeg', 'svg', 'webp'].includes(ext)) return 'image';
  if (['txt', 'md'].includes(ext)) return 'text';
  if (['html', 'htm'].includes(ext)) return 'html';
  if (ext === 'pdf') return 'pdf';
  if (['csv', 'json', 'xls', 'xlsx'].includes(ext)) return 'data';
  return 'other';
}

/** The source kind of a text file: HTML is a website page, a CV / profile / portfolio a company CV, else a document. */
export const textKind = (name: string): 'website' | 'portfolio' | 'document' =>
  /\.html?$/i.test(name) ? 'website' : /cv|profile|portfolio|project|case/i.test(name) ? 'portfolio' : 'document';

type Demo = { name: string; industry: string; website: string; objective: string; socials: Company['socials']; defs: Company['defs']; sources: { title: string; kind: string; text: string }[] };
/** Loads a demo company's synthetic material (demo mode only): profile, definitions and its documents. */
export function applyDemo(c: Company): void {
  const d = (DEMO as unknown as Record<string, Demo>)[String(c.demo)];
  if (!d) return;
  (['name', 'industry', 'website', 'objective'] as const).forEach((k) => { if (!c[k] || k === 'name') c[k] = d[k]; });
  c.socials = Object.assign({}, d.socials);
  c.defs = Object.assign({}, d.defs);
  d.sources.forEach((s) => { if (!c.sources.some((x) => x.title === s.title)) addSource(c, s.title, s.kind, s.text, true); });
}
