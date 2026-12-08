/* Synthetic demo results (the demo companies' performance exports), ported from public/index.html 2472–2503 (FX,
   fixtureCSV). Deterministic: same company + phase → same CSV text, which then goes through the normal import.
   Golden-tested (golden/dataImport.json). */
import { addDays, rng } from './format.ts';
import type { Company } from '../state/company.ts';
import type { Kind } from './dataParse.ts';
import { importData } from './dataImport.ts';
import { learn } from './results.ts';

export type DemoCo = 'flownest' | 'baytolive';
type Src = [string, number, number];
type FxCo = {
  themes: Record<string, [number, number]>; fmt: Record<string, number>; plat: Record<string, [number, number, number]>;
  gap: [number, number]; arB: number; recent: number; ch: Record<string, [number, number, string[]]>; page: Record<string, number>;
  mob: number; track: boolean; lp: string; gsc: [string, string, number, number, number][];
  leads: { n: number; src: Src[]; seg: [string, number][] }; camp: Src[];
};

export const FX: Record<DemoCo, FxCo> = {
  flownest: {
    themes: { 'how-to tips': [0.036, 0.014], 'product update': [0.012, 0.006], 'team stories': [0.025, 0.007], offer: [0.02, 0.018] },
    fmt: { image: 1, carousel: 1.1, video: 1.15 }, plat: { facebook: [1800, 1, 1], instagram: [1400, 1.7, 0.42] }, gap: [42, 60], arB: 1.2, recent: 0.78,
    ch: { 'Organic Search': [60, 0.035, ['/', '/features']], Direct: [35, 0.03, ['/', '/pricing']], 'Organic Social': [70, 0.008, ['/pricing', '/blog/team-task-tips']], Referral: [12, 0.05, ['/', '/pricing']], Email: [10, 0.04, ['/features', '/pricing']] },
    page: { '/': 1, '/pricing': 0.35, '/features': 1.1, '/blog/team-task-tips': 0.6 }, mob: 0.4, track: true, lp: '/lp/free-trial',
    gsc: [['flownest', '/', 40, 0.45, 1.2], ['task board for teams', '/features', 180, 0.018, 8.4], ['team task management egypt', '/', 90, 0.03, 6.1], ['برنامج إدارة المهام', '/', 220, 0.009, 11.3], ['task reminders app', '/features', 70, 0.006, 14], ['shared task board', '/features', 120, 0.022, 7.2], ['free trial task tool', '/pricing', 60, 0.02, 9.5], ['تنظيم مهام الفريق', '/blog/team-task-tips', 110, 0.012, 9.8]],
    leads: { n: 2, src: [['Organic Search', 4, 0.45], ['Referral', 2, 0.6], ['Facebook', 4, 0.15], ['Instagram', 1.5, 0.2], ['', 3.5, 0.3]], seg: [['Agencies', 1.4], ['Retail', 0.9], ['Software', 1.1], ['Logistics', 0.8]] },
    camp: [['Facebook', 5, 0.25], ['Instagram', 3, 0.3], ['Email', 2, 0.55]],
  },
  baytolive: {
    themes: { 'before and after': [0.07, 0.006], 'design tips': [0.04, 0.004], 'project tour': [0.055, 0.008], offer: [0.02, 0.01] },
    fmt: { image: 1, carousel: 1.2, video: 1.7 }, plat: { facebook: [900, 0.6, 1], instagram: [2600, 1.5, 0.8] }, gap: [0, 0], arB: 1.1, recent: 1.05,
    ch: { 'Organic Social': [55, 0, ['/', '/portfolio']], Direct: [30, 0, ['/', '/contact']], 'Organic Search': [18, 0, ['/', '/portfolio']], Referral: [6, 0, ['/contact', '/']] },
    page: { '/': 1, '/portfolio': 1, '/contact': 1 }, mob: 1, track: false, lp: '/lp/consultation', gsc: [],
    leads: { n: 1.3, src: [['Instagram DM', 5, 0.35], ['WhatsApp', 3, 0.5], ['Referral', 1.5, 0.7], ['Facebook', 1.5, 0.15]], seg: [['New apartment', 1.2], ['Villa', 1.3], ['Renovation', 0.9], ['Office', 0.6]] },
    camp: [['Instagram DM', 5, 0.4], ['WhatsApp', 3, 0.5], ['Facebook', 2, 0.15]],
  },
};

type Cell = string | number;

/** Deterministic synthetic fixtures as CSV text per dataset ('' when a dataset has no rows). */
export function fixtureCSV(co: DemoCo, phase: 'base' | 'camp', slug?: string | null): { meta: string; ga4: string; gsc: string; leads: string } {
  const P = FX[co], r = rng((co === 'flownest' ? 7 : 91) + (phase === 'base' ? 0 : 1000)), base = phase === 'base';
  const start = base ? '2026-07-27' : '2026-10-19', days = base ? 84 : 21;
  const st = (x: number) => Math.floor(x) + (r() < x % 1 ? 1 : 0);
  const pick = <T extends [string, number, ...unknown[]]>(arr: T[]): T => {
    const t = arr.reduce((s, a) => s + a[1], 0);
    let x = r() * t;
    for (const a of arr) { x -= a[1]; if (x <= 0) return a; }
    return arr[0];
  };
  const M: Cell[][] = [['date', 'platform', 'post_id', 'theme', 'language', 'reach', 'impressions', 'engagements', 'link_clicks', 'spend', 'campaign']];
  const G: Cell[][] = [['date', 'channel', 'landing_page', 'device', 'sessions', 'engaged_sessions', 'enquiries', 'campaign']];
  const Q: Cell[][] = [['date', 'query', 'page', 'clicks', 'impressions', 'position']];
  const Ld: Cell[][] = [['date', 'source', 'campaign', 'segment', 'status']];
  const themes = Object.keys(P.themes), fmts = Object.keys(P.fmt);
  let pid = base ? 100 : 900;
  let date_ = '';
  const camp = String(slug ?? '');
  const mk = (srcs: Src[], cp: string, n: number, wk: number) => {
    for (let k = st(n * wk); k > 0; k--) {
      const s = pick(srcs), sg = pick(P.leads.seg.map((x) => [x[0], 1, x[1]] as Src)), q = Math.min(0.9, s[2] * sg[2]);
      Ld.push([date_, s[0], cp, r() < 0.12 ? '' : sg[0], r() < q ? (r() < 0.3 ? 'customer' : 'qualified') : r() < 0.5 ? 'unqualified' : 'new']);
    }
  };
  for (let d = 0; d < days; d++) {
    const date = (date_ = addDays(start, d)), wd = new Date(date + 'T00:00:00Z').getUTCDay(), wk = wd === 5 || wd === 6 ? 0.7 : 1;
    if (!(base && d >= P.gap[0] && d < P.gap[1])) Object.entries(P.plat).forEach(([pl, [reach0, erM, crM]], pi) => {
      const k = (d + pi) % 7;
      if (k % 2 === 0 && k < 6) {
        const th = themes[Math.floor(r() * themes.length)], f = fmts[Math.floor(r() * fmts.length)], ar = r() < 0.5;
        const reach = Math.round(reach0 * (0.7 + 0.6 * r()) * (f === 'video' ? 1.2 : 1));
        M.push([date, pl, 'p' + pid++, th, ar ? 'ar' : 'en', reach, Math.round(reach * 1.25),
          Math.round(reach * P.themes[th][0] * erM * P.fmt[f] * (ar ? P.arB : 1) * (base && d >= days - 28 ? P.recent : 1) * (0.8 + 0.4 * r())),
          Math.round(reach * P.themes[th][1] * crM * (0.7 + 0.6 * r())), '', '']);
      }
    });
    if (!base && (d % 7 === 1 || d % 7 === 4)) Object.entries(P.plat).forEach(([pl, [reach0, erM, crM]], pi) => {
      const ar = (d + pi) % 2 === 0, boost = (d === 1 || d === 8) && pi === (co === 'flownest' ? 0 : 1);
      const reach = Math.round(reach0 * (0.8 + 0.4 * r()) * (boost ? 4 : 1));
      M.push([date, pl, 'c' + pid++, 'campaign', ar ? 'ar' : 'en', reach, Math.round(reach * 1.3),
        Math.round(reach * 0.03 * erM * (ar ? 1.35 : 1) * (boost ? 0.5 : 1)), Math.round(reach * 0.016 * crM * (ar ? 1.2 : 1)), boost ? 1500 : '', camp]);
    });
    Object.entries(P.ch).forEach(([ch, [s0, rate, pages]]) => pages.forEach((pg, i) => ['mobile', 'desktop'].forEach((dv) => {
      const s = Math.round(s0 * (i ? 0.4 : 0.6) * (dv === 'mobile' ? 0.62 : 0.38) * wk * (0.75 + 0.5 * r()));
      if (!s) return;
      G.push([date, ch, pg, dv, s, Math.round(s * (0.45 + 0.2 * r())), P.track ? st(s * rate * P.page[pg] * (dv === 'mobile' ? P.mob : 1)) : 0, '']);
    })));
    if (!base) ([['Paid Social', 45, 0.022], ['Organic Social', 20, 0.02], ['Email', 8, 0.06]] as Src[]).forEach(([ch, s0, rate]) => ['mobile', 'desktop'].forEach((dv) => {
      const s = Math.round(s0 * (dv === 'mobile' ? 0.7 : 0.3) * wk * (0.75 + 0.5 * r()));
      if (s) G.push([date, ch, P.lp, dv, s, Math.round(s * 0.55), P.track ? st(s * rate * (dv === 'mobile' ? 0.3 : 1.6)) : 0, camp]);
    }));
    P.gsc.forEach(([q, pg, imp, ctr, pos]) => {
      const im = Math.round(imp * wk * (0.8 + 0.4 * r()));
      Q.push([date, q, pg, st(im * ctr * (0.8 + 0.4 * r())), im, (pos + (r() - 0.5)).toFixed(1)]);
    });
    mk(P.leads.src, '', P.leads.n, wk);
    if (!base) mk(P.camp, camp, 1.6, wk);
  }
  const csv = (a: Cell[][]) => (a.length > 1 ? a.map((x) => x.join(',')).join('\n') : '');
  return { meta: csv(M), ga4: csv(G), gsc: csv(Q), leads: csv(Ld) };
}

/** Imports the demo company's synthetic results for a phase (all kinds except `skip`), then updates the learning log
 *  (loadFixtures 5010). */
export function loadFixtures(c: Company, phase: 'base' | 'camp', slug: string | null | undefined, skip: Kind | null | undefined, L: (en: string, ar?: string) => string, arab = false): void {
  const fx = fixtureCSV(c.demo as DemoCo, phase, slug);
  (Object.entries(fx) as [Kind, string][]).forEach(([k, t]) => { if (t && k !== skip) importData(c, t, 'fixture', `synthetic-${c.demo}-${phase}-${k}.csv`, k, L, arab); });
  learn(c, L, arab);
}
