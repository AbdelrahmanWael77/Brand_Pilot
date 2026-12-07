/* The app's screens and the sidebar path, copied from the old page (FLOW / FLOW_G in public/index.html).
   Step done-states and "waiting for you" counts move with the Home plan. */

export const VIEWS = ['dash', 'onboard', 'know', 'integ', 'audit', 'growth', 'director', 'series', 'studio', 'qa', 'export', 'analytics', 'auto', 'trust'] as const;
export type View = (typeof VIEWS)[number];
export const isView = (v: unknown): v is View => typeof v === 'string' && (VIEWS as readonly string[]).includes(v);

export const NAV_GROUPS: [string, string][] = [
  ['Set up', 'الإعداد'],
  ['Understand', 'الفهم'],
  ['Create', 'الإنشاء'],
  ['Publish & learn', 'النشر والتعلّم'],
];

export type NavStep = { key: string; group: number; icon: string; en: string; ar: string; views: View[] };
export const NAV_STEPS: NavStep[] = [
  { key: 'co', group: 0, icon: 'building', en: 'Your company', ar: 'شركتك', views: ['onboard', 'know'] },
  { key: 'data', group: 0, icon: 'db', en: 'Your data', ar: 'بياناتك', views: ['integ'] },
  { key: 'ins', group: 1, icon: 'bulb', en: 'Insights', ar: 'الرؤى', views: ['audit', 'growth'] },
  { key: 'dir', group: 1, icon: 'director', en: 'AI Director', ar: 'مدير التسويق الذكي', views: ['director'] },
  { key: 'series', group: 2, icon: 'layers', en: 'AI Content Series', ar: 'سلاسل المحتوى الذكية', views: ['series'] },
  { key: 'make', group: 2, icon: 'studio', en: 'Campaign Studio', ar: 'استوديو الحملات', views: ['studio'] },
  { key: 'rev', group: 3, icon: 'qa', en: 'Review & publish', ar: 'راجع وانشر', views: ['qa', 'export'] },
  { key: 'perf', group: 3, icon: 'analytics', en: 'Performance', ar: 'الأداء', views: ['analytics'] },
  { key: 'imp', group: 3, icon: 'auto', en: 'Improvement', ar: 'التحسين', views: ['auto'] },
];

/** A step opens its last view (until step progress moves over, which picks the first unfinished one). */
export const stepView = (s: NavStep): View => s.views[s.views.length - 1];
