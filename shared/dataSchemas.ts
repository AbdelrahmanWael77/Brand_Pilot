/* Column schemas of the four performance datasets, shared by the server mirror (server/data.js) and the web app's
   import (web/src/lib/dataParse.ts). Was duplicated as SCHEMAS in server/data.js and SCH in public/index.html 2506. */

export type Kind = 'meta' | 'ga4' | 'gsc' | 'leads';
export type Schema = { req: string[]; opt: string[]; num: string[] };

export const SCHEMAS: Record<Kind, Schema> = {
  meta: {
    req: ['date', 'platform', 'reach', 'engagements'],
    // hour (0–23) + htz (its IANA zone): when the post went out, from exports with a publish time or the live sync.
    opt: ['post_id', 'theme', 'language', 'impressions', 'link_clicks', 'spend', 'campaign', 'text', 'hour', 'htz'],
    num: ['reach', 'impressions', 'engagements', 'link_clicks', 'spend'], // hour is checked on its own in cleanRow
  },
  ga4: {
    req: ['date', 'channel', 'sessions'],
    opt: ['landing_page', 'device', 'engaged_sessions', 'enquiries', 'campaign'],
    num: ['sessions', 'engaged_sessions', 'enquiries'],
  },
  gsc: { req: ['date', 'query', 'clicks', 'impressions'], opt: ['page', 'position'], num: ['clicks', 'impressions', 'position'] },
  leads: { req: ['date', 'status'], opt: ['source', 'campaign', 'segment'], num: [] },
};
export const KINDS = Object.keys(SCHEMAS) as Kind[];

/** A date that exists on the calendar, written YYYY-MM-DD. */
export function isRealDate(d: unknown): boolean {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = new Date(d + 'T00:00:00Z');
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
}
