/* Golden cases for web/src/lib/dataImport.ts (importData 2547, the per-sheet loop of importExcel 5053) and
   web/src/lib/fixtures.ts (FX + fixtureCSV 2472–2503). Each import starts from newCompany(); the old page's S is
   stubbed so importData's S.ui.view check and L() work without signing in. */
import { readFileSync, readdirSync } from 'node:fs';

const J = JSON.stringify;
const rd = (f) => readFileSync('sample-data/' + f, 'utf8');
const files = readdirSync('sample-data').filter((f) => /\.(csv|json)$/.test(f)).concat(['native/facebook-native.csv', 'native/instagram-native.csv']);

/* Run importData calls in order on one company; record each result (or error) and the company's data after. */
const run = (fn, calls, lang = 'en', setup = '', lite = false) => ({
  fn,
  expr: `(()=>{const s0=S;S={lang:${J(lang)},ui:{view:'x'},companies:{},active:null};try{const c=newCompany({id:'c1',name:'Nile'});${setup}__reseed();
    const res=${J(calls)}.map(a=>{try{return{ok:importData(c,...a)}}catch(e){return{err:e.message,other:e.other,stop:e.stop}}});
    return{in:[${J(lang)},${J(calls)},${J(setup)},${lite}],out:{res,data:${lite}?Object.fromEntries(Object.entries(c.data).map(([k,v])=>[k,v.length])):c.data,imports:c.imports,activity:c.activity}}}finally{S=s0}})()`,
});

const big = (n) => ['date,platform,reach,engagements', ...Array.from({ length: n }, (_, i) => `2026-0${1 + (i % 9)}-1${i % 10},facebook,${i},${i % 7}`)].join('\n');
const bad = 'date,platform,reach,engagements,hour\n2026-11-01,Facebook,10,2,7 PM\n2026-13-01,facebook,1,1,\n2026-11-02,,1,1,\n2026-11-03,instagram,x,1,\n2026-11-04,instagram,-1,1,\n2026-11-05,instagram,1 234,5,25\n03/11/2026 21:15,LinkedIn,5,1,';
const mdy = 'date,channel,sessions\n11/13/2026,Direct,5\n11/14/2026,Direct,7';
const amb = 'date,status\n03/04/2026,New\n05/06/2026,QUALIFIED';
const arDigits = 'date,status\n٠٣/١١/٢٠٢٦,new';
const json1 = J({ rows: [{ date: '2026-11-01', platform: 'facebook', reach: 5, engagements: 1, link_clicks: 2 }, { date: '2026-11-02', platform: 'instagram', reach: 6, engagements: 2, text: 'hello' }] });

export const cases = [
  ...files.map((f) => run('importData', [[rd(f), 'file', f]])),
  run('importData', [[rd('ga4.csv'), 'file', 'ga4.csv', 'meta']]), // wrong card: .other = ga4
  run('importData', [[rd('meta.csv'), 'file', 'meta.csv'], [rd('meta.csv'), 'file', 'meta again.csv']]), // already imported
  run('importData', [[big(5001), 'file', 'big.csv']], 'en', '', true),
  run('importData', [[bad, 'file', 'bad.csv']]),
  run('importData', [[mdy, 'file', 'mdy.csv'], [amb, 'file', 'amb.csv'], [arDigits, 'file', 'ar.csv']]),
  run('importData', [[json1, 'meta-api', 'facebook-sync.json', 'meta']]),
  run('importData', [['[]', 'file', 'e.json'], ['{x', 'file', 'b.json'], ['a,b\n1,2', 'file', 'u.csv'], ['date,platform\n2026-11-01,facebook', 'file', 'm.csv', 'meta'], ['date,status\n2026-13-01,new', 'file', 'd.csv'], ['date,status', 'file', 'h.csv']]),
  run('importData', [[bad, 'file', 'bad.csv'], ['date,status\n2026-13-01,new', 'file', 'd.csv'], [rd('ga4.csv'), 'file', 'ga4.csv', 'meta']], 'ar'),
  run('importData', [[rd('leads.csv'), 'file', 'leads.csv']], 'en', "c.data.leads=Array.from({length:5000},()=>({date:'2026-01-01',status:'new'}));", true),
  ...['flownest', 'baytolive'].flatMap((co) => ['base', 'camp'].map((ph) => ({ fn: 'fixtureCSV', expr: `({in:[${J(co)},${J(ph)},'spring-push'],out:fixtureCSV(${J(co)},${J(ph)},'spring-push')})` }))),
  { fn: 'FX', expr: '({in:[],out:FX})' },
];
