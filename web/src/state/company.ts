/* One company's data: the same JSON object the old page keeps per company (`newCompany` in public/index.html),
   saved whole through PUT /api/companies/:id/state. Fields this app does not know yet are kept as they are. */

import { brandLogos, deEntCo } from '../lib/brand.ts';

export type Row = Record<string, unknown>;

/** A statement about the company (dependency map §5). Website brand findings carry the brand* / logo fields. */
export type Finding = {
  id: string;
  cat?: string;
  text?: string;
  type?: 'fact' | 'interp' | 'hyp' | 'unknown' | 'claim' | 'conflict' | 'user' | string;
  status?: 'pending' | 'approved' | 'rejected' | string;
  date?: string;
  src?: string | null;
  ev?: string;
  needs?: boolean;
  isNew?: boolean;
  colors?: string[];
  primary?: boolean;
  edited?: boolean;
  by?: string;
  noEv?: boolean;
  /** a decision not yet recorded by the server: a approve, r reject, p back to review, ra re-approve */
  dec?: 'a' | 'r' | 'p' | 'ra';
  web?: string;
  brandKind?: 'colors' | 'font' | 'logo' | string;
  pageUrl?: string;
  orig?: string;
  ink?: string;
  surface?: string;
  evs?: { hex: string; from: string }[];
  font?: string;
  logo?: string;
  logoUrl?: string;
  share?: boolean;
  hint?: string | null;
  recoloured?: boolean;
  lum?: number | null;
  tone?: string | null;
  box?: boolean;
  [k: string]: unknown;
};

export type Source = { id: string; title?: string; kind?: string; text?: string | null; date?: string; demo?: boolean; cut?: boolean; url?: string; an?: number; aiAt?: number; [k: string]: unknown };
export type Media = { id: string; name?: string; data?: string; logo?: boolean; lib?: boolean; lum?: number | null; tone?: string | null; box?: boolean; [k: string]: unknown };
export type Logo = { id: string; use: 'auto' | 'light' | 'dark'; from?: string | null; lum?: number | null; tone?: string | null; box?: boolean };
export type Brand = { colors: string[]; font?: string; logo?: string | null; logos?: Logo[]; from?: { colors?: string; font?: string; logo?: string | null }; [k: string]: unknown };

export interface Company {
  id: string;
  name: string;
  industry: string;
  website: string;
  objective: string;
  socials: { facebook: string; instagram: string; linkedin: string };
  sources: Source[];
  media: Media[];
  findings: Finding[];
  kver: Row[];
  kdirty: boolean;
  data: { meta: Row[]; ga4: Row[]; gsc: Row[]; leads: Row[] };
  imports: Row[];
  tasks: Row[];
  experiments: Row[];
  campaigns: Row[];
  activeCamp: string | null;
  activity: Row[];
  chat: Row[];
  threads: Row[];
  learn: Row[];
  weekly: Row[];
  defs: { lead: string; qualified: string; customer: string };
  brand: Brand;
  auto: { weekly: boolean; last: number };
  demo: unknown;
  currency?: string;
  [key: string]: unknown;
}

const defaults = (): Company => ({
  id: '', name: '', industry: '', website: '', objective: '',
  socials: { facebook: '', instagram: '', linkedin: '' },
  sources: [], media: [], findings: [], kver: [], kdirty: false,
  data: { meta: [], ga4: [], gsc: [], leads: [] },
  imports: [], tasks: [], experiments: [], campaigns: [], activeCamp: null, activity: [], chat: [], threads: [], learn: [], weekly: [],
  defs: { lead: '', qualified: '', customer: '' },
  brand: { colors: ['#1D4ED8', '#4338CA', '#0F172A', '#FFFFFF', '#38BDF8'] },
  auto: { weekly: false, last: 0 },
  demo: null,
});

/** Defaults for missing top-level fields (a shallow merge), then the old page's load migrations in its order
 *  (newCompany in public/index.html): full campaign names (P0), no post format (9.3), logo versions (9.24),
 *  decoded HTML codes. Every other field is kept. */
export function normalizeCompany(o: Record<string, unknown>): Company {
  const c = Object.assign(defaults(), o) as Company;
  (c.campaigns || []).forEach((k) => {
    const r = k as { recTitle?: string; name?: string };
    if (r && r.recTitle && r.recTitle.length > 48 && r.name === r.recTitle.slice(0, 48)) r.name = r.recTitle;
  });
  if (c.data && Array.isArray(c.data.meta)) c.data.meta.forEach((r) => { if (r && typeof r === 'object') delete r.format; });
  if (c.brand && Array.isArray(c.media)) brandLogos(c);
  deEntCo(c);
  return c;
}

/** The name sent with every save: trimmed, "Untitled" when empty, at most 120 characters. */
export function companyName(c: Company): string {
  return (String(c.name || '').trim() || 'Untitled').slice(0, 120);
}

/** The exact PUT body the old page sends: { name, state }; the money columns' currency defaults to EGP. */
export function companyBody(c: Company): string {
  return JSON.stringify({ name: companyName(c), state: c.currency ? c : { ...c, currency: 'EGP' } });
}

/** The server returned these approved findings to review (no source evidence). Same rule as the old page's syncDowngrade. */
export function applyDowngrade(c: Company, ids: string[]): number {
  let n = 0;
  for (const f of c.findings) {
    if (ids.includes(f.id) && f.status === 'approved') {
      f.status = 'pending';
      f.primary = false;
      f.needs = true;
      f.noEv = true;
      n++;
    }
  }
  if (n) c.kdirty = true;
  return n;
}
