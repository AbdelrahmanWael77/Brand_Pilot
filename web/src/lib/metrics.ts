/* The old page's metric helpers, ported as it has them (public/index.html 2772–2779): dataRange, periods, isQ, agg,
   tracked, brk, leadBrk. NOT merged with server/metrics.js, which differs (owner decision 2026-12-08, Plan 3);
   merging belongs to the backend track. Golden-tested (golden/results.json). */
import type { Company } from '../state/company.ts';
import { addDays, dayDiff, groupBy, sum } from './format.ts';
import type { DataRow } from './dataParse.ts';

type R = Record<string, unknown>;
/** The period chosen in the old page's S.ui.range: '7' | '28' | '90' | 'all' (default '28'). */
export type Range = string;
export type Period = { cur: [string, string]; prev: [string, string] | null; len: number };

export function dataRange(c: Company): [string, string] | null {
  let a = '9', b = '0';
  Object.values(c.data).forEach((rs) => (rs as R[]).forEach((r) => { const d = r.date as string; if (d < a) a = d; if (d > b) b = d; }));
  return b === '0' ? null : [a, b];
}

export function periods(c: Company, range: Range | null | undefined): Period | null {
  const dr = dataRange(c);
  if (!dr) return null;
  const m = range || '28';
  let from = m === 'all' ? dr[0] : addDays(dr[1], -(+m - 1));
  if (from < dr[0]) from = dr[0];
  const len = dayDiff(from, dr[1]) + 1, pf = addDays(from, -len);
  return { cur: [from, dr[1]], prev: m === 'all' || pf < dr[0] ? null : [pf, addDays(from, -1)], len };
}

export const isQ = (x: R) => x.status === 'qualified' || x.status === 'customer';

export type Agg = {
  me: DataRow[]; g: DataRow[]; s: DataRow[]; l: DataRow[];
  reach: number; impr: number; eng: number; clicks: number; spend: number; sessions: number; enq: number;
  sclicks: number; simpr: number; leads: number; qual: number; cust: number;
};

export function agg(c: Company, p: [string, string] | null, f?: (r: R) => boolean): Agg {
  const D = c.data as unknown as Record<string, DataRow[]>;
  const i = (r: DataRow) => (!p || (r.date >= p[0] && r.date <= p[1])) && (!f || f(r));
  const me = D.meta.filter(i), g = D.ga4.filter(i), s = D.gsc.filter(i), l = D.leads.filter(i);
  return {
    me, g, s, l,
    reach: sum(me, 'reach'), impr: sum(me, 'impressions'), eng: sum(me, 'engagements'), clicks: sum(me, 'link_clicks'), spend: sum(me, 'spend'),
    sessions: sum(g, 'sessions'), enq: sum(g, 'enquiries'), sclicks: sum(s, 'clicks'), simpr: sum(s, 'impressions'),
    leads: l.length, qual: l.filter(isQ).length, cust: l.filter((x) => x.status === 'customer').length,
  };
}

/** Website enquiries are tracked when any GA4 row has some. */
export const tracked = (c: Company) => sum(c.data.ga4, 'enquiries') > 0;

export type Brk = { n: string; c: number; a: number; b: number; r: number };
export const brk = (rows: R[], key: string, a: string, b?: string): Brk[] =>
  Object.entries(groupBy(rows.filter((r) => r[key]), key)).map(([n, rs]) => ({ n, c: rs.length, a: sum(rs, a), b: b ? sum(rs, b) : 0, r: 0 })).map((x) => ((x.r = x.b / Math.max(1, x.a)), x));

export type LeadBrk = { n: string; c: number; q: number; cu: number; r: number };
export const leadBrk = (rows: R[], key: string): LeadBrk[] =>
  Object.entries(groupBy(rows.filter((r) => r[key]), key)).map(([n, rs]) => ({ n, c: rs.length, q: rs.filter(isQ).length, cu: rs.filter((x) => x.status === 'customer').length, r: 0 })).map((x) => ((x.r = x.q / x.c), x));
