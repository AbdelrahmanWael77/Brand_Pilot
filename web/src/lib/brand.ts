/* Brand identity and logo logic, ported from public/index.html (2649–2768). Golden-tested against the old page. */
import type { Company, Finding, Logo, Media } from '../state/company.ts';
import { decEnt } from './text.ts';

const uid = (p: string) => p + Math.random().toString(36).slice(2, 9);
const today = () => new Date().toISOString().slice(0, 10);

export const BRAND_DEF = ['#1D4ED8', '#4338CA', '#0F172A', '#FFFFFF', '#38BDF8'];
export const HEX6 = /^#[0-9A-F]{6}$/i;
const LOGO_OK = /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
export const LOGO_MAX = 4, LOGO_BYTES = 500000, LOGO_SVG_PX = 1024, LOGO_MIN_PX = 128;

export const logoOk = (d: unknown): boolean => typeof d === 'string' && d.length < 700000 && LOGO_OK.test(d);
/** Creative assets: media that are not logos and not library entries. */
export const mediaOf = (c: Company): Media[] => c.media.filter((m) => !m.logo && !m.lib);

/** The logo versions in use (at most 4). Migrates an old single `brand.logo`, drops versions whose image is gone,
 *  and keeps `brand.logo` = the first version. Idempotent; it changes `c.brand`. */
export function brandLogos(c: Company): Logo[] {
  const b = c.brand;
  if (!Array.isArray(b.logos)) b.logos = b.logo ? [{ id: b.logo, use: 'auto', from: (b.from || {}).logo || null }] : [];
  b.logos = b.logos.filter((v) => v && c.media.some((m) => m.id === v.id && m.logo)).slice(0, LOGO_MAX);
  b.logo = b.logos.length ? b.logos[0].id : null;
  return b.logos;
}

/** A logo version's measurements and use: the version's own values win over its media entry's. */
export const lmeta = (c: Company, id: string) => {
  const v = (c.brand.logos || []).find((x) => x.id === id), m = (c.media.find((x) => x.id === id) || {}) as Record<string, unknown>;
  const g = (k: string) => (v && (v as Record<string, unknown>)[k] !== undefined ? (v as Record<string, unknown>)[k] : m[k]);
  return { lum: g('lum'), tone: g('tone'), box: !!g('box'), use: (v && v.use) || 'auto' };
};

/** A media entry is still referenced: a logo version, the brand logo, a campaign brief or a finding. */
export const logoUsed = (c: Company, id: string): boolean =>
  (c.brand.logos || []).some((v) => v.id === id) || c.brand.logo === id
  || c.campaigns.some((k) => { const br = (k as { brief?: { logo?: string; logos?: string[] } }).brief; return !!br && (br.logo === id || (br.logos || []).includes(id)); })
  || c.findings.some((x) => x.logo === id);

const SERIF = /georgia|times|garamond|playfair|merriweather|lora\b|cambria|baskerville|palatino|book antiqua|serif$|noto serif|source serif|pt serif|crimson|bitter|slab|cormorant|abril|amiri|scheherazade|naskh|lateef|aref|droid arabic naskh/i;
const ROUND = /rounded|trebuchet|nunito|quicksand|comfortaa|varela|fredoka|baloo|dosis|rubik|mulish|manrope/i;

/** The design style a font family maps to, and whether it is a known family. */
export function brandFont(fam: unknown): { key: 'sans' | 'serif' | 'round'; match: boolean } {
  const n = String(fam || '').trim();
  if (!n) return { key: 'sans', match: false };
  if (/sans/i.test(n) && !/serif$/i.test(n.replace(/sans/gi, ''))) return { key: 'sans', match: true };
  if (ROUND.test(n)) return { key: 'round', match: true };
  if (SERIF.test(n) && !/sans/i.test(n)) return { key: 'serif', match: true };
  return { key: 'sans', match: /inter|helvetica|arial|roboto|open sans|lato|montserrat|segoe|poppins|verdana|tahoma|calibri|cairo|tajawal|almarai|ibm plex|work sans|dm sans|plus jakarta|noto sans/i.test(n) };
}
export const FONT_LBL: Record<'sans' | 'serif' | 'round', [string, string]> = {
  sans: ['Modern sans', 'حديث بلا زوائد'],
  serif: ['Editorial serif', 'تحريري بزوائد'],
  round: ['Friendly rounded', 'ودود مستدير'],
};

/** Puts an approved website brand finding into the brand in use. */
export function applyBrand(c: Company, f: Finding): void {
  const b = c.brand;
  b.from = Object.assign({}, b.from);
  if (f.brandKind === 'colors') {
    const col = (f.colors || []).filter((h) => HEX6.test(h));
    b.colors = [col[0] || BRAND_DEF[0], col[1] || BRAND_DEF[1], HEX6.test(f.ink || '') ? f.ink! : BRAND_DEF[2], HEX6.test(f.surface || '') ? f.surface! : BRAND_DEF[3], col[2] || BRAND_DEF[4]].map((h) => h.toUpperCase());
    b.from.colors = f.id;
  } else if (f.brandKind === 'font') {
    b.font = f.font;
    b.from.font = f.id;
  } else if (f.brandKind === 'logo') {
    const lg = brandLogos(c), v = lg.find((x) => x.from === f.id), me: Partial<Logo> = {};
    (['lum', 'tone', 'box'] as const).forEach((k) => { if (f[k] !== undefined) (me as Record<string, unknown>)[k] = f[k]; });
    if (v) Object.assign(v, { id: f.logo }, me);
    else if (!lg.some((x) => x.id === f.logo) && lg.length < LOGO_MAX) lg.push(Object.assign({ id: f.logo as string, use: 'auto' as const, from: f.id }, me));
    brandLogos(c);
    b.from.logo = b.logos?.[0]?.from || null;
  }
}

/** Why a website brand finding cannot be approved (the old toasts), keyed for brandOk. */
export const BRAND_ERR = {
  colors_empty: ['Keep at least one brand colour, or reject this finding.', 'أبقِ على لون واحد على الأقل، أو ارفض هذه النتيجة.'],
  logo_missing: ['The logo image is no longer stored. Read the website again to get it back.', 'صورة الشعار لم تعد محفوظة. اقرأ الموقع مجدداً لاستعادتها.'],
  logo_full: ['A company keeps at most 4 logo versions. Remove one in Brand identity in use first.', 'تحتفظ الشركة بأربع نسخ من الشعار على الأكثر. احذف واحدة من «هوية العلامة المستخدمة» أولاً.'],
} satisfies Record<string, [string, string]>;
export type BrandErr = keyof typeof BRAND_ERR;

/** null when the finding can be approved, else the reason (see BRAND_ERR). Non-brand findings are always ok. */
export function brandOk(c: Company, f: Finding): BrandErr | null {
  if (f.web !== 'brand') return null;
  if (f.brandKind === 'colors' && !(f.colors || []).length) return 'colors_empty';
  if (f.brandKind === 'logo') {
    const m = c.media.find((x) => x.id === f.logo);
    if (!m || !logoOk(m.data)) return 'logo_missing';
    const lg = brandLogos(c);
    if (!lg.some((x) => x.from === f.id || x.id === f.logo) && lg.length >= LOGO_MAX) return 'logo_full';
  }
  return null;
}

export const brandTxt = (f: Finding): void => { f.text = 'Brand colours: ' + ((f.colors || []).length ? (f.colors || []).join(', ') : '—'); };

/** The finding is the one the brand currently uses. */
export const bInUse = (c: Company, f: Finding): boolean =>
  f.brandKind === 'logo' ? brandLogos(c).some((v) => v.from === f.id) : ((c.brand.from || {}) as Record<string, unknown>)[f.brandKind as string] === f.id;

/** After an edit of a brand finding: colours text, a "set by you" evidence entry for a new hex, edited; an approved
 *  finding in use is applied again. (The old bTouch also re-rendered; the React screen re-renders by itself.) */
export function bTouch(c: Company, f: Finding, hex?: string): void {
  if (f.brandKind === 'colors') brandTxt(f);
  if (hex && !(f.evs || []).some((e) => e.hex === hex)) (f.evs = f.evs || []).push({ hex, from: 'set by you' });
  f.edited = true;
  if (f.status === 'approved' && bInUse(c, f)) { applyBrand(c, f); c.kdirty = true; }
}

/** meas: lum / tone null = could not be measured (drawn in a white box); undefined = not measured yet. */
export type LogoPng = { key: string; png: string; url?: string; from?: string; hint?: string | null; recoloured?: boolean; meas?: { lum?: number | null; tone?: string | null; box?: boolean } };
export type WebsiteBrandResult = {
  url?: string;
  colors?: { hex: string; uses?: number; from?: string }[];
  neutrals?: { hex: string; uses?: number; role?: string; from?: string }[];
  fonts?: { family: string; role?: string; from?: string }[];
  logosPng?: LogoPng[];
  notes?: { code: string; count?: number }[];
};

/** The website brand scan's result → pending brand findings (colours, font, one per logo version) and logo media.
 *  Replaces pending non-logo brand findings; never re-proposes an approved value. Returns how many were added. */
export function brandAdd(c: Company, r: WebsiteBrandResult, u: string): number {
  c.findings = c.findings.filter((f) => !(f.web === 'brand' && f.status === 'pending' && f.brandKind !== 'logo'));
  const okey = (x: Finding) => (x.orig != null ? x.orig : x.brandKind === 'colors' ? JSON.stringify([x.colors, x.ink || '']) : x.brandKind === 'font' ? x.font : x.logoUrl);
  const anyF = (k: string, v: unknown) => c.findings.some((x) => x.web === 'brand' && x.brandKind === k && x.status === 'approved' && okey(x) === v);
  const mk = (o: Partial<Finding>) => {
    c.findings.push(Object.assign({ id: uid('f'), cat: 'brandid', status: 'pending', date: today(), type: 'fact', needs: true, isNew: false, src: null, ev: '', web: 'brand', pageUrl: String(r.url || u || '').slice(0, 300) }, o) as Finding);
    return 1;
  };
  let n = 0;
  const cols = (Array.isArray(r.colors) ? r.colors : []).filter((x) => x && HEX6.test(x.hex)).slice(0, 8);
  const neu = (Array.isArray(r.neutrals) ? r.neutrals : []).filter((x) => x && HEX6.test(x.hex));
  const ink = neu.find((x) => x.role === 'ink'), sur = neu.find((x) => x.role === 'surface'), hx = cols.map((x) => x.hex.toUpperCase());
  const ck = JSON.stringify([hx, ink ? ink.hex.toUpperCase() : '']);
  if (hx.length && !anyF('colors', ck)) {
    n += mk({
      brandKind: 'colors', orig: ck, text: 'Brand colours: ' + hx.join(', '), colors: hx,
      ink: ink ? ink.hex.toUpperCase() : '', surface: sur ? sur.hex.toUpperCase() : '',
      evs: cols.concat(ink ? [ink] : [], sur ? [sur] : []).map((x) => ({ hex: x.hex.toUpperCase(), from: String(x.from || '').slice(0, 120) })),
      ev: cols.map((x) => x.hex.toUpperCase() + ' — ' + String(x.from || '')).join('; ').slice(0, 400),
    });
  }
  const fonts = (Array.isArray(r.fonts) ? r.fonts : []).filter((x) => x && typeof x.family === 'string' && x.family.trim());
  const ft = fonts.find((x) => x.role === 'body') || fonts[0];
  if (ft && !anyF('font', ft.family.trim().slice(0, 80))) {
    const fam = ft.family.trim().slice(0, 80);
    n += mk({ brandKind: 'font', orig: fam, font: fam, text: 'Brand font: ' + fam, ev: String(ft.from || '').slice(0, 200) });
  }
  /* One finding per logo version; a version approved, rejected or already pending is not proposed again. */
  (Array.isArray(r.logosPng) ? r.logosPng : []).forEach((lg) => {
    const key = 'lg:' + lg.key, url = String(lg.url || '').slice(0, 500);
    const matches = c.findings.find((x) => {
      if (x.web !== 'brand' || x.brandKind !== 'logo') return false;
      const media = c.media.find((m) => m.id === x.logo);
      return x.orig === key || media?.data === lg.png || (!media && !!url && !lg.recoloured && !String(x.orig || '').startsWith('lg:') && (x.orig === url || x.logoUrl === url));
    });
    if (matches && c.media.some((m) => m.id === matches.logo)) return;
    const me = lg.meas || {}, m: Media = Object.assign({ id: (matches?.logo as string) || uid('m'), name: 'Logo from website', data: lg.png, logo: true }, me);
    c.media.push(m);
    if (matches) { Object.assign(matches, me, { logo: m.id, orig: key }); return; }
    n += mk({
      brandKind: 'logo', orig: key, logo: m.id, logoUrl: url, share: lg.from === 'og:image', hint: lg.hint || null, recoloured: !!lg.recoloured,
      lum: me.lum, tone: me.tone, box: !!me.box,
      text: 'Logo: ' + (url ? url.slice(0, 160) : String(lg.from || 'inline svg').slice(0, 120)) + (lg.recoloured ? ' (' + (me.tone === 'light' ? 'light' : 'dark') + ' version, colour chosen by BrandPilot)' : ''),
      ev: String(lg.from || '') + (url ? ' — ' + url.slice(0, 300) : ''),
    });
  });
  return n;
}

/** Companies saved before HTML codes were decoded: clean finding texts, quotes and source texts. */
export function deEntCo(c: Company): void {
  const has = (v: unknown) => typeof v === 'string' && /&(#\d{1,7}|#x[0-9a-f]{1,6}|[a-z]{2,8});/i.test(v);
  (c.findings || []).forEach((f) => { if (!f) return; if (has(f.text)) f.text = decEnt(f.text); if (has(f.ev)) f.ev = decEnt(f.ev); });
  (c.sources || []).forEach((x) => { if (x && has(x.text)) x.text = decEnt(x.text); });
}
