/* Website pages as sources, ported from public/index.html (pgKey 4975, pgPath 4976, siteHave 4977, siteErr 4978,
   siteAdd 4984, siteGoTxt 4985, brandNote 2729). Pure apart from siteAdd, which adds a source to the company. */
import type { Company } from '../state/company.ts';
import { addText } from './sources.ts';
import { htmlToText } from './text.ts';

type L = (en: string, ar?: string) => string;

/** One page = host without www + path without trailing slash + query: two addresses of one page match. */
export function pgKey(u: string): string {
  try { const x = new URL(u); return x.host.toLowerCase().replace(/^www\./, '') + (x.pathname.replace(/\/+$/, '') || '/') + x.search; } catch { return ''; }
}
export function pgPath(u: string): string {
  try { const x = new URL(u); let p = x.pathname + x.search; try { p = decodeURIComponent(p); } catch { /* keep */ } return p; } catch { return u; }
}
/** The pages already read as sources. */
export function siteHave(c: Company): Set<string> {
  const h = new Set<string>();
  c.sources.forEach((s) => {
    if (s.kind !== 'website') return;
    const t = String(s.title || ''), i = t.lastIndexOf(' — '), k = pgKey(String(s.url || (i >= 0 ? t.slice(i + 3) : '')));
    if (k) h.add(k);
  });
  return h;
}

export function siteErr(code: string | undefined, L: L): string {
  const M: Record<string, [string, string]> = {
    blocked_host: ['This address is not a public website, so it was not read.', 'هذا العنوان ليس موقعاً عاماً، لذلك لم يُقرأ.'],
    invalid_url: ['This is not a valid web address.', 'هذا ليس عنوان موقع صحيحاً.'],
    timeout: ['The site took too long to answer.', 'استغرق الموقع وقتاً طويلاً للرد.'],
    too_large: ['The page is larger than 1 MB, so it was not read.', 'الصفحة أكبر من 1 ميغابايت، لذلك لم تُقرأ.'],
    unsupported_type: ['The address did not return a web page (HTML or text).', 'العنوان لم يُرجع صفحة ويب (HTML أو نص).'],
    too_many_attempts: ['Too many website reads. Try again in a few minutes.', 'محاولات قراءة كثيرة. حاول مجدداً بعد بضع دقائق.'],
    network: ['Cannot reach the BrandPilot server.', 'تعذّر الاتصال بخادم BrandPilot.'],
  };
  const m = M[String(code)] || ['The page could not be read.', 'تعذّرت قراءة الصفحة.'];
  return L(m[0], m[1]);
}

/** One read page → its own website source ("Title — url"). False when no readable text came back
 *  (a page that holds only its <title>, built by scripts, counts as empty). */
export function siteAdd(c: Company, r: { url: string; title?: string; text?: string }, label: string | undefined, L: L): false | { title: string; cut: boolean } {
  const t = String(r.text || '');
  const plain = /<\w+[^>]*>/.test(t) ? htmlToText(t.replace(/<head[\s>][\s\S]*?<\/head>/i, ' ').replace(/<title[\s>][\s\S]*?<\/title>/gi, ' ')) : t;
  if (!plain.trim()) return false;
  const dec = (x: unknown) => String(x || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
  const a = addText(c, dec(r.title || label || L('Website', 'الموقع')) + ' — ' + r.url, 'website', t);
  if (!a.ok) return false;
  a.source.url = r.url;
  return { title: String(a.source.title), cut: a.cut };
}

export const siteGoTxt = (n: number, L: L) => (n ? L(`Read ${n} page(s)`, n === 1 ? 'اقرأ صفحة واحدة' : `اقرأ ${n} صفحات`) : L('Tick at least one page', 'حدّد صفحة واحدة على الأقل'));

/** A note from the website brand scan, in words (brandNote). */
export function brandNote(n: { code: string; count?: number } | null | undefined, L: L): string {
  if (!n) return '';
  const k = n.count;
  const M: Record<string, string> = {
    stylesheet_failed: L('A style sheet of the website could not be read, so some colours may be missing.', 'تعذّرت قراءة ملف تنسيق من الموقع، لذا قد تنقص بعض الألوان.'),
    stylesheets_skipped: L(`${k || 'Some'} more style sheet(s) were not read (the limit is 5 per website).`, `لم تُقرأ ${k || 'بعض'} ملفات تنسيق إضافية (الحد 5 لكل موقع).`),
    logo_failed: L('A logo image could not be downloaded.', 'تعذّر تنزيل صورة شعار.'),
    logo_share_image: L('The image used as the logo may be a share image, not the logo.', 'قد تكون الصورة المستخدمة كشعار صورة مشاركة وليست الشعار.'),
    logos_more: L(`${k || 'More'} more logo image(s) were found but not read (at most 4 versions are kept).`, `وُجدت ${k || 'بعض'} صور شعار إضافية لم تُقرأ (تُحفظ 4 نسخ على الأكثر).`),
    logo_inline_skipped: L('A logo drawn in the page was not used because it contains something that is not a plain image.', 'لم يُستخدم شعار مرسوم في الصفحة لأنه يحتوي على شيء غير الصورة البسيطة.'),
    no_logo: L('No usable logo was found on the website, so only colours and font were proposed.', 'لم يُعثر على شعار صالح في الموقع، لذلك اقتُرحت الألوان والخط فقط.'),
    no_colors: L('No brand colours were found on the website.', 'لم يُعثر على ألوان للعلامة في الموقع.'),
    no_fonts: L('No font was found on the website.', 'لم يُعثر على خط في الموقع.'),
  };
  return M[n.code] || '';
}
