/* Golden cases for web/src/state/approvals.ts: which decisions the old decSync sends (2624), what it does with the
   reply, and which approval line apprLine0 shows (2637). The page's api() is replaced by a fake that serves the given
   server facts and records the POST. */
const J = JSON.stringify;
const appr = (o = {}) => ({ by: 'owner@nile.example', at: '2026-11-30T21:30:00.000Z', reviewBy: '2027-11-30', legacy: false, ...o });
const findings = [
  { id: 'r1', cat: 'tone', text: 'Warm', type: 'fact', status: 'rejected', dec: 'r' },
  { id: 'p1', cat: 'tone', text: 'Back', type: 'fact', status: 'pending', dec: 'p' },
  { id: 'p2', cat: 'tone', text: 'Back, never approved', type: 'fact', status: 'pending', dec: 'p' },
  { id: 'ra', cat: 'tone', text: 'Re-approve', type: 'fact', status: 'approved', dec: 'ra' },
  { id: 'a1', cat: 'tone', text: 'New approval', type: 'fact', status: 'approved', dec: 'a' },
  { id: 'u1', cat: 'tone', text: 'Typed by a person', type: 'user', status: 'approved' },
  { id: 'a2', cat: 'tone', text: 'Already approved there', type: 'fact', status: 'approved', dec: 'a' },
  { id: 'e1', cat: 'tone', text: 'Refused by the server', type: 'fact', status: 'approved', dec: 'a' },
  { id: 'x1', cat: 'tone', text: 'Unknown to the server', type: 'fact', status: 'approved', dec: 'a' },
  { id: 'n1', cat: 'tone', text: 'Untouched', type: 'fact', status: 'approved' },
];
const server = [
  { id: 'r1', status: 'approved', approval: appr() },
  { id: 'p1', status: 'approved', approval: appr() },
  { id: 'p2', status: 'pending' },
  { id: 'ra', status: 'expired', approval: appr({ reviewBy: '2026-12-01' }) },
  { id: 'a1', status: 'pending' },
  { id: 'u1', status: 'pending' },
  { id: 'a2', status: 'approved', approval: appr() },
  { id: 'e1', status: 'pending' },
  { id: 'n1', status: 'approved', approval: appr({ legacy: true }) },
];
const sync = (tracked) => ({
  fn: 'decSync',
  expr: `(async()=>{const c=newCompany({id:'c1',name:'Nile',findings:${J(findings)}});const c0=JSON.parse(JSON.stringify(c));
    const facts=${J(server)},posted=[];
    api=async(m,u,b)=>{if(m==='GET')return{facts,tracked:${tracked}};posted.push(b);return{results:b.decisions.map(d=>d.id==='e1'?{id:d.id,error:'no_evidence'}:{id:d.id,fact:{}})}};
    await decSync(c);return{in:[c0,facts,${tracked}],out:{posted,decLeft:c.findings.filter(f=>f.dec).map(f=>f.id),entry:DEC.facts.c1}}})()`,
});
/* apprLine0 for each finding under a given server entry: the kind of line (data-appr) and its text. */
const line = (entry, demo = false) => ({
  fn: 'apprLine',
  expr: `(()=>{const fs=${J([
    { id: 'l1', type: 'fact', status: 'approved' },
    { id: 's1', type: 'fact', status: 'approved', dec: 'a' },
    { id: 's2', type: 'fact', status: 'approved' },
    { id: 'x1', type: 'fact', status: 'approved' },
    { id: 'u1', type: 'fact', status: 'approved' },
    { id: 'ok', type: 'fact', status: 'approved' },
    { id: 'pe', type: 'fact', status: 'pending' },
    { id: 'co', type: 'conflict', status: 'approved' },
  ])};const c=newCompany({id:'c2',findings:fs});${entry === null ? 'delete DEC.facts.c2;' : `DEC.facts.c2=${J(entry)};`}
    const out=fs.map(f=>{const h=apprLine0(c,f);const d=document.createElement('div');d.innerHTML=h;const p=d.querySelector('[data-appr]');return[f.id,p?p.getAttribute('data-appr'):null,d.textContent]});
    return{in:[fs,${J(entry)}],out}})()`,
});
export const cases = [
  sync(true),
  sync(false),
  line(null),
  line({ tracked: false, map: {} }),
  line({
    tracked: true,
    map: {
      l1: { id: 'l1', status: 'approved', approval: appr({ legacy: true }) },
      s1: { id: 's1', status: 'pending' },
      x1: { id: 'x1', status: 'expired', approval: appr({ reviewBy: '2026-12-01' }) },
      u1: { id: 'u1', status: 'pending' },
      ok: { id: 'ok', status: 'approved', approval: appr() },
      pe: { id: 'pe', status: 'pending' },
    },
  }),
];
