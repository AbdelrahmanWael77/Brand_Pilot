/* Golden cases for the Home screen in normal mode (homeHTML 3352–3372, greet 3350, goalTxt 3351, ASKQ 5590,
   stepOf 5632). The recommendations cache is filled directly (SRV.recs + SYNC.sent), the way recsGet reads it. */
const J = JSON.stringify;
const item = (id, o = {}) => ({ id, kind: 'weak', cls: 'interp', title: 'Fix the mobile enquiry path', why: 'Mobile converts at a third of desktop.', action: 'Shorten the mobile form on /pricing to three fields', ev: ['Mobile 0.4% vs desktop 1.3% — https://x.y', 'Mobile 62% of visits'], metric: 'Mobile enquiry rate', obj: 'More enquiries', need: 'Two more weeks', v: 3, e: 2, f: 1, u: 2, conf: 'med', make: null, ...o });
const items = [item('strong-1', { kind: 'strong', title: 'Strong thing' }), item('mobile-gap'), item('seg-best', { make: 'campaign', title: 'Target agencies', step: 'Run a campaign for agencies' })];

/* lang, range, a company recipe, the recommendation state, the hour */
const view = (name, lang, range, co, recs, extra = '') => ({
  fn: 'homeHTML',
  expr: `(()=>{const s0=S;S={lang:${J(lang)},ui:{view:'dash',range:${J(range)}},companies:{},active:'c1'};try{
    const c=newCompany(${J({ id: 'c1', name: 'FlowNest', ...co })});S.companies.c1=c;${extra}
    SYNC.sent.c1='k';SRV.recs=SRV.recs||{};${recs === 'loading' ? "SRV.recs.c1={busy:true};" : `SRV.recs.c1={key:'k|'+${J(range)}+'|'+${J(lang)},items:${J(recs)}.filter(x=>!x.rule),all:${J(recs)},period:null};`}
    const out={html:homeHTML(c),hour:new Date().getHours()};
    return{in:[${J(name)},${J(lang)},${J(range)},c,${J(recs)},${J(extra)}],out}}finally{S=s0}})()`,
});

export const cases = [
  view('empty', 'en', '28', {}, []),
  view('loading', 'en', '28', {}, 'loading'),
  view('fixtures', 'en', '28', { demo: 'flownest', objective: 'More trial sign-ups', objectiveAr: 'اشتراكات تجريبية أكثر' }, items, "loadFixtures(c,'base');"),
  view('fixtures-ar', 'ar', '28', { demo: 'flownest', objective: 'More trial sign-ups', objectiveAr: 'اشتراكات تجريبية أكثر' }, items, "loadFixtures(c,'base');"),
  view('fixtures-7', 'en', '7', { demo: 'flownest' }, items, "loadFixtures(c,'base');"),
  view('fixtures-all', 'en', 'all', { demo: 'flownest' }, items, "loadFixtures(c,'base');"),
  view('task-exists', 'en', '28', { demo: 'flownest' }, items, "loadFixtures(c,'base');c.tasks.push({id:'t1',rec:'mobile-gap'});"),
  view('campaign-next', 'en', '28', { demo: 'flownest' }, [items[0], items[2]], "loadFixtures(c,'base');"),
  view('campaign-exists', 'en', '28', { demo: 'flownest' }, [items[0], items[2]], "loadFixtures(c,'base');c.campaigns.push({id:'k1',rec:'seg-best',name:'x',assets:[]});"),
  view('baytolive', 'en', '28', { demo: 'baytolive' }, items, "loadFixtures(c,'base',null,'gsc');"),
  ...[{ action: 'Point posts at /pricing: then measure', title: '' }, { title: 'T' }, { step: 'S', title: 'T' }, { title: '', action: 'one two three four five six seven eight nine ten eleven twelve thirteen' }].map((x) => ({ fn: 'stepOf', expr: `({in:[${J(x)}],out:stepOf(${J(x)})})` })),
  ...['en', 'ar'].map((lang) => ({ fn: 'ASKQ', expr: `(()=>{const s0=S;S={lang:${J(lang)},ui:{}};try{return{in:[${J(lang)}],out:ASKQ()}}finally{S=s0}})()` })),
];
