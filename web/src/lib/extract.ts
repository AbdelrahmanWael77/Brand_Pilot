/* The rules engine: finds facts in a company's sources without AI. Ported from extract() in public/index.html
   (2582–2614); golden-tested against the old page. It changes c.findings and returns how many it added. */
import { REQ } from '../../../shared/categories.ts';
import type { Company, Finding, Source } from '../state/company.ts';
import { headCat, isAr, norm } from './text.ts';

const uid = (p: string) => p + Math.random().toString(36).slice(2, 9);
const today = () => new Date().toISOString().slice(0, 10);

const RISK = /(#\s?1\b|number one|\bbest\b|leading|guarantee|\bdouble\b|award|certified|\d+\s?%|\d[\d,]*\+?\s*(customers|clients|users)|الأفضل|رقم ?1|مضمون|ضمان)/i;
const GEO = ['Egypt', 'Cairo', 'Alexandria', 'Giza', 'Saudi Arabia', 'UAE', 'Dubai', 'Riyadh', 'MENA', 'مصر', 'القاهرة', 'الإسكندرية'];
/* Website pages carry menus, repeated buttons and price tables: keep what describes the business (owner 2026-11-18). */
const NAVW = /^(products?|solutions?|developers?|resources?|pricing|plans?|sign ?in|sign ?up|log ?in|log ?out|register|back|next|previous|menu|open menu|close|home|search|more|learn more|read more|see more|see all|view all|contact|contact us|about|about us|company|blog|news|docs|documentation|api|support|help|faq|careers|jobs|press|partners|english|language|privacy|privacy policy|terms|cookies|cookie settings|legal|sitemap|skip to (main )?content|status|login|en|ar|العربية|english|الرئيسية|تواصل معنا|من نحن)$/i;

export function extract(c: Company): number {
  c.findings = c.findings.filter((f) => !(f.type === 'unknown' && f.status === 'pending'));
  const seen = new Set(c.findings.map((f) => f.cat + '|' + norm(f.text)));
  let n = 0;
  const add0 = (o: Partial<Finding>) => {
    const k = o.cat + '|' + norm(o.text);
    if (!o.text || seen.has(k)) return;
    seen.add(k);
    c.findings.push(Object.assign({ id: uid('f'), status: 'pending', date: today(), type: 'fact', needs: false, isNew: c.kver.length > 0, src: null, ev: '' }, o) as Finding);
    n++;
  };
  const trials: { n: number; src: string | undefined }[] = [], geos = new Set<string>();
  let hasAr = false, hasEn = false;
  const cnt: Record<string, number> = {};
  const okWeb = (s: Source, o: Partial<Finding>) => {
    if (s.kind !== 'website' || o.cat === 'brandid') return true;
    const t = String(o.text || '').replace(/\s+/g, ' ').trim(), w = t.split(' ').length, k = s.id + '|' + o.cat;
    const half = t.split(' ').slice(0, Math.ceil(w / 2)).join(' ');
    if (NAVW.test(t) || (NAVW.test(half) && half === t.split(' ').slice(Math.ceil(w / 2)).join(' '))) return false;
    if (o.cat !== 'ctas' && w < 4) return false;
    if ((t.match(/[\d$€£%.,:/+-]/g) || []).length > t.length * 0.35) return false;
    cnt[k] = (cnt[k] || 0) + 1;
    return cnt[k] <= (o.cat === 'ctas' ? 6 : 12);
  };
  c.sources.filter((s) => s.text).forEach((s) => {
    const text = s.text as string;
    let cat: string | null = null;
    const add = (o: Partial<Finding>) => { if (okWeb(s, o)) add0(o); };
    if (isAr(text)) hasAr = true;
    if (/[a-z]{4}/i.test(text.replace(/\[button\]/gi, ''))) hasEn = true;
    GEO.forEach((g) => { if (text.includes(g)) geos.add(g); });
    text.split(/\r?\n/).map((x) => x.trim()).filter(Boolean).forEach((line) => {
      let m: RegExpExecArray | null;
      if ((m = /^#\s+(.+)/.exec(line))) {
        if (s.kind === 'website' && /—|–| - /.test(m[1])) add({ cat: 'positioning', text: m[1], src: s.id, ev: line });
        cat = null;
        return;
      }
      if ((m = /^#{2,4}\s+(.+)/.exec(line))) { cat = headCat(' ' + m[1].toLowerCase() + ' '); return; }
      if ((m = /^\[(button|زر)\]\s*(.+)/i.exec(line))) { add({ cat: 'ctas', text: m[2], src: s.id, ev: line }); return; }
      if (!cat) return;
      const item = line.replace(/^[-*•]\s+/, '');
      if (/trial|تجربة/i.test(item)) ([...(item.match(/\d+[- ]?day/gi) || [])] as string[]).concat(item.match(/\d+ ?(يوم|أيام)/g) || []).forEach((x) => trials.push({ n: parseInt(x), src: s.title }));
      if (cat === 'brandid') {
        const hx = item.match(/#[0-9a-f]{6}\b/gi);
        add(hx ? { cat, text: 'Brand colours: ' + hx.join(', '), src: s.id, ev: line, colors: hx.map((x) => x.toUpperCase()) } : { cat, text: item, src: s.id, ev: line });
        return;
      }
      if (cat === 'claims' || (cat !== 'restrictions' && RISK.test(item))) { add({ cat: 'claims', text: item, src: s.id, ev: line, type: 'claim', needs: true }); return; }
      add({ cat, text: item, src: s.id, ev: line });
    });
  });
  if (!c.findings.some((f) => f.cat === 'markets' && f.type !== 'unknown') && geos.size)
    add0({ cat: 'markets', type: 'interp', needs: true, text: [...geos].join(', '), ev: 'Place names found in the source text. No source states the served markets explicitly, so this is an interpretation.' });
  if (hasAr && hasEn) add0({ cat: 'channels', type: 'interp', needs: true, text: 'Publishes in both Arabic and English', ev: 'Sources include both Arabic and English pages.' });
  const txt = c.findings.map((f) => f.text).join(' ').toLowerCase();
  if (/b2b/.test(txt) && /linkedin/.test(txt))
    add0({ cat: 'channels', type: 'hyp', needs: true, text: 'LinkedIn may be a relevant channel for reaching business buyers — test before investing', ev: 'The business model mentions B2B and LinkedIn is listed as a channel. No performance data supports this yet.' });
  if (/whatsapp/.test(txt))
    add0({ cat: 'acquisition', type: 'hyp', needs: true, text: 'WhatsApp and DM conversations may be the main enquiry path — confirm and track them as leads', ev: 'WhatsApp appears in channels or acquisition notes. No tracking data confirms the volume.' });
  const tl = trials.filter((t, i, a) => a.findIndex((x) => x.n === t.n) === i);
  if (tl.length > 1)
    add0({ cat: 'offers', type: 'conflict', needs: true, text: 'Sources disagree on the trial length: ' + tl.map((t) => t.n + ' days (' + t.src + ')').join(' vs '), ev: 'Different numbers appear next to the word “trial”. Approve the correct offer and reject the outdated one.' });
  REQ.forEach(({ cat, en }) => {
    if (!c.findings.some((f) => f.cat === cat && f.status !== 'rejected' && f.type !== 'unknown')) add0({ cat, type: 'unknown', text: en, ev: 'No provided source mentions this.' });
  });
  return n;
}
