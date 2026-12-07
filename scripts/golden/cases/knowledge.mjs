/* Golden cases for web/src/lib/knowledge.ts. The FlowNest demo company after the rules engine is the base;
   each case records in[0] = company before (and arguments), out = what the old function returned / the company after. */
const J = JSON.stringify;
const FN = `(()=>{const c=newCompany({id:'c1',demo:'flownest'});applyDemo(c);extract(c);return c})()`;
/* run `body` (which may use c) on a fresh FlowNest company; in[0] = company before */
const on = (fn, body, args = []) => ({
  fn,
  expr: `(()=>{const c=${FN};const c0=JSON.parse(JSON.stringify(c));__reseed();const out=(()=>{${body}})();return{in:[c0,...${J(args)}],out}})()`,
});
const ids = (xs) => `(${xs}).map(f=>f.id)`;
const CATS_ALL = `CATS.map(x=>x[0])`;

export const cases = [
  on('scope', `const s=kScope(c),o=kScope(c,'offers');return{all:{ready:${ids('s.ready')},plain:${ids('s.plain')},claims:${ids('s.claims')},skippedUnknown:s.skippedUnknown,skippedConflict:s.skippedConflict},offers:{ready:${ids('o.ready')},plain:${ids('o.plain')},claims:${ids('o.claims')},skippedUnknown:o.skippedUnknown,skippedConflict:o.skippedConflict}}`),
  on('confOpts', `return ${ids('confOpts(c)')}`),
  on('supF', `return c.findings.map(f=>[f.id,supF(f,c)])`),
  on('kLane', `return c.findings.map(f=>[f.id,kLane(c,f)])`),
  on('kStat', `return ${CATS_ALL}.map(k=>[k,kStat(c,k),kFold(c,k)])`),
  on('kMatch', `return ['trial','pricing','عربي','teams'].map(q=>[q,c.findings.filter(f=>kMatch(f,q)).map(f=>f.id)])`),
  on('kSrcS', `return ['https://www.flownest.io/pricing','http://flownest.io/%D8%B9%D8%B1%D8%A8%D9%8A','plain text',''].map(t=>[t,kSrcS(t)])`),
  on('approveF', `const pick=[c.findings.find(f=>f.type==='fact'&&f.cat==='overview'),...c.findings.filter(f=>f.cat==='ctas').slice(0,3),c.findings.find(f=>f.colors)].filter(Boolean);pick.forEach(f=>approveF(c,f));return c`),
  on('approveFBrand', `c.media.push({id:'m1',name:'L',data:'data:image/png;base64,iVBORw0KGgo=',logo:true});c.findings.push({id:'wb1',cat:'brandid',web:'brand',brandKind:'colors',colors:['#123456'],ink:'#111111',surface:'#FFFFFF',status:'pending',type:'fact'},{id:'wb2',cat:'brandid',web:'brand',brandKind:'logo',logo:'m1',status:'pending',type:'fact'});approveF(c,c.findings.find(f=>f.id==='wb1'));approveF(c,c.findings.find(f=>f.id==='wb2'));return c`),
  on('publishK', `c.findings.filter(f=>f.type==='fact').slice(0,6).forEach(f=>approveF(c,f));publishK(c);const a=c.findings.find(f=>f.status==='approved');a.status='rejected';c.findings.filter(f=>f.type==='fact'&&f.status==='pending').slice(0,2).forEach(f=>approveF(c,f));publishK(c);return c`),
  on('postThemes', `c.findings.push({id:'t1',cat:'themes',text:'Customer  stories',status:'approved',type:'fact'},{id:'t2',cat:'themes',text:'customer stories',status:'approved',type:'fact'},{id:'t3',cat:'themes',text:'Campaign',status:'approved',type:'fact'},{id:'t4',cat:'themes',text:'How-to tips',status:'pending',type:'fact'});return postThemes(c)`),
  on('aiPieces', `const t=('Line of text about FlowNest. '.repeat(40)+'\\n').repeat(140);return {lens:aiPieces(t).map(p=>p.length),total:t.length}`),
  on('aiAddFacts', `const s=c.sources[0];const ex=c.findings.find(f=>f.src===s.id&&f.ev);const r=aiAddFacts(c,s,[{cat:ex.cat,text:'Reworded: '+ex.text,ev:ex.ev.slice(2,40)},{cat:'offers',text:'A brand new offer statement',ev:'A brand new offer statement',risk:true},{cat:ex.cat,text:ex.text,ev:'x'}]);return{r,findings:c.findings}`),
];
