/* Golden cases for web/src/lib/dataParse.ts: the Data screen's parsing helpers (public/index.html 2505–2546)
   and cleanHour (public/schedule.js). Sample files are read here and embedded as text. */
import { readFileSync, readdirSync } from 'node:fs';

const J = JSON.stringify;
const rd = (f) => readFileSync('sample-data/' + f, 'utf8');
const call = (fn, args) => ({ fn, expr: `({in:${J(args)},out:${fn}(...${J(args)})})` });
/* Message builders read S.lang through L(): run them once in English and once in Arabic. */
const both = (fn, args) => ['en', 'ar'].map((lang) => ({
  fn,
  expr: `(()=>{const s0=S;S={lang:${J(lang)},companies:{},active:null};try{return{in:[${J(lang)},...${J(args)}],out:${fn}(...${J(args)})}}finally{S=s0}})()`,
}));
/* platformMap may throw: record the message (in both languages) instead. */
const pmap = (rows) => ['en', 'ar'].map((lang) => ({
  fn: 'platformMap',
  expr: `(()=>{const s0=S;S={lang:${J(lang)},companies:{},active:null};try{return{in:[${J(lang)},${J(rows)}],out:{ok:platformMap(${J(rows)})}}}catch(e){return{in:[${J(lang)},${J(rows)}],out:{err:e.message}}}finally{S=s0}})()`,
}));

const csvFiles = readdirSync('sample-data').filter((f) => f.endsWith('.csv'));
const nativeFiles = ['native/facebook-native.csv', 'native/instagram-native.csv'];
const parsedHead = (f) => `parseCSV(${J(rd(f))}).slice(0,1)[0].map(x=>x.trim().toLowerCase().replace(/\\s+/g,'_'))`;

const LI_ALL = [['Notes about this export'], ['Post title', 'Post link', 'Post type', 'Campaign name', 'Posted by', 'Created date', 'Campaign start date', 'Campaign end date', 'Audience', 'Impressions', 'Views', 'Offsite Views', 'Clicks', 'Click through rate (CTR)', 'Likes', 'Comments', 'Reposts', 'Follows', 'Engagement rate', 'Content Type'],
  ['Spring   launch\nnew app', 'https://lnkd.in/1', 'Organic', '', 'Ana', '11/03/2026', '', '', 'All', '1,234', '', '', '45', '0.03', '20', '4', '2', '0', '0.05', 'Image'],
  ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
  ['نشر عربي', 'https://lnkd.in/2', 'Organic', 'Q4', 'Ana', '11/14/2026', '', '', 'All', '300', '', '', '', '', '', '', '', '', '', 'Text']];
const LI_METRICS = [['Date', 'Impressions (organic)', 'Impressions (sponsored)'], ['11/01/2026', '10', '0']];
const IG_DAILY = [['Post ID', 'Publish time', 'Account username', 'Reach', 'Date', 'Likes'], ['1', '11/02/2026 10:00', 'x', '5', '11/02/2026', '1']];

const rec = (o) => ({ kind: 'meta', rows: 10, skipped: 0, why: {}, capped: 0, ...o });

export const cases = [
  call('parseCSV', ['﻿a,b,c\r\n1,"x, y",3\r\n\r\n,,\r\n4,"say ""hi""",6\n7,"multi\nline",9']),
  call('parseCSV', ['only header']),
  ...csvFiles.map((f) => ({ fn: 'detectKind', expr: `(()=>{const h=${parsedHead(f)};return{in:[h],out:detectKind(h)}})()` })),
  call('detectKind', [['foo', 'bar']]),
  call('detectKind', [['date', 'status']]),
  ...['2026-11-03', '2026-02-30', '2026-13-01', '2024-02-29', '26-11-03', ''].map((d) => call('realDate', [d])),
  ...['٢٠٢٦/١١/٠٣', '۱۲۳۴', 'abc 12'].map((d) => call('latinDigits', [d])),
  ...['2026-11-03', '2026/1/3 14:05', '03/11/2026', '11/3/2026 14:05', '3.11.2026', '٠٣/١١/٢٠٢٦', '2026-11-03T09:30:00Z', 'Nov 3', '', null].map((d) => call('dateParts', [d])),
  ...['1,234', '1 234', '1 234,5', '12,34', '1٬234.5', '٣٫٥', '', 'abc', '-7', '0.5', '1,234,567.25'].map((v) => call('numVal', [v])),
  ...[' Post  Link ', null, 'Created\tDate'].map((v) => call('hn', [v])),
  ...['x', '', 'abcdefghijklmnop'.repeat(50)].map((t) => call('impSig', [t])),
  ...[0, 7, 23, 24, -1, 7.5, '7', '19:00', '7 PM', '12 am', '13 pm', '7:61', '', null, ' 09:30:15 '].map((v) => ({ fn: 'cleanHour', expr: `({in:[${J(v)}],out:BPSchedule.cleanHour(${J(v)})??'__undef'})` })),
  ...nativeFiles.map((f) => ({ fn: 'platformMapFile', expr: `(()=>{const t=${J(rd(f))};return{in:[t],out:platformMap(parseCSV(t))}})()` })),
  ...pmap(LI_ALL),
  ...pmap(LI_METRICS),
  ...pmap(IG_DAILY),
  ...pmap([['date', 'platform', 'reach', 'engagements'], ['2026-11-01', 'facebook', '1', '2']]),
  call('impPl', [{ plat: 'linkedin' }]), call('impPl', [{ plats: ['facebook', ''] }]), call('impPl', [{ kind: 'ga4' }]),
  call('impOn', [{ plats: ['facebook'] }, 'instagram']), call('impOn', [{ plats: ['facebook'] }, 'facebook']), call('impOn', [{ kind: 'meta' }, 'linkedin']),
  ...[rec({ plats: ['facebook', 'instagram'] }), rec({ plats: [] }), { kind: 'ga4' }, rec({ plats: ['', 'x'] })].flatMap((i) => both('kindLbl', [i])),
  ...[[rec({ plats: ['facebook', 'instagram'] }), 'facebook'], [rec({ plats: ['facebook'] }), 'facebook'], [{ kind: 'ga4' }, 'facebook'], [rec({ plats: ['instagram'] }), '']].flatMap((a) => both('cardNote', a)),
  ...[rec({ plat: 'facebook', dord: 'dmy', dassumed: true }), rec({ plat: 'instagram', dord: 'mdy', dassumed: true }), rec({ plat: 'linkedin', dord: 'mdy' }), rec({ dord: 'dmy' }), rec({})].flatMap((i) => both('impInfo', [i])),
  ...[rec({ dord: 'mdy', dassumed: true }), rec({ dord: 'mdy' }), rec({ dord: 'dmy', dassumed: true }), rec({ dord: 'dmy' }), rec({})].flatMap((i) => both('impDate', [i])),
  ...[rec({ why: { date: 2, number: 1 } }), rec({ why: { required: 1, negative: 3 } }), rec({})].flatMap((i) => both('impWhy', [i])),
  ...[rec({ skipped: 3, why: { date: 3 } }), rec({ capped: 12 }), rec({ plat: 'linkedin', dord: 'mdy', skipped: 1, why: { required: 1 }, capped: 2 }), rec({})].flatMap((i) => both('impNote', [i])),
  { fn: 'SCH', expr: '({in:[],out:SCH})' },
];
