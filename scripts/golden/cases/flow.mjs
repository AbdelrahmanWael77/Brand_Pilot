/* Golden cases for web/src/lib/flow.ts and web/src/shell/Guide.tsx: FLOW (3176–3196), stepView, flowCur,
   guideSteps (3288) and the Guide panel guideDock (3202–3220) with the panel open. */
const J = JSON.stringify;
const F = (id, status = 'approved', o = {}) => ({ id, cat: 'services', text: 't' + id, status, type: 'fact', ...o });
const companies = {
  empty: {},
  sources: { sources: [{ id: 's1', title: 'x', kind: 'document', text: 'y' }] },
  facts: { sources: [{ id: 's1', title: 'x', kind: 'document', text: 'y' }], findings: [1, 2, 3, 4, 5, 6].map((i) => F('f' + i)), visits: { analytics: 1, audit: 1 }, demo: 'flownest' },
  campaign: { findings: [1, 2, 3, 4, 5].map((i) => F('f' + i)), campaigns: [{ id: 'k1', slug: 'k', name: 'K', rec: 'r', assets: [{ id: 'a', status: 'approved', touched: true }], versions: [{ n: 1, rec: [1] }] }], tasks: [{ id: 't', rec: 'r' }], chat: [{ q: 'q', a: 'a' }], visits: { analytics: 1 } },
  done: { sources: [{ id: 's1', text: 'y' }], findings: [1, 2, 3, 4, 5].map((i) => F('f' + i)), series: [{ id: 'x', style: {} }], creatives: [{ id: 'c', status: 'approved' }], threads: [{ id: 'th', turns: [{ q: 'a' }] }], weekly: [{}], tasks: [{}], exported: 1, campaigns: [{ id: 'k1', slug: 'k', name: 'K', assets: [{ id: 'a', status: 'approved' }], versions: [] }], visits: { analytics: 1, audit: 1 } },
};
const withS = (lang, body) => `(()=>{const s0=S;S={lang:${J(lang)},ui:{view:'x',range:'28',gdOpen:true,seen:{}},companies:{},active:'c1',ai:{}};try{${body}}finally{S=s0}})()`;
const mk = (name, extra = '') => `const c=newCompany(${J({ id: 'c1', name: 'N', ...companies[name] })});${extra}S.companies.c1=c;S.ui.seen=c.visits||{};const c0=JSON.parse(JSON.stringify(c));`;
const data = "c.demo=c.demo||'flownest';loadFixtures(c,'base');";

export const cases = [
  ...['en', 'ar'].flatMap((lang) => Object.keys(companies).flatMap((name) => [
    { fn: 'FLOW', expr: withS(lang, `${mk(name)}const fl=FLOW(c);return{in:[${J(lang)},${J(name)},false,c0],out:{fl:fl.map(s=>({...s,before:s.before.map(b=>b.k)})),cur:(flowCur(c)||{}).k||null,views:fl.map(stepView),gs:guideSteps(c)}}`) },
    { fn: 'FLOW', expr: withS(lang, `${mk(name, data)}const fl=FLOW(c);return{in:[${J(lang)},${J(name)},true,c0],out:{fl:fl.map(s=>({...s,before:s.before.map(b=>b.k)})),cur:(flowCur(c)||{}).k||null,views:fl.map(stepView),gs:guideSteps(c)}}`) },
  ])),
  ...['en', 'ar'].flatMap((lang) => [['facts', 'know'], ['facts', 'analytics'], ['facts', 'director'], ['done', 'qa'], ['campaign', 'reports'], ['sources', 'integ']].map(([name, v]) => ({
    fn: 'guideDock', expr: withS(lang, `${mk(name, data)}S.ui.view=${J(v)};const g=guideDock(c,${J(v)});return{in:[${J(lang)},${J(name)},${J(v)},c0],out:g}`),
  }))),
];
