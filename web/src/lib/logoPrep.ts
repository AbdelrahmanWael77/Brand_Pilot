/* Logo images → stored PNGs, measured in the browser. Ported from public/index.html 2656–2673: transparency kept,
   proportions kept, an SVG drawn with its longest side at 1024 px, a bitmap never enlarged, halved until it is under
   500 KB (never under 128 px); then the mean luminance of the visible pixels → tone, under 2 % transparent → box. */
import { LOGO_BYTES, LOGO_MIN_PX, LOGO_SVG_PX, logoOk } from './brand.ts';

export const dataBytes = (d: string) => { const i = String(d).indexOf(','); return i < 0 ? 0 : Math.floor((d.length - i - 1) * 3 / 4) - (d.endsWith('==') ? 2 : d.endsWith('=') ? 1 : 0); };
/** The old page's FNV-1a hash: the key of a logo version found on a website. */
export const hsh = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); };

export type LogoWhy = 'svg_size' | 'load' | 'canvas' | 'small' | 'type';
export class LogoErr extends Error { k: LogoWhy; constructor(k: LogoWhy) { super(k); this.k = k; } }
export const LOGO_WHY: Record<LogoWhy, [string, string]> = {
  svg_size: ['an SVG logo without a width, height or viewBox cannot be drawn at a known size', 'شعار SVG بلا عرض أو ارتفاع أو viewBox لا يمكن رسمه بمقاس معروف'],
  load: ['the image could not be opened', 'تعذّر فتح الصورة'],
  canvas: ['the browser did not allow the image to be converted', 'لم يسمح المتصفح بتحويل الصورة'],
  small: ['it cannot be made smaller than 500 KB without going under 128 px', 'لا يمكن تصغيره تحت 500 ك.ب دون النزول عن 128 بكسل'],
  type: ['the file is not a PNG, JPEG, WebP, SVG or GIF image', 'الملف ليس صورة PNG أو JPEG أو WebP أو SVG أو GIF'],
};
export const logoWhy = (e: unknown): [string, string] => LOGO_WHY[(e as LogoErr)?.k] || LOGO_WHY.load;

const imgLoad = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('load')); im.src = src; });

export async function logoPng(d: string): Promise<string> {
  if (!logoOk(d)) throw new LogoErr('type');
  if (/^data:image\/png;/.test(d) && dataBytes(d) <= LOGO_BYTES) { await imgLoad(d).catch(() => { throw new LogoErr('load'); }); return d; }
  let w = 0, h = 0;
  const svg = /^data:image\/svg\+xml;/.test(d);
  if (svg) {
    let t: string;
    try { t = atob(d.slice(d.indexOf(',') + 1)); } catch { throw new LogoErr('load'); }
    const tag = (/<svg\b[^>]*>/i.exec(t) || [''])[0];
    const num = (n: string) => { const m = new RegExp('\\s' + n + '\\s*=\\s*["\']\\s*([\\d.]+)\\s*(px)?\\s*["\']', 'i').exec(tag); return m ? +m[1] : 0; };
    const vb = /\sviewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(tag);
    let sw = num('width'), sh = num('height');
    if (!(sw > 0 && sh > 0)) { if (vb && +vb[1] > 0 && +vb[2] > 0) { sw = +vb[1]; sh = +vb[2]; } else throw new LogoErr('svg_size'); }
    const k = LOGO_SVG_PX / Math.max(sw, sh);
    w = Math.max(1, Math.round(sw * k)); h = Math.max(1, Math.round(sh * k));
  }
  const im = await imgLoad(d).catch(() => { throw new LogoErr('load'); });
  if (!svg) { w = im.naturalWidth; h = im.naturalHeight; if (!(w > 0 && h > 0)) throw new LogoErr('load'); }
  for (;;) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    let out: string;
    try { cv.getContext('2d')!.drawImage(im, 0, 0, w, h); out = cv.toDataURL('image/png'); } catch { throw new LogoErr('canvas'); }
    if (!/^data:image\/png;/.test(out)) throw new LogoErr('canvas');
    if (dataBytes(out) <= LOGO_BYTES) return out;
    if (Math.max(w, h) / 2 < LOGO_MIN_PX) throw new LogoErr('small');
    w = Math.max(1, Math.round(w / 2)); h = Math.max(1, Math.round(h / 2));
  }
}

export type LogoMeas = { lum: number | null; tone: 'light' | 'dark' | null; box: boolean };
export async function logoTone(d: string): Promise<LogoMeas> {
  try {
    const im = await imgLoad(d), nw = im.naturalWidth || 64, nh = im.naturalHeight || 64, k = Math.min(1, 64 / Math.max(nw, nh));
    const w = Math.max(1, Math.round(nw * k)), h = Math.max(1, Math.round(nh * k)), cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const x = cv.getContext('2d')!;
    x.drawImage(im, 0, 0, w, h);
    const p = x.getImageData(0, 0, w, h).data, lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
    let s = 0, n = 0, tr = 0;
    for (let i = 0; i < p.length; i += 4) { if (p[i + 3] > 32) { s += 0.2126 * lin(p[i]) + 0.7152 * lin(p[i + 1]) + 0.0722 * lin(p[i + 2]); n++; } else tr++; }
    if (!n) return { lum: null, tone: null, box: false };
    const l = s / n;
    return { lum: +l.toFixed(4), tone: l > 0.5 ? 'light' : 'dark', box: tr / (p.length / 4) < 0.02 };
  } catch {
    return { lum: null, tone: null, box: false };
  }
}

export const logoPrep = async (d: string) => { const png = await logoPng(d); return { png, meas: await logoTone(png) }; };

/** A File as a data URL. */
export const readDataUrl = (file: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(file); });
