/* The Company info actions, as functions on a company copy (run inside useApp().updateCompany). Each returns the
   old page's message as [English, Arabic] (shown as a toast) or null. Ported from public/index.html 5116–5139, 5541. */
import { applyBrand, bTouch, brandLogos, brandOk, BRAND_ERR, HEX6, logoUsed } from '../../lib/brand.ts';
import { CATS } from '../../../../shared/categories.ts';
import { isAr } from '../../lib/text.ts';
import { approveF, confOpts, kScope, postThemes, publishK, supF, THEME_MAX, themeKey } from '../../lib/knowledge.ts';
import type { Company } from '../../state/company.ts';

export type Msg = { text: [string, string]; kind: '' | 'ok' | 'err' } | null;
const today = () => new Date().toISOString().slice(0, 10);
const uid = (p: string) => p + Math.random().toString(36).slice(2, 9);
const find = (c: Company, id: string) => c.findings.find((x) => x.id === id);

export function kApprove(c: Company, id: string): Msg {
  const f = find(c, id);
  if (!f) return null;
  const why = brandOk(c, f);
  if (why) return { text: BRAND_ERR[why], kind: 'err' };
  approveF(c, f);
  return null;
}

export function kReject(c: Company, id: string): Msg {
  const f = find(c, id);
  if (!f) return null;
  f.dec = 'r';
  f.status = 'rejected';
  f.primary = false;
  c.kdirty = true;
  return null;
}

export function kUnreject(c: Company, id: string): Msg {
  const f = find(c, id);
  if (!f || f.status !== 'rejected') return null;
  f.dec = 'p';
  f.status = 'pending';
  c.kdirty = true;
  return { text: ['Back in review.', 'عادت إلى المراجعة.'], kind: 'ok' };
}

export function kAnswer(c: Company, id: string, answer: string): Msg {
  const f = find(c, id);
  if (!f || !answer.trim()) return null;
  f.ev = 'Answer to: ' + f.text;
  f.text = answer.trim();
  f.type = 'user';
  f.status = 'approved';
  f.date = today();
  c.kdirty = true;
  return null;
}

/** Bulk approval: mode `all` (every ready finding) or `plain` (source-stated only), optionally one category.
 *  Without a category the version is published. */
export function kGo(c: Company, mode: 'all' | 'plain', cat: string): Msg {
  const s = kScope(c, cat || undefined), list = mode === 'all' ? s.ready : s.plain;
  let n = 0, miss = 0;
  list.forEach((f) => { if (!brandOk(c, f)) { approveF(c, f); n++; } else miss++; });
  if (!cat && n) publishK(c);
  const left = mode === 'plain' && s.claims.length;
  const en = (cat ? `${n} approved. Publish the version when your review is done.` : `${n} approved and published as v${c.kver.length}.`)
    + (left ? ` ${s.claims.length} item(s) that need your decision stay pending.` : '')
    + (miss ? ` ${miss} could not be approved (see its card).` : '');
  const ar = (cat ? `تم اعتماد ${n}. انشر الإصدار عند انتهاء المراجعة.` : `تم اعتماد ${n} ونشرها كإصدار v${c.kver.length}.`)
    + (left ? ` بقيت ${s.claims.length} عنصراً يحتاج قرارك معلّقاً.` : '')
    + (miss ? ` تعذّر اعتماد ${miss} (راجع بطاقتها).` : '');
  return { text: [en, ar], kind: n ? 'ok' : '' };
}

/** Keeps one option of the trial conflict: approves it, rejects the others and closes the conflict. */
export function kKeep(c: Company, id: string): Msg {
  const o = confOpts(c), f = o.find((x) => x.id === id);
  if (!f) return null;
  approveF(c, f);
  o.forEach((x) => { if (x !== f) { x.status = 'rejected'; x.primary = false; } });
  c.findings.forEach((x) => { if (x.type === 'conflict' && x.status === 'pending') x.status = 'rejected'; });
  c.kdirty = true;
  return { text: ['Offer kept and approved; the other version was rejected and the conflict is closed.', 'تم الإبقاء على العرض واعتماده؛ رُفضت النسخة الأخرى وأُغلق التعارض.'], kind: 'ok' };
}

/** The bulk bar: confirm the selected plain facts (the others stay selected), dismiss all, or clear. Returns the new selection. */
export function kPickGo(c: Company, picked: string[], v: 'ok' | 'no' | 'x'): { msg: Msg; picked: string[] } {
  const P = picked.map((id) => find(c, id)).filter((f) => f && f.status === 'pending') as NonNullable<ReturnType<typeof find>>[];
  if (v === 'ok') {
    const ok = P.filter((f) => supF(f, c) && !brandOk(c, f)), sk = P.length - ok.length;
    ok.forEach((f) => approveF(c, f));
    return {
      picked: P.filter((f) => !ok.includes(f)).map((f) => f.id),
      msg: { text: sk ? [`${ok.length} confirmed. ${sk} still selected — they need your individual review.`, `تم تأكيد ${ok.length}. ${sk} ما زالت محددة — تحتاج مراجعتك الفردية.`] : [`${ok.length} confirmed.`, `تم تأكيد ${ok.length}.`], kind: 'ok' },
    };
  }
  if (v === 'no') {
    P.forEach((f) => { f.status = 'rejected'; f.primary = false; });
    if (P.length) c.kdirty = true;
    return { picked: [], msg: { text: [`${P.length} dismissed. You can restore them under “Dismissed”.`, `تم استبعاد ${P.length}. يمكنك استعادتها من «المستبعدة».`], kind: 'ok' } };
  }
  return { picked: [], msg: null };
}

/** A fact typed by a person: saved as confirmed, with the person as its source. Themes: short and not a duplicate. */
export function kAdd(c: Company, cat: string, text: string): Msg {
  const t = text.trim();
  if (!t) return null;
  if (cat === 'themes') {
    const n = t.replace(/\s+/g, ' ');
    if (n.length > THEME_MAX) return { text: [`A theme is a short name (at most ${THEME_MAX} characters).`, `الموضوع اسم قصير (${THEME_MAX} حرفاً على الأكثر).`], kind: 'err' };
    if (postThemes(c).some((x) => themeKey(x) === themeKey(n))) return { text: ['This theme is already in the list.', 'هذا الموضوع موجود في القائمة بالفعل.'], kind: 'err' };
  }
  c.findings.push({ id: uid('f'), cat, text: t, type: 'user', status: 'approved', date: today(), src: null, ev: 'Entered manually', needs: false });
  c.kdirty = true;
  return null;
}

export function kPublish(c: Company): Msg {
  publishK(c);
  return null;
}

/* ---- Editing a statement (findCard, 5129–5131, 5157) ---- */

export function kSave(c: Company, id: string, text: string, cat: string): Msg {
  const f = find(c, id);
  if (!f) return null;
  const t = text.trim();
  if (t && t !== f.text) { f.text = t; f.edited = true; c.kdirty = true; }
  if (cat && cat !== f.cat && CATS.some((x) => x.id === cat)) { f.cat = cat; if (cat !== 'ctas') f.primary = false; f.edited = true; c.kdirty = true; }
  return null;
}

/** The main call to action: one per language. */
export function kPrimary(c: Company, id: string): Msg {
  const f = find(c, id);
  if (!f) return null;
  c.findings.forEach((x) => { if (x.cat === 'ctas' && isAr(x.text) === isAr(f.text)) x.primary = false; });
  f.primary = true;
  c.kdirty = true;
  return null;
}

export function kReapprove(c: Company, id: string): Msg {
  const f = find(c, id);
  if (!f) return null;
  f.status = 'approved';
  f.dec = 'ra';
  c.kdirty = true;
  return { text: ['Re-approved for 12 months.', 'أُعيد اعتمادها لمدة 12 شهراً.'], kind: 'ok' };
}

/* ---- Website brand findings (brandBody editors, 5117–5126; brand kit 4023–4024) ---- */

const bf = (c: Company, id: string) => c.findings.find((x) => x.id === id && x.web === 'brand');

export function brandUp(c: Company, id: string, i: number): Msg {
  const f = bf(c, id);
  if (!f || !Array.isArray(f.colors) || !(i > 0 && i < f.colors.length)) return null;
  [f.colors[i - 1], f.colors[i]] = [f.colors[i], f.colors[i - 1]];
  bTouch(c, f);
  return null;
}

export function brandDrop(c: Company, id: string, k: number | 'ink' | 'surface'): Msg {
  const f = bf(c, id);
  if (!f || !Array.isArray(f.colors)) return null;
  if (k === 'ink' || k === 'surface') { f[k] = ''; bTouch(c, f); return null; }
  if (!(k >= 0 && k < f.colors.length)) return null;
  if (f.status === 'approved' && f.colors.length < 2) return { text: ['Keep at least one brand colour in an approved card.', 'أبقِ على لون واحد على الأقل في بطاقة معتمدة.'], kind: 'err' };
  f.colors.splice(k, 1);
  bTouch(c, f);
  return null;
}

export function brandHex(c: Company, id: string, k: number | 'ink' | 'surface', v: string): Msg {
  const f = bf(c, id), h = String(v).toUpperCase();
  if (!f || !HEX6.test(h)) return null;
  if (k === 'ink' || k === 'surface') f[k] = h;
  else if (k >= 0 && k < (f.colors || []).length) f.colors![k] = h;
  else return null;
  bTouch(c, f, h);
  return null;
}

export function brandAddCol(c: Company, id: string, v: string): Msg {
  const f = bf(c, id), h = String(v).toUpperCase();
  if (!f || !HEX6.test(h)) return null;
  f.colors = f.colors || [];
  if (f.colors.includes(h)) return { text: ['This colour is already in the list.', 'هذا اللون موجود بالفعل في القائمة.'], kind: '' };
  if (f.colors.length >= 12) return { text: ['At most 12 colours.', '12 لوناً على الأكثر.'], kind: 'err' };
  f.colors.push(h);
  bTouch(c, f, h);
  return null;
}

export function brandFontSave(c: Company, id: string, v: string): Msg {
  const f = bf(c, id);
  if (!f || f.brandKind !== 'font') return null;
  const n = String(v || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!n) return null;
  f.font = n;
  f.text = 'Brand font: ' + n;
  bTouch(c, f);
  return { text: ['Font saved.', 'تم حفظ الخط.'], kind: 'ok' };
}

export function brandUse(c: Company, id: string): Msg {
  const f = bf(c, id);
  if (!f || f.status !== 'approved') return null;
  const why = brandOk(c, f);
  if (why) return { text: BRAND_ERR[why], kind: 'err' };
  applyBrand(c, f);
  c.kdirty = true;
  return { text: ['In use again for new campaigns.', 'أصبحت مستخدمة مجدداً للحملات الجديدة.'], kind: 'ok' };
}

/** A logo image uploaded on a website logo finding, already converted (logoPrep). */
export function brandLogoSet(c: Company, id: string, fileName: string, png: string, meas: { lum: number | null; tone: string | null; box: boolean }): Msg {
  const f = bf(c, id);
  if (!f || f.brandKind !== 'logo') return null;
  const old = f.logo;
  const m = Object.assign({ id: uid('m'), name: fileName.replace(/\.[a-z0-9]+$/i, '') + '.png', data: png, logo: true }, meas) as Company['media'][number];
  c.media.push(m);
  f.logo = m.id;
  f.logoUrl = '';
  f.share = false;
  Object.assign(f, { lum: meas.lum, tone: meas.tone, box: meas.box, hint: null, recoloured: false });
  f.text = 'Logo: ' + fileName.slice(0, 120) + ' (uploaded by you)';
  bTouch(c, f);
  if (old && old !== m.id && !logoUsed(c, old)) c.media = c.media.filter((x) => x.id !== old);
  return null;
}

export function logoUse(c: Company, id: string, use: string): Msg {
  const x = brandLogos(c).find((y) => y.id === id);
  if (!x || !['auto', 'light', 'dark'].includes(use)) return null;
  x.use = use as 'auto' | 'light' | 'dark';
  return null;
}

/** Removes a logo version (after the person confirmed); its image goes when nothing else uses it. */
export function logoDel(c: Company, id: string): Msg {
  const lg = brandLogos(c), x = lg.find((y) => y.id === id);
  if (!x) return null;
  c.brand.logos = lg.filter((y) => y !== x);
  brandLogos(c);
  if (!logoUsed(c, x.id)) c.media = c.media.filter((m) => m.id !== x.id);
  c.brand.from = Object.assign({}, c.brand.from, { logo: c.brand.logos[0]?.from || null });
  return null;
}
