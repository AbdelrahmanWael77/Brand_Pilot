/* Campaign results and the learning log, ported from public/index.html 2806–2823 (campResult, VERD, campAdvice,
   learn). Text goes through L; numbers use the old page's fmt / pc (arab = Arabic-Indic digits chosen).
   Golden-tested (golden/results.json). */
import type { Company } from '../state/company.ts';
import { log } from './knowledge.ts';
import { cur } from './sources.ts';
import { fmt, groupBy, pc as pc0, sum } from './format.ts';
import { agg, brk, leadBrk, tracked, type Agg, type Brk, type LeadBrk } from './metrics.ts';

type L = (en: string, ar?: string) => string;
export type Camp = { id: string; slug: string; name: string; assets?: unknown[]; [k: string]: unknown };
export type Verdict = 'continue' | 'adjust' | 'rework' | 'insufficient';
export type CampResult = {
  a: Agg; b: Agg; er: number | null; br: number | null; qr: number | null; bq: number | null; v: Verdict;
  dv: Brk[]; lang: { n: string; er: number; cr: number; c: number }[]; src: LeadBrk[]; ch: Brk[]; cpl: number | null; cpq: number | null;
};

export function campResult(c: Company, camp: Camp): CampResult | null {
  const a = agg(c, null, (r) => r.campaign === camp.slug), b = agg(c, null, (r) => !r.campaign);
  if (!a.g.length && !a.l.length && !a.me.length) return null;
  const tr = tracked(c);
  const er = tr && a.sessions ? a.enq / a.sessions : null, br = tr && b.sessions ? b.enq / b.sessions : null;
  const qr = a.leads ? a.qual / a.leads : null, bq = b.leads ? b.qual / b.leads : null;
  let v: Verdict = 'insufficient';
  if (a.sessions >= 200 || a.leads >= 10) {
    if (er != null && br) v = er >= br ? 'continue' : er >= br * 0.6 ? 'adjust' : 'rework';
    else if (qr != null && bq != null) v = qr >= bq ? 'continue' : 'adjust';
  }
  const dv = brk(a.g, 'device', 'sessions', 'enquiries');
  const lang = Object.entries(groupBy(a.me, 'language')).map(([n, rs]) => ({ n, er: sum(rs, 'engagements') / Math.max(1, sum(rs, 'reach')), cr: sum(rs, 'link_clicks') / Math.max(1, sum(rs, 'reach')), c: rs.length }));
  return { a, b, er, br, qr, bq, v, dv, lang, src: leadBrk(a.l, 'source'), ch: brk(a.g, 'channel', 'sessions', 'enquiries'), cpl: a.spend && a.leads ? a.spend / a.leads : null, cpq: a.spend && a.qual ? a.spend / a.qual : null };
}

/** Verdict label and badge class. */
export const VERD = (v: Verdict, L: L): [string, string] => (({
  continue: [L('Continue', 'استمر'), 'b-ok'], adjust: [L('Adjust', 'عدّل'), 'b-hyp'],
  rework: [L('Rework or stop', 'أعد البناء أو أوقف'), 'b-bad'], insufficient: [L('Not enough data', 'بيانات غير كافية'), 'b-unk'],
}) as Record<Verdict, [string, string]>)[v];

const curA = (c: Company) => ({ EGP: 'ج.م', SAR: 'ر.س', AED: 'د.إ' } as Record<string, string>)[cur(c)] || cur(c);

export type Advice = { t: string; e: string; m: string };

export function campAdvice(c: Company, camp: Camp, R: CampResult, L: L, arab = false): Advice[] {
  void camp;
  const f = (n: number | null) => fmt(n, arab), pc = (a: number, b: number, d?: number) => pc0(a, b, d, arab);
  const out: Advice[] = [], tr = R.er != null;
  if (tr) {
    const mo = R.dv.find((x) => x.n === 'mobile'), de = R.dv.find((x) => x.n === 'desktop');
    if (mo && de && mo.a >= 100 && mo.r < de.r * 0.6) out.push({ t: L('Fix the mobile enquiry path on the campaign landing page', 'أصلح مسار الاستفسار على الموبايل في صفحة الحملة'), e: L(`Mobile: ${f(mo.a)} visits, ${pc(mo.b, mo.a, 2)} enquiry rate. Desktop: ${pc(de.b, de.a, 2)}.`, `الموبايل: ${f(mo.a)} زيارة ومعدل استفسار ${pc(mo.b, mo.a, 2)}. الكمبيوتر: ${pc(de.b, de.a, 2)}.`), m: L('Mobile enquiry rate on the landing page', 'معدل استفسار الموبايل في صفحة الحملة') });
  } else if (R.a.sessions) out.push({ t: L('Add enquiry tracking to the landing page before spending more', 'أضف تتبع الاستفسارات لصفحة الحملة قبل إنفاق المزيد'), e: L(`${f(R.a.sessions)} campaign visits and 0 enquiry events: the page cannot be evaluated.`, `${f(R.a.sessions)} زيارة للحملة و0 حدث استفسار: لا يمكن تقييم الصفحة.`), m: L('Enquiry events recorded', 'أحداث الاستفسار المسجلة') });
  const s = R.src.filter((x) => x.c >= 5).sort((a, b) => b.r - a.r);
  if (s.length > 1 && s[0].r > s[s.length - 1].r * 1.4) {
    const hi = s[0], lo = s[s.length - 1];
    out.push({ t: L(`Shift effort toward ${hi.n}; tighten targeting on ${lo.n}`, `حوّل الجهد نحو ${hi.n} وضيّق الاستهداف على ${lo.n}`), e: L(`${hi.n}: ${pc(hi.q, hi.c, 0)} qualified of ${hi.c} leads. ${lo.n}: ${pc(lo.q, lo.c, 0)} of ${lo.c}. Small samples — treat as a direction to test.`, `${hi.n}: ${pc(hi.q, hi.c, 0)} مؤهلون من ${hi.c}. ${lo.n}: ${pc(lo.q, lo.c, 0)} من ${lo.c}. عينات صغيرة — اعتبرها اتجاهاً للاختبار.`), m: L('Qualified share by source', 'نسبة المؤهلين حسب المصدر') });
  }
  const la = R.lang.find((x) => x.n === 'ar'), le = R.lang.find((x) => x.n === 'en');
  if (la && le && la.c >= 3 && le.c >= 3 && Math.max(la.cr, le.cr) / Math.max(1e-9, Math.min(la.cr, le.cr)) > 1.15) {
    const hi = la.cr > le.cr;
    out.push({ t: hi ? L('Lead with the Arabic creative', 'اجعل التصميم العربي في المقدمة') : L('Lead with the English creative', 'اجعل التصميم الإنجليزي في المقدمة'), e: L(`Link clicks per reach — Arabic ${pc(la.cr, 1, 2)} (${la.c} posts), English ${pc(le.cr, 1, 2)} (${le.c} posts).`, `النقرات لكل وصول — العربية ${pc(la.cr, 1, 2)} (${la.c} منشور)، الإنجليزية ${pc(le.cr, 1, 2)} (${le.c} منشور).`), m: L('Link clicks ÷ reach by language', 'النقرات ÷ الوصول حسب اللغة') });
  }
  if (R.cpq) out.push({ t: L('Track cost per qualified lead, not cost per lead', 'تابع تكلفة العميل المؤهل لا تكلفة العميل المحتمل'), e: L(`Spend ${f(R.a.spend)} ${cur(c)} ÷ ${R.a.leads} leads = ${f(R.cpl)} ${cur(c)} per lead; ÷ ${R.a.qual} qualified = ${f(R.cpq)} ${cur(c)} per qualified lead. Attribution is by campaign tag, so organic and paid are mixed.`, `الإنفاق ${f(R.a.spend)} ${curA(c)} ÷ ${R.a.leads} عميل = ${f(R.cpl)} ${curA(c)} للعميل؛ ÷ ${R.a.qual} مؤهل = ${f(R.cpq)} ${curA(c)} للمؤهل. النسبة حسب وسم الحملة، فالعضوي والمدفوع مختلطان.`), m: L('Spend ÷ qualified leads', 'الإنفاق ÷ المؤهلون') });
  return out;
}

/** Records each campaign's result in c.learn once per distinct result (slug + sig). */
export function learn(c: Company, L: L, arab = false): void {
  const pc = (a: number | null, b: number, d?: number) => pc0(a as number, b, d, arab);
  (c.campaigns as Camp[]).forEach((camp) => {
    const R = campResult(c, camp);
    if (!R) return;
    const sig = R.a.sessions + '|' + R.a.leads + '|' + R.a.me.length;
    if ((c.learn as { slug?: string; sig?: string }[]).some((x) => x.slug === camp.slug && x.sig === sig)) return;
    const ev = [R.er != null ? `Campaign enquiry rate ${pc(R.er, 1, 2)} vs non-campaign ${pc(R.br, 1, 2)}` : 'Website enquiry rate not measurable (no key events)', R.qr != null ? `Qualified share ${pc(R.qr, 1, 0)} of ${R.a.leads} campaign leads vs ${pc(R.bq, 1, 0)} for other leads` : 'No campaign leads imported'];
    const evA = [R.er != null ? `معدل استفسار الحملة ${pc(R.er, 1, 2)} مقابل ${pc(R.br, 1, 2)} لغير الحملة` : 'معدل استفسار الموقع غير قابل للقياس (لا أحداث)', R.qr != null ? `نسبة المؤهلين ${pc(R.qr, 1, 0)} من ${R.a.leads} عميل للحملة مقابل ${pc(R.bq, 1, 0)} للبقية` : 'لا يوجد عملاء للحملة'];
    c.learn.unshift({ at: Date.now(), slug: camp.slug, name: camp.name, sig, v: R.v, ev, evA, adv: campAdvice(c, camp, R, L, arab).map((x) => x.t) });
    log(c, 'learn', `Evaluated “${camp.name}” against imported results`, `تم تقييم «${camp.name}» مقابل النتائج المستوردة`);
  });
}
