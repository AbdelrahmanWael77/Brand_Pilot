/* Golden cases for web/src/lib/extract.ts: the rules engine that finds facts in sources (extract, line 2582).
   in[0] is the company before; out is { ret: number of new findings, after: the company after }. */
const J = JSON.stringify;
const run = (company, times = 1) => ({
  fn: 'extract',
  expr: `(()=>{const c=${company};const c0=JSON.parse(JSON.stringify(c));__reseed();let ret;for(let i=0;i<${times};i++)ret=extract(c);return{in:[c0,${times}],out:{ret,after:c}}})()`,
});
const co = (o) => `newCompany(${J({ id: 'c1', name: 'Test', ...o })})`;
const src = (id, kind, title, text, extra = {}) => ({ id, kind, title, text, date: '2026-12-01', ...extra });

const website = [
  '# Nile Clinics — family care in Cairo',
  '## About us',
  'Nile Clinics runs three family clinics in Cairo and Giza.',
  'Home',
  'Learn more',
  '## Our services',
  '- Dental care for children and adults',
  '- Skin care',
  '- 24/7 $99 +20 100 200 300',
  '[Button] Book a visit',
  '[Button] Book a visit',
  '[Button] Call us',
  '## Brand colours',
  'Primary #1F4FD6 and accent #E8833A on white',
  '## Pricing',
  'Start a 14-day free trial today, no card needed',
  'We are the best clinic in Egypt with 10,000+ customers',
].join('\n');

const arabic = [
  '# عيادات النيل',
  '## من نحن',
  'نقدم رعاية طبية للعائلات في القاهرة منذ 2009',
  '## الجمهور',
  'العائلات الشابة في القاهرة والإسكندرية',
  '## الأسعار',
  'تجربة مجانية لمدة 7 أيام',
  '## قيود',
  'لا نعد بنتائج مضمونة',
].join('\n');

export const cases = [
  run(`(()=>{const c=newCompany({id:'c1',demo:'flownest'});applyDemo(c);return c})()`),
  run(`(()=>{const c=newCompany({id:'c1',demo:'flownest'});applyDemo(c);return c})()`, 2),
  run(co({ sources: [src('s1', 'website', 'Home — https://nile.example', website, { url: 'https://nile.example' })] })),
  run(co({ sources: [src('s1', 'document', 'ملف الشركة', arabic)] })),
  run(co({
    sources: [
      src('s1', 'document', 'Sales deck', '## Offers\nTry it free for 14-day trial\n## Business model\nB2B subscription for clinics\n## Channels\nLinkedIn and WhatsApp'),
      src('s2', 'website', 'Pricing — https://x.example', '## Pricing\nEvery plan includes a 30-day trial for new teams'),
    ],
  })),
  run(co({
    kver: [{ n: 1, at: 1, count: 0, keys: [], added: 0, removed: 0 }],
    findings: [
      { id: 'f0', cat: 'overview', text: 'Existing overview', type: 'fact', status: 'approved', src: null, ev: 'x' },
      { id: 'u0', cat: 'tone', text: 'How should the brand sound?', type: 'unknown', status: 'pending' },
    ],
    sources: [src('s1', 'document', 'Notes', '## Overview\nExisting overview\n## Claims\nRanked number one in Egypt\n## Restrictions\nNever promise 100% results')],
  })),
  run(co({ sources: [src('s1', 'document', 'Empty', null), src('s2', 'document', 'Short', 'just a line without headings')] })),
];
