/* One company's data: the same JSON object the old page keeps per company (`newCompany` in public/index.html),
   saved whole through PUT /api/companies/:id/state. Fields this app does not know yet are kept as they are. */

export type Finding = { id: string; status?: string; primary?: boolean; needs?: boolean; noEv?: boolean; [k: string]: unknown };
export type Row = Record<string, unknown>;

export interface Company {
  id: string;
  name: string;
  industry: string;
  website: string;
  objective: string;
  socials: { facebook: string; instagram: string; linkedin: string };
  sources: Row[];
  media: Row[];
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
  brand: { colors: string[]; [k: string]: unknown };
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

/** Defaults for missing top-level fields (a shallow merge, as the old page does); every other field is kept.
 *  The old page's data migrations (brand logos, HTML entities, post format) move with their screens. */
export function normalizeCompany(o: Record<string, unknown>): Company {
  return Object.assign(defaults(), o) as Company;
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
