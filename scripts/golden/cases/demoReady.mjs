/* Golden case for web/src/state/demoCompany.ts: the FlowNest demo setup demoReady (public/index.html 5011–5018) after
   the demo materials (applyDemo) and the baseline results (loadFixtures 'base'), as A.demoCo → A.loadDemo does. */
const J = JSON.stringify;
export const cases = ['en', 'ar'].map((lang) => ({
  fn: 'demoReady',
  expr: `(()=>{const s0=S,cfg=SRV.cfg;S={lang:${J(lang)},ui:{view:'dash',range:'28'},companies:{},active:'c1'};SRV.cfg={demo:true};try{
    const c=newCompany({id:'c1',name:'FlowNest',demo:'flownest'});applyDemo(c);loadFixtures(c,'base');const c0=JSON.parse(JSON.stringify(c));__reseed();demoReady(c);
    return{in:[${J(lang)},c0],out:{findings:c.findings,kver:c.kver,activity:c.activity.slice(0,3),objectiveAr:c.objectiveAr,an:c.sources.map(s=>s.an||0),kdirty:c.kdirty}}}finally{S=s0;SRV.cfg=cfg}})()`,
}));
