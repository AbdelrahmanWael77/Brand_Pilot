/* Golden cases for web/src/lib/portfolio.ts (portfolio, public/index.html 4933–4934): the project entries of a
   company CV grouped by industry and by service. Found by the owner-review screenshots (batch 1). */
const J = JSON.stringify;
const F = (id, text, status = 'approved', o = {}) => ({ id, cat: 'projects', text, status, type: 'fact', ...o });
const cases0 = [
  [],
  [F('a', 'Team rollout | Agencies | Boards | 2025 | Moved to one board'), F('b', 'Tracking | Agencies | Tasks | 2026 |'), F('c', 'Branch coordination | Retail | Reminders | 2024 | Daily checklists', 'pending'), F('d', 'Old one | Retail | Boards | 2020', 'rejected'), F('e', 'A question?', 'pending', { type: 'unknown' })],
  [F('a', 'Delivered a 2023 project without pipes'), F('b', 'مشروع | التجزئة | لوحات | 2025 | نتيجة'), F('c', 'No year | Logistics')],
  [{ id: 'x', cat: 'services', text: 'not a project', status: 'approved' }],
];
export const cases = cases0.map((findings) => ({
  fn: 'portfolio',
  expr: `(()=>{const c=newCompany({id:'c1',findings:${J(findings)}});const c0=JSON.parse(JSON.stringify(c));const P=portfolio(c);return{in:[c0],out:{pr:P.pr.map(p=>({...p,f:p.f.id})),ind:P.ind.map(i=>({n:i.n,c:i.c,rs:i.rs.map(p=>p.f.id)})),svc:P.svc.map(i=>({n:i.n,c:i.c,rs:i.rs.map(p=>p.f.id)})),noOut:P.noOut.map(p=>p.f.id),last:P.last}}})()`,
}));
