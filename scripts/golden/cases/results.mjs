/* Golden cases for web/src/lib/metrics.ts and web/src/lib/results.ts (dataRange, periods, agg, tracked, brk,
   leadBrk, campResult, VERD, campAdvice, learn — public/index.html 2772–2823) and loadFixtures (5010).
   Row arrays inside agg results are recorded as their lengths (strip). */
const J = JSON.stringify;
const STRIP = `const strip=o=>JSON.parse(JSON.stringify(o,(k,v)=>Array.isArray(v)&&['me','g','s','l'].includes(k)?v.length:v));`;
const camps = [{ id: 'k1', slug: 'spring-push', name: 'Spring push', assets: [{ id: 'a1' }] }, { id: 'k2', slug: 'nothing-yet', name: 'Nothing yet', assets: [] }];

/* A demo company with base (+ optional campaign) fixtures, then `body` evaluated with c in scope. */
const demo = (fn, co, withCamp, body, lang = 'en', extra = {}) => ({
  fn,
  expr: `(()=>{${STRIP}const s0=S;S={lang:${J(lang)},ui:{view:'x',range:'28'},companies:{},active:null};try{
    const c=newCompany(${J({ id: 'c1', name: 'Nile', demo: co, campaigns: camps, currency: 'SAR', ...extra })});__reseed();
    loadFixtures(c,'base',null,${co === 'baytolive' ? "'gsc'" : 'null'});${withCamp ? "loadFixtures(c,'camp','spring-push');" : ''}
    const out=(()=>{${body}})();return{in:[${J(co)},${withCamp},${J(lang)},${J(extra)}],out}}finally{S=s0}})()`,
});

export const cases = [
  demo('loadFixtures', 'flownest', true, 'return{imports:c.imports,learn:c.learn,activity:c.activity,counts:Object.fromEntries(Object.entries(c.data).map(([k,v])=>[k,v.length]))}'),
  demo('loadFixtures', 'baytolive', false, 'return{imports:c.imports,learn:c.learn,activity:c.activity,counts:Object.fromEntries(Object.entries(c.data).map(([k,v])=>[k,v.length]))}'),
  demo('loadFixtures', 'flownest', true, 'return{learn:c.learn}', 'ar'),
  demo('metrics', 'flownest', true, `const r={dataRange:dataRange(c),tracked:tracked(c)};
    r.periods=['28','7','90','all'].map(m=>{S.ui.range=m;return periods(c)});
    r.agg=[strip(agg(c,null)),strip(agg(c,periods(c).cur)),strip(agg(c,null,x=>x.campaign==='spring-push'))];
    r.brk=brk(c.data.ga4,'channel','sessions','enquiries');r.brk1=brk(c.data.meta,'platform','reach');r.leadBrk=leadBrk(c.data.leads,'source');return r`),
  demo('metrics', 'baytolive', false, `return{dataRange:dataRange(c),tracked:tracked(c),agg:strip(agg(c,null)),leadBrk:leadBrk(c.data.leads,'segment')}`),
  ...['en', 'ar'].flatMap((lang) => [
    demo('campResult', 'flownest', true, `return c.campaigns.map(k=>{const R=campResult(c,k);return R&&{R:strip(R),adv:campAdvice(c,k,R),verd:VERD(R.v)}})`, lang),
    demo('campResult', 'baytolive', true, `return c.campaigns.map(k=>{const R=campResult(c,k);return R&&{R:strip(R),adv:campAdvice(c,k,R),verd:VERD(R.v)}})`, lang, { currency: 'AED' }),
  ]),
  demo('learn', 'flownest', true, 'const n=c.learn.length;learn(c);return{n,after:c.learn.length,learn:c.learn}'),
  { fn: 'empty', expr: `(()=>{const s0=S;S={lang:'en',ui:{view:'x',range:'28'},companies:{},active:null};try{const c=newCompany({id:'c1',campaigns:${J(camps)}});learn(c);return{in:[],out:{dataRange:dataRange(c),periods:periods(c),campResult:campResult(c,c.campaigns[0]),learn:c.learn,tracked:tracked(c)}}}finally{S=s0}})()` },
];
