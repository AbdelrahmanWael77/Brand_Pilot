import { test, expect } from 'vitest';
import golden from './golden/knowledge.json';
import { normalize, goldenEnv, type GoldenCase } from './golden/normalize.ts';
import * as K from './knowledge.ts';
import { CATS } from '../../../shared/categories.ts';
import { normalizeCompany, type Company, type Finding } from '../state/company.ts';

const ids = (xs: Finding[]) => xs.map((f) => f.id);
const scope = (s: ReturnType<typeof K.kScope>) => ({ ready: ids(s.ready), plain: ids(s.plain), claims: ids(s.claims), skippedUnknown: s.skippedUnknown, skippedConflict: s.skippedConflict });
const byId = (c: Company, id: string) => c.findings.find((f) => f.id === id)!;

/* The same steps as scripts/golden/cases/knowledge.mjs, run through the port. */
const steps: Record<string, (c: Company) => unknown> = {
  scope: (c) => ({ all: scope(K.kScope(c)), offers: scope(K.kScope(c, 'offers')) }),
  confOpts: (c) => ids(K.confOpts(c)),
  supF: (c) => c.findings.map((f) => [f.id, K.supF(f, c)]),
  kLane: (c) => c.findings.map((f) => [f.id, K.kLane(c, f)]),
  kStat: (c) => CATS.map((x) => [x.id, K.kStat(c, x.id), K.kFold(c, x.id)]),
  kMatch: (c) => ['trial', 'pricing', 'عربي', 'teams'].map((q) => [q, c.findings.filter((f) => K.kMatch(f, q)).map((f) => f.id)]),
  kSrcS: () => ['https://www.flownest.io/pricing', 'http://flownest.io/%D8%B9%D8%B1%D8%A8%D9%8A', 'plain text', ''].map((t) => [t, K.kSrcS(t)]),
  approveF: (c) => {
    const pick = [c.findings.find((f) => f.type === 'fact' && f.cat === 'overview'), ...c.findings.filter((f) => f.cat === 'ctas').slice(0, 3), c.findings.find((f) => f.colors)].filter(Boolean) as Finding[];
    pick.forEach((f) => K.approveF(c, f));
    return c;
  },
  approveFBrand: (c) => {
    c.media.push({ id: 'm1', name: 'L', data: 'data:image/png;base64,iVBORw0KGgo=', logo: true });
    c.findings.push(
      { id: 'wb1', cat: 'brandid', web: 'brand', brandKind: 'colors', colors: ['#123456'], ink: '#111111', surface: '#FFFFFF', status: 'pending', type: 'fact' },
      { id: 'wb2', cat: 'brandid', web: 'brand', brandKind: 'logo', logo: 'm1', status: 'pending', type: 'fact' },
    );
    K.approveF(c, byId(c, 'wb1'));
    K.approveF(c, byId(c, 'wb2'));
    return c;
  },
  publishK: (c) => {
    c.findings.filter((f) => f.type === 'fact').slice(0, 6).forEach((f) => K.approveF(c, f));
    K.publishK(c);
    c.findings.find((f) => f.status === 'approved')!.status = 'rejected';
    c.findings.filter((f) => f.type === 'fact' && f.status === 'pending').slice(0, 2).forEach((f) => K.approveF(c, f));
    K.publishK(c);
    return c;
  },
  postThemes: (c) => {
    c.findings.push(
      { id: 't1', cat: 'themes', text: 'Customer  stories', status: 'approved', type: 'fact' },
      { id: 't2', cat: 'themes', text: 'customer stories', status: 'approved', type: 'fact' },
      { id: 't3', cat: 'themes', text: 'Campaign', status: 'approved', type: 'fact' },
      { id: 't4', cat: 'themes', text: 'How-to tips', status: 'pending', type: 'fact' },
    );
    return K.postThemes(c);
  },
  aiPieces: () => {
    const t = ('Line of text about FlowNest. '.repeat(40) + '\n').repeat(140);
    return { lens: K.aiPieces(t).map((p) => p.length), total: t.length };
  },
  aiAddFacts: (c) => {
    const s = c.sources[0];
    const ex = c.findings.find((f) => f.src === s.id && f.ev)!;
    const r = K.aiAddFacts(c, s, [
      { cat: ex.cat!, text: 'Reworded: ' + ex.text, ev: ex.ev!.slice(2, 40) },
      { cat: 'offers', text: 'A brand new offer statement', ev: 'A brand new offer statement', risk: true },
      { cat: ex.cat!, text: ex.text!, ev: 'x' },
    ]);
    return { r, findings: c.findings };
  },
};

test('knowledge rules match the old page (golden)', () => {
  for (const g of golden as GoldenCase[]) {
    const c = structuredClone(g.in[0]) as Company;
    expect(normalize(goldenEnv(() => steps[g.fn](c))), g.fn).toEqual(normalize(g.out));
  }
});

test('essentials: the REQ topics with an approved fact, and the ones missing', () => {
  const c = normalizeCompany({ findings: [{ id: 'a', cat: 'overview', status: 'approved', type: 'fact', text: 'x' }, { id: 'b', cat: 'tone', status: 'pending', type: 'fact', text: 'y' }] });
  const e = K.essentials(c);
  expect(e.have).toEqual(['overview']);
  expect(e.missing).toHaveLength(8);
  expect(e.missing).toContain('tone');
});

test('the knowledge export holds the approved facts with their source title', () => {
  const c = normalizeCompany({
    name: 'Nile', defs: { lead: 'L', qualified: 'Q', customer: 'C' }, kver: [{ n: 1 }],
    sources: [{ id: 's1', title: 'Home page' }],
    findings: [
      { id: 'a', cat: 'overview', status: 'approved', type: 'fact', text: 'We run clinics', src: 's1', ev: 'quote', date: '2026-12-01' },
      { id: 'b', cat: 'tone', status: 'approved', type: 'user', text: 'Warm', src: null, ev: 'Entered manually', date: '2026-12-02' },
      { id: 'c', cat: 'tone', status: 'pending', type: 'fact', text: 'no' },
    ],
  });
  expect(K.knowledgeExport(c, '2026-12-07T10:00:00.000Z')).toEqual({
    company: 'Nile', version: 1, exported: '2026-12-07T10:00:00.000Z', definitions: { lead: 'L', qualified: 'Q', customer: 'C' },
    facts: [
      { category: 'overview', text: 'We run clinics', type: 'fact', source: 'Home page', evidence: 'quote', date: '2026-12-01' },
      { category: 'tone', text: 'Warm', type: 'user', source: 'user', evidence: 'Entered manually', date: '2026-12-02' },
    ],
  });
});

test('K counts only approved facts the server agrees with, once tracking has started', () => {
  const c = normalizeCompany({ findings: [
    { id: 'a', cat: 'tone', status: 'approved', type: 'fact' },
    { id: 'b', cat: 'tone', status: 'approved', type: 'fact', dec: 'a' },
    { id: 'c', cat: 'tone', status: 'approved', type: 'fact' },
    { id: 'd', cat: 'tone', status: 'approved', type: 'conflict' },
  ] });
  expect(ids(K.K(c, 'tone'))).toEqual(['a', 'b', 'c']);
  const entry = { tracked: true, map: { a: { id: 'a', status: 'approved' }, b: { id: 'b', status: 'pending' }, c: { id: 'c', status: 'expired' } } };
  expect(ids(K.K(c, 'tone', entry))).toEqual(['a', 'b']);
});
