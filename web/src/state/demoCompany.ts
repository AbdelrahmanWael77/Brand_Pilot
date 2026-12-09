/* The FlowNest demo company (demo mode only): A.demoCo (public/index.html 5069) → loadDemo (5113) → demoReady
   (5011–5018). demoCamp (the demo campaign, 5019–5023) needs the Studio and is added by Plan 7A. Golden-tested
   (golden/demoReady.json). */
import type { Company } from './company.ts';
import { useApp } from './store.ts';
import { extract } from '../lib/extract.ts';
import { approveF, publishK } from '../lib/knowledge.ts';
import { today, uid } from '../lib/format.ts';
import { pick } from '../i18n/lang.ts';
import { toast } from '../ui/toast.ts';
import { loadDemo } from '../screens/Sources/sourceActions.ts';

type L = (en: string, ar?: string) => string;

/** Makes the demo company ready: the sources are read, lines quoted word for word from the website become facts, the
 *  7- vs 14-day trial conflict is settled on 14 days, the claims the brand guide forbids are rejected, the plain facts
 *  are approved and the knowledge is published. Two open questions stay for the user. */
export function demoReady(c: Company, L: L): void {
  void L;
  if (c.demo !== 'flownest') return;
  extract(c);
  const src = (t: string) => c.sources.find((s) => s.title === t);
  const q = (s: Company['sources'][number] | undefined, cat: string, text: string) => {
    if (!s || !String(s.text || '').includes(text) || c.findings.some((f) => f.cat === cat && f.text === text)) return;
    c.findings.push({ id: uid('f'), status: 'pending', date: today(), type: 'fact', needs: false, isNew: false, src: s.id, ev: text, cat, text });
  };
  const en = src('Website — home page (EN)'), ar = src('Website — الصفحة العربية');
  ['Task assignments', 'Reminders', 'Browser-based dashboard'].forEach((t) => q(en, 'products', t));
  q(en, 'offers', '14-day free trial');
  q(ar, 'products', 'تذكيرات بالمواعيد');
  q(ar, 'audiences', 'الشركات الصغيرة والمتوسطة في مصر');
  c.findings.forEach((f) => {
    if (f.cat === 'offers' && f.type !== 'conflict' && /\b7-day\b/.test(String(f.text))) { f.status = 'rejected'; f.dec = 'r'; f.primary = false; }
    else if (f.cat === 'offers' && f.type === 'conflict' && f.status === 'pending') f.status = 'rejected';
    else if (f.cat === 'claims' && f.status === 'pending') { f.status = 'rejected'; f.dec = 'r'; }
  });
  c.findings.forEach((f) => { if (f.status === 'pending' && ((f.type === 'fact' && !f.needs) || f.type === 'interp')) approveF(c, f); });
  c.sources.forEach((s) => { if (s.text) s.an = 1; });
  if (!c.objectiveAr) c.objectiveAr = 'زيادة الاشتراكات المؤهلة في التجربة المجانية من الشركات الصغيرة والمتوسطة في مصر';
  publishK(c);
}

/** Creates the FlowNest demo company (demo mode only) and makes it active; its id, or null. */
export async function demoCo(): Promise<string | null> {
  const st = useApp.getState();
  if (!st.demo) return null;
  const lang = st.lang, L = (en: string, ar?: string) => pick(lang, en, ar);
  let msgs: ReturnType<typeof loadDemo> = [];
  const id = await st.addCompany('FlowNest', (c) => {
    c.demo = 'flownest';
    msgs = loadDemo(c, L, lang);
    demoReady(c, L);
  });
  msgs.forEach((m) => m && toast(L(m.text[0], m.text[1]), m.kind));
  return id;
}
