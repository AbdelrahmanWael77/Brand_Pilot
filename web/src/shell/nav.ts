/* The app's screens and menu, copied from the old page (NAV7 / NAV7F in public/index.html, newDesign P7). */

export const VIEWS = ['dash', 'director', 'audit', 'auto', 'track', 'studio', 'series', 'qa', 'export', 'analytics', 'growth', 'reports', 'onboard', 'know', 'integ', 'trust'] as const;
export type View = (typeof VIEWS)[number];
export const isView = (v: unknown): v is View => typeof v === 'string' && (VIEWS as readonly string[]).includes(v);

/** A menu entry: one screen (`view`), or a group with sub-items (`sub`); `also` = screens that belong to the group without an item. */
export type NavItem = {
  key: string;
  icon: string;
  en: string;
  ar: string;
  view?: View;
  sub?: [View, string, string][];
  also?: View[];
};

export const NAV: NavItem[] = [
  { key: 'home', icon: 'dash', en: 'Home', ar: 'الرئيسية', view: 'dash' },
  { key: 'ask', icon: 'director', en: 'Ask', ar: 'اسأل', view: 'director' },
  { key: 'next', icon: 'bulb', en: 'Next steps', ar: 'الخطوات التالية', sub: [['audit', 'Recommendations', 'التوصيات'], ['auto', 'My tasks', 'مهامي'], ['track', 'Track record', 'سجل النتائج']] },
  { key: 'content', icon: 'studio', en: 'Content', ar: 'المحتوى', sub: [['studio', 'Campaigns', 'الحملات'], ['series', 'Content series', 'سلاسل المحتوى']], also: ['qa', 'export'] },
  { key: 'perf', icon: 'analytics', en: 'Performance', ar: 'الأداء', sub: [['analytics', 'Results', 'النتائج'], ['growth', 'Leads', 'العملاء المحتملون'], ['reports', 'Reports', 'التقارير']] },
  { key: 'co', icon: 'building', en: 'Company', ar: 'الشركة', sub: [['onboard', 'Sources', 'المصادر'], ['know', 'Company info', 'معلومات الشركة']] },
];
export const NAV_FOOT: NavItem[] = [
  { key: 'data', icon: 'db', en: 'Data', ar: 'البيانات', view: 'integ' },
  { key: 'set', icon: 'trust', en: 'Settings', ar: 'الإعدادات', view: 'trust' },
];

/** Every screen an entry covers. */
export const navViews = (g: NavItem): View[] => (g.view ? [g.view] : [...(g.sub || []).map((x) => x[0]), ...(g.also || [])]);
/** The entry (top or foot) a screen belongs to. */
export const navOf = (v: View): NavItem | undefined => [...NAV, ...NAV_FOOT].find((g) => navViews(g).includes(v));
