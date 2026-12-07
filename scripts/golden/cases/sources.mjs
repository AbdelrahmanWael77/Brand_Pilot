/* Golden cases for web/src/lib/sources.ts and web/src/lib/pdf.ts, plus the DEMO material itself (copied as data). */
const J = JSON.stringify;
const mut = (fn, company, call, extraIn = []) => ({
  fn,
  expr: `(()=>{const c=${company};const c0=JSON.parse(JSON.stringify(c));__reseed();const ret=${call};return{in:[c0,...${J(extraIn)}],out:{ret,after:c}}})()`,
});
const co = (o = {}) => `newCompany(${J({ id: 'c1', name: 'Nile', ...o })})`;
/* presentation-form Arabic in visual order (as some browser-printed PDFs store it), with Latin and digit runs */
const PF = [
  'ﺔﻛﺮﺸﻟﺍ ﻦﻋ',
  'FlowNest 2026 ﺔﻛﺮﺷ',
  'ﺓﺮﻫﺎﻘﻟﺍ ﻲﻓ 3 ﻉﻭﺮﻓ',
  'ﯽﻓ ﻪﮐ',
  'plain English line',
  'نص عربي عادي',
];
export const cases = [
  { fn: 'DEMO', expr: '({in:[],out:DEMO})' },
  ...PF.map((x) => ({ fn: 'pdfLine', expr: `({in:[${J(x)}],out:pdfLine(${J(x)})})` })),
  mut('addSource', co(), `addSource(c,'Page','website','<h1>Nile</h1><p>Clinics &amp; care</p><button>Book</button>')`, ['Page', 'website', '<h1>Nile</h1><p>Clinics &amp; care</p><button>Book</button>']),
  mut('addSource', co(), `addSource(c,'Long','document','${'a'.repeat(10)}'.repeat(21000))`, ['Long', 'document', 'a'.repeat(210000)]),
  mut('addSource', co(), `addSource(c,'Demo','document','text',true)`, ['Demo', 'document', 'text', true]),
  mut('addSource', co(), `addSource(c,'Empty','document',null)`, ['Empty', 'document', null]),
  mut('addText', co(), `addText(c,'Bin','document','\\u0001\\u0002\\u0003abc')`, ['Bin', 'document', '\u0001\u0002\u0003abc']),
  mut('addText', co(), `addText(c,'Blank','document','   ')`, ['Blank', 'document', '   ']),
  mut('addText', co(), `addText(c,'Notes','document','# Notes\\n## About\\nWe run clinics.')`, ['Notes', 'document', '# Notes\n## About\nWe run clinics.']),
  mut('applyDemo', `newCompany({id:'c1',demo:'flownest'})`, 'applyDemo(c)'),
  mut('applyDemo', `(()=>{const c=newCompany({id:'c1',demo:'flownest',name:'Mine',industry:'Kept'});applyDemo(c);return c})()`, 'applyDemo(c)'),
];
