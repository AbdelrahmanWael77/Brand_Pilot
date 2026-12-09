/* The guided path, ported from public/index.html 3171–3196 (FLOW_DO, FLOW_G, FLOW, stepView, flowCur) and 3288
   (guideSteps, the demo checklist). One ordered path from setup to improvement; a step is done when its required
   checks are. Unlike the old FLOW it never changes the company: the series list and the Director threads are read as
   the old serOf / thOf would have made them (old c.chat counts as an earlier thread). Golden-tested (golden/flow.json). */
import type { Company } from '../state/company.ts';
import { LOGO_MAX } from './brand.ts';
import { campResult, type Camp } from './results.ts';

type L = (en: string, ar?: string) => string;
export type Check = { l: string; d: boolean; go: string; opt: boolean; a: string };
export type Step = { k: string; g: number; icn: string; l: string; views: string[]; why: string; checks: Check[]; n: number; opt: boolean; done: boolean; needs: string[]; before: Step[] };

/** What the main button says for each check (same order as the checks of each step). */
export const FLOW_DO = (L: L): Record<string, string[]> => ({
  co: [L('Add your first source', 'أضف مصدرك الأول'), L('Find the facts in your sources', 'استخرج الحقائق من مصادرك'), L('Approve your facts', 'اعتمد حقائقك'), L('Add your logo', 'أضف شعارك')],
  data: [L('Import your post results', 'استورد نتائج منشوراتك'), L('Import website visits', 'استورد زيارات الموقع'), L('Import your leads', 'استورد العملاء المحتملين')],
  perf: [L('Review your results', 'راجع نتائجك'), L('Read your insights', 'اقرأ الرؤى'), L('Import results after publishing', 'استورد النتائج بعد النشر')],
  dir: [L('Ask the Director a question', 'اسأل مدير التسويق سؤالاً'), L('Accept a task', 'اقبل مهمة'), L('Make your weekly review', 'أعدّ مراجعتك الأسبوعية')],
  series: [L('Set up your first series', 'أعدّ سلسلتك الأولى'), L('Approve its signature style', 'اعتمد أسلوبها المميز'), L('Make your first post', 'أنشئ منشورك الأول')],
  make: [L('Create a business post or campaign', 'أنشئ منشور أعمال أو حملة'), L('Generate its posts', 'ولّد منشوراته')],
  rev: [L('Approve your posts', 'اعتمد منشوراتك'), L('Download your posts', 'نزّل منشوراتك')],
});
export const FLOW_G = (L: L) => [L('Set up', 'الإعداد'), L('Understand', 'الفهم'), L('Create', 'الإنشاء'), L('Finish', 'الإنهاء')];

/** The company's logos as brandLogos would keep them, without writing them back. */
const logoCount = (c: Company) => {
  const b = c.brand as { logos?: { id: string }[]; logo?: string | null };
  const ls = Array.isArray(b.logos) ? b.logos : b.logo ? [{ id: b.logo }] : [];
  return ls.filter((v) => v && c.media.some((m) => m.id === v.id && m.logo)).slice(0, LOGO_MAX).length;
};

type Thread = { turns?: unknown[] };
export function FLOW(c: Company, L: L): Step[] {
  const F = c.findings, ap = F.filter((f) => f.status === 'approved').length, D = (c.data || {}) as Record<string, unknown[]>;
  const n = (k: string) => (D[k] || []).length, hasData = n('meta') + n('ga4') + n('gsc') + n('leads') > 0;
  const K = c.campaigns as Camp[] & { assets: { status?: string }[] }[], made = K.filter((k) => (k.assets || []).length);
  const vis = (c.visits || {}) as Record<string, number>;
  const ss = (Array.isArray(c.series) ? c.series : []) as { style?: unknown }[];
  const cr = (c.creatives || []) as { status?: string }[];
  const chat = Array.isArray(c.chat) ? c.chat : [];
  const ths: Thread[] = [...(chat.length ? [{ turns: chat.slice(-20) }] : []), ...((Array.isArray(c.threads) ? c.threads : []) as Thread[])];
  const ck = (l: string, d: unknown, go: string, opt?: 1) => ({ l, d: !!d, go, opt: !!opt, a: '' });
  const read = c.sources.some((s) => s.text), known = ap > 0 || hasData;
  const steps = [
    { k: 'co', g: 0, icn: 'building', l: L('Your company', 'شركتك'), views: ['onboard', 'know'], why: L('Teach BrandPilot your business: add sources, then approve the facts it may use.', 'عرّف BrandPilot بنشاطك: أضف المصادر ثم اعتمد الحقائق التي يستخدمها.'),
      checks: [ck(L('Sources added', 'أُضيفت المصادر'), c.sources.length, 'onboard'), ck(L('Facts found in them', 'استُخرجت الحقائق منها'), F.length, read ? 'discover' : 'onboard'), ck(L('At least 5 facts approved', 'اعتُمدت 5 حقائق على الأقل'), ap >= 5, 'know'), ck(L('Official logo in the brand kit', 'الشعار الرسمي في هوية العلامة'), logoCount(c), 'kit', 1)] },
    { k: 'data', g: 0, icn: 'db', l: L('Your data', 'بياناتك'), views: ['integ'], why: L('Import your post results, website visits and leads, so advice rests on numbers.', 'استورد نتائج منشوراتك وزيارات موقعك والعملاء المحتملين لتُبنى النصائح على أرقام.'),
      checks: [ck(L('Social post results imported', 'استُوردت نتائج المنشورات'), n('meta'), 'integ'), ck(L('Website visits (GA4)', 'زيارات الموقع (GA4)'), n('ga4'), 'integ', 1), ck(L('Leads from your CRM', 'العملاء من نظام CRM'), n('leads'), 'integ', 1)] },
    { k: 'perf', g: 1, icn: 'analytics', l: L('Performance', 'الأداء'), views: ['analytics', 'audit', 'growth'], why: L('What happened across your channels, what it means, and what is worth doing next.', 'ما حدث في قنواتك، وماذا يعني، وما الذي يستحق التنفيذ بعد ذلك.'),
      checks: [ck(L('Results reviewed', 'رُوجعت النتائج'), vis.analytics && hasData, hasData ? 'analytics' : 'integ'), ck(L('Recommendations read', 'قُرئت التوصيات'), vis.audit && known, 'audit', 1), ck(L('New results imported after publishing', 'استُوردت نتائج جديدة بعد النشر'), made.some((k) => campResult(c, k)), 'integ', 1)] },
    { k: 'dir', g: 1, icn: 'director', l: L('AI Director', 'مدير التسويق الذكي'), views: ['director', 'auto'], why: L('Ask what to do next, turn advice into tasks and keep a weekly review. Every answer shows what it is based on.', 'اسأل عمّا تفعله بعد ذلك، وحوّل النصائح إلى مهام، واحتفظ بمراجعة أسبوعية. كل إجابة تُظهر ما بُنيت عليه.'),
      checks: [ck(L('Asked the Director a question', 'سُئل مدير التسويق سؤالاً'), ths.some((t) => t.turns && t.turns.length), 'director'), ck(L('A task accepted', 'قُبلت مهمة'), c.tasks.length, 'audit', 1), ck(L('Weekly review made', 'أُعدّت المراجعة الأسبوعية'), c.weekly.length, 'weekly', 1)] },
    { k: 'series', g: 2, icn: 'layers', l: L('AI Content Series', 'سلاسل المحتوى الذكية'), views: ['series'], why: L('Recurring posts in your own signature style: give a topic, approve a finished post.', 'منشورات متكررة بأسلوبك المميز: أعطِ موضوعاً واعتمد منشوراً جاهزاً.'),
      checks: [ck(L('A series set up', 'أُعدّت سلسلة'), ss.length, 'newSeries'), ck(L('Its signature style approved', 'اعتُمد أسلوبها المميز'), ss.some((s) => s.style), ss.length ? 'openSeries' : 'newSeries'), ck(L('A post made', 'صُنع منشور'), cr.length, ss.length ? 'openSeries' : 'newSeries')] },
    { k: 'make', g: 2, icn: 'studio', l: L('Campaign Studio', 'إنشاء حملة'), views: ['studio'], why: L('One-off business posts and full campaigns — when you need them.', 'منشورات أعمال لمرة واحدة وحملات كاملة — عند الحاجة.'),
      checks: [ck(L('A business post or campaign created', 'أُنشئ منشور أعمال أو حملة'), K.length, 'mkOpen', 1), ck(L('Its posts generated', 'وُلّدت منشوراته'), made.length, 'studio', 1)] },
    { k: 'rev', g: 3, icn: 'qa', l: L('Review & export', 'راجع وصدّر'), views: ['qa', 'export'], why: L('Check every post against your approved knowledge, approve it and download it. BrandPilot never publishes by itself.', 'افحص كل منشور مقابل معلومات شركتك المعتمدة واعتمده ونزّله. BrandPilot لا ينشر بنفسه.'),
      checks: [ck(L('Posts approved', 'اعتُمدت المنشورات'), cr.some((k) => k.status === 'approved') || made.some((k) => (k.assets as { status?: string }[]).some((a) => a.status === 'approved')), made.length ? 'qa' : 'series'), ck(L('Downloaded or exported', 'نُزّلت أو صُدّرت'), c.exported || c.downloaded, made.length ? 'export' : 'series')] },
  ];
  const NEEDS: Record<string, string[]> = { perf: ['data'], dir: ['co'], series: ['co'], make: ['co'], rev: ['series'] };
  const DO = FLOW_DO(L);
  const all = steps.map((s, i) => {
    const req = s.checks.filter((x) => !x.opt);
    s.checks.forEach((x, j) => { x.a = (DO[s.k] || [])[j] || x.l; });
    return { ...s, n: i + 1, opt: !req.length, done: req.length ? req.every((x) => x.d) : s.checks.some((x) => x.d), needs: NEEDS[s.k] || [], before: [] as Step[] };
  });
  const makeDone = all.find((y) => y.k === 'make')!.done;
  all.forEach((s) => { s.before = s.needs.map((k) => all.find((x) => x.k === k)!).filter((x) => x && !x.done && !(s.k === 'rev' && makeDone)); });
  return all;
}

/** The screen a step opens on: its first open required check that has a screen of its own, else its main screen. */
export const stepView = (s: Step) => {
  const x = s.checks.find((y) => !y.d && !y.opt && s.views.includes(y.go));
  return x ? x.go : s.k === 'co' ? s.views[s.views.length - 1] : s.views[0];
};
export const flowCur = (c: Company, L: L) => FLOW(c, L).find((s) => !s.done && !s.opt) || null;

/** The demo checklist (15 steps); `seen` is the screens visited. */
export function guideSteps(c: Company, seen: Record<string, number>, L: L): [string, boolean, string][] {
  const s = seen, k = c.campaigns as { rec?: string; assets: { touched?: boolean }[]; versions: { rec?: unknown }[] }[];
  return [
    [L('Start with incomplete data', 'ابدأ ببيانات ناقصة'), true, 'dash'],
    [L('Provide website and historical materials', 'قدّم الموقع والمواد السابقة'), c.sources.length > 0, 'onboard'],
    [L('Run discovery to draft the profile', 'شغّل الاكتشاف لصياغة الملف'), c.findings.length > 0, 'onboard'],
    [L('Approve supported facts', 'اعتمد الحقائق المدعومة'), c.findings.filter((f) => f.status === 'approved').length >= 5, 'know'],
    [L('Review the marketing audit', 'راجع التقييم التسويقي'), !!s.audit && c.findings.length > 0, 'audit'],
    [L('See the lead-generation strategy', 'اطّلع على استراتيجية توليد العملاء'), !!s.growth && c.findings.length > 0, 'growth'],
    [L('Select a recommendation', 'اختر توصية'), k.some((x) => x.rec) || c.tasks.length > 0, 'audit'],
    [L('Create the bilingual campaign', 'أنشئ الحملة ثنائية اللغة'), k.some((x) => x.assets.length), 'studio'],
    [L('Edit a creative asset', 'عدّل مادة إبداعية'), k.some((x) => x.assets.some((a) => a.touched)), 'studio'],
    [L('Import campaign performance', 'استورد أداء الحملة'), k.some((x) => campResult(c, x as unknown as Camp)), 'integ'],
    [L('View the analytics dashboard', 'شاهد لوحة التحليلات'), !!s.analytics && k.some((x) => campResult(c, x as unknown as Camp)), 'analytics'],
    [L('Read data-grounded improvements', 'اقرأ التحسينات المبنية على البيانات'), !!s.auto && c.learn.length > 0, 'auto'],
    [L('Change the campaign action button or offer', 'غيّر زر الإجراء أو عرض الحملة'), k.some((x) => (x.versions || []).some((v) => v.rec)), 'studio'],
    [L('Inspect version differences', 'افحص فروق الإصدارات'), !!s.qa && k.some((x) => (x.versions || []).some((v) => v.rec)), 'qa'],
    [L('Export the complete campaign', 'صدّر الحملة كاملة'), !!c.exported, 'export'],
  ];
}

/** The campaign being worked on (curCamp 3799). */
export const curCamp = (c: Company) => {
  const K = c.campaigns as { id: string; assets?: unknown[] }[];
  return K.find((k) => k.id === c.activeCamp) || K[K.length - 1];
};
