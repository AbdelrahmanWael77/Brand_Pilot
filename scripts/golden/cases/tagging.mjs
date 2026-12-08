/* Golden cases for web/src/lib/tagging.ts (public/index.html 5357–5391: thStem, tagged, tagLangOf, suggestTheme,
   suggestThemes, tagFix) and the list Tag posts shows (tagView's filter / sort / slice, copied below as the old code
   has it, so tagRows is checked against it). */
const J = JSON.stringify;
const T = ['how-to tips', 'offer', 'team stories', 'campaign'];
const themes = [{ id: 't1', cat: 'themes', text: 'how-to tips', status: 'approved' }, { id: 't2', cat: 'themes', text: 'Offer', status: 'approved' }, { id: 't3', cat: 'themes', text: 'team  stories', status: 'approved' }, { id: 't4', cat: 'themes', text: 'pending one', status: 'pending' }];
const posts = [
  { date: '2026-11-01', platform: 'facebook', text: 'Three quick tips: how to plan your week #howtotips', reach: 1, engagements: 1 },
  { date: '2026-11-03', platform: 'instagram', text: 'Our spring OFFER is here — 20% off', reach: 1, engagements: 1 },
  { date: '2026-11-03', platform: 'facebook', text: 'Meet the team: stories from our office', reach: 1, engagements: 1 },
  { date: '2026-11-02', platform: 'linkedin', text: 'عرض خاص لعملائنا offer', reach: 1, engagements: 1 },
  { date: '2026-10-30', platform: 'facebook', text: 'Nothing related here at all', reach: 1, engagements: 1 },
  { date: '2026-10-29', platform: 'instagram', campaign: 'spring-push', text: 'Campaign post', reach: 1, engagements: 1 },
  { date: '2026-10-28', platform: 'facebook', reach: 1, engagements: 1 },
  { date: '2026-10-27', platform: 'facebook', theme: 'offer', reach: 1, engagements: 1, theme_suggested: 'x', theme_why: 'y', theme_src: 'rules' },
  { date: '2026-10-26', platform: 'instagram', theme_ok: 1, text: 'decided no theme', reach: 1, engagements: 1 },
  { date: '2026-10-25', platform: 'facebook', text: 'ai said offer', theme_suggested: 'Offer', theme_why: 'mentions a discount', theme_src: 'ai', theme_conf: 'high', theme_ai: 1, reach: 1, engagements: 1 },
  { date: '2026-10-24', platform: 'facebook', text: 'ai said gone', theme_suggested: 'old theme', theme_why: 'w', theme_src: 'ai', theme_ai: 1, reach: 1, engagements: 1 },
  { date: '2026-10-23', platform: 'facebook', text: 'كيف ننظم المهام', language: 'en', reach: 1, engagements: 1 },
];
const co = `newCompany(${J({ id: 'c1', findings: themes, data: { meta: posts, ga4: [], gsc: [], leads: [] } })})`;
const S_ = (lang) => `S={lang:${J(lang)},ui:{view:'x',tagP:__P,tagF:__F},companies:{},active:null}`;

/* tagView's list, as the old code computes it (5373–5374). */
const LIST = `const M=c.data.meta,pl=S.ui.tagP&&M.some(r=>r.platform===S.ui.tagP)?S.ui.tagP:'',all=M.map((r,i)=>[r,i]).filter(x=>!pl||x[0].platform===pl).sort((a,b)=>a[0].date<b[0].date?1:a[0].date>b[0].date?-1:a[1]-b[1]),G={sug:all.filter(x=>!tagged(x[0])&&x[0].theme_suggested),nosug:all.filter(x=>!tagged(x[0])&&!x[0].theme_suggested),done:all.filter(x=>tagged(x[0])),all},flt=G[S.ui.tagF]&&G[S.ui.tagF].length?S.ui.tagF:G.sug.length?'sug':G.nosug.length?'nosug':'done',list=G[flt],shown=list.slice(0,TAG_PAGE);`;
const rows = (p, f) => ({
  fn: 'tagRows',
  expr: `(()=>{const s0=S;const __P=${J(p)},__F=${J(f)};${S_('en')};try{const c=${co};const c0=JSON.parse(JSON.stringify(c));suggestThemes(c);${LIST}
    return{in:[${J(p)},${J(f)},c0],out:{pl,flt,counts:{sug:G.sug.length,nosug:G.nosug.length,done:G.done.length,all:all.length},shown:shown.map(x=>x[1]),list:list.length,meta:c.data.meta}}}finally{S=s0}})()`,
});

export const cases = [
  ...['en', 'ar'].flatMap((lang) => posts.map((r) => ({
    fn: 'suggestTheme',
    expr: `(()=>{const s0=S;const __P='',__F=null;${S_(lang)};try{return{in:[${J(lang)},${J(r)},${J(T)}],out:suggestTheme(${J(r)},${J(T)})}}finally{S=s0}})()`,
  }))),
  ...['en', 'ar'].map((lang) => ({
    fn: 'suggestThemes',
    expr: `(()=>{const s0=S;const __P='',__F=null;${S_(lang)};try{const c=${co};const c0=JSON.parse(JSON.stringify(c));suggestThemes(c);return{in:[${J(lang)},c0],out:{T:postThemes(c),meta:c.data.meta}}}finally{S=s0}})()`,
  })),
  ...[['', null], ['', 'nosug'], ['', 'done'], ['', 'all'], ['facebook', null], ['instagram', 'done'], ['tiktok', null], ['', 'sug']].map(([p, f]) => rows(p, f)),
  ...[[{ text: 'Hello', theme_suggested: 'a', theme_why: 'b', theme_src: 'ai', theme_conf: 'low' }, 'offer'], [{ text: 'مرحبا', theme: 'offer' }, ''], [{ language: 'en', text: 'مرحبا' }, 'x'], [{}, '']].map(([r, v]) => ({
    fn: 'tagFix', expr: `(()=>{const r=${J(r)};tagFix(r,${J(v)});return{in:[${J(r)},${J(v)}],out:r}})()`,
  })),
  ...posts.map((r) => ({ fn: 'tagLangOf', expr: `({in:[${J(r)}],out:tagLangOf(${J(r)})})` })),
  ...['tips', 'stories', 'offers', 'cases', 'news'].map((w) => ({ fn: 'thStem', expr: `({in:[${J(w)}],out:thStem(${J(w)})})` })),
];
