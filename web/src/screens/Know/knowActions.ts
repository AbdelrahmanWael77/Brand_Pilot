/* The Company info actions, as functions on a company copy (run inside useApp().updateCompany). Each returns the
   old page's message as [English, Arabic] (shown as a toast) or null. Ported from public/index.html 5116–5139, 5541. */
import { brandOk, BRAND_ERR } from '../../lib/brand.ts';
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
