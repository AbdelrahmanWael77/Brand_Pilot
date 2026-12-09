/* Golden cases for Plan 4 Task 1: mkTask (4969), evClean (3304), and the evidence list HTML recDL / evCard /
   confChip (3305–3313) for audit items shaped like the server's (server/auditMeta.js decorate). */
const J = JSON.stringify;
const withS = (lang, body) => `(()=>{const s0=S;S={lang:${J(lang)},ui:{view:'x',range:'28'},companies:{},active:null};try{${body}}finally{S=s0}})()`;

const item = (o) => ({
  id: 'ch-leak', kind: 'weak', cls: 'interp', title: 'Organic Social brings visits but few enquiries', why: 'It has 22% of visits and an enquiry rate under half the site average.',
  action: 'Point Organic Social posts at /pricing with one clear call to action', ev: ['Organic Social: 1,240 visits, 0.4% enquiry rate — https://example.com/report', 'Site average 1.1%', 'Site average 1.1%', 'Mobile 62% of visits'],
  metric: 'Enquiry rate from Organic Social', obj: 'More enquiries', need: 'Two more weeks of GA4 data', v: 3, e: 2, f: 1, u: 2, conf: 'med',
  confidence: { level: 'med', why: 'Medium: 4 weeks of data, one channel' }, period: { from: '2026-10-12', to: '2026-11-08', range: '28' },
  rows: { ga4: 1240, meta: null, leads: 31 }, sources: ['GA4 export', 'Leads export'], calc: ['0.4% = 5 ÷ 1,240', 'average 1.1% = 212 ÷ 19,280'], assumptions: ['Enquiries are counted by the generate_lead key event'],
  ...o,
});
const items = [
  item({}),
  item({ id: 'no-track', conf: 'low', confidence: undefined, calc: [], ev: ['No key events in GA4'], period: null, rows: {}, sources: [], assumptions: [] }),
  item({ id: 'theme-best', conf: 'high', ev: ['“how-to tips” 3.6% vs 1.2% — https://x.y/z%20a', 'Arabic posts 1.2× English'], confidence: { level: 'high', why: 'High: 40 posts' }, period: { from: '2026-07-27', to: '2026-11-08', range: 'all' } }),
];

export const cases = [
  ...['Organic Social: 1,240 visits — https://example.com/a', 'plain text', 'ends with dash —', 'https://only.example.com', 'Arabic %D8%B9 encoded', null].map((e) => ({ fn: 'evClean', expr: `({in:[${J(e)}],out:evClean(${J(e)})})` })),
  ...['en', 'ar'].flatMap((lang) => items.flatMap((x) => [
    { fn: 'recDL', expr: withS(lang, `return{in:[${J(lang)},${J(x)},1],out:recDL(${J(x)},1)}`) },
    { fn: 'recDL', expr: withS(lang, `return{in:[${J(lang)},${J(x)},0],out:recDL(${J(x)},0)}`) },
  ])),
  ...['en', 'ar'].map((lang) => ({
    fn: 'mkTask',
    expr: withS(lang, `const c=newCompany({id:'c1',demo:'flownest'});loadFixtures(c,'base');__reseed();const o={title:'Fix the mobile path',action:'Shorten the form',metric:'Mobile enquiry rate',rec:'mobile-gap'};mkTask(c,o);return{in:[${J(lang)},'fixtures',o],out:{tasks:c.tasks,activity:c.activity.slice(0,1)}}`),
  })),
  {
    fn: 'mkTask',
    expr: withS('en', `const c=newCompany({id:'c1'});__reseed();const o={title:'Add a source',action:'Paste your about page',metric:'Facts approved'};mkTask(c,o);return{in:['en','empty',o],out:{tasks:c.tasks,activity:c.activity.slice(0,1)}}`),
  },
];
