/* Golden cases for web/src/lib/brand.ts and the company load migrations (newCompany). */
const J = JSON.stringify;
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==';
const PNG2 = 'data:image/png;base64,R0lGODlhAQABAAAAACw=';
const base = (extra = {}) => ({
  id: 'c1', name: 'Nile', media: [], findings: [], campaigns: [],
  brand: { colors: ['#1D4ED8', '#4338CA', '#0F172A', '#FFFFFF', '#38BDF8'] }, ...extra,
});
/* A call that may change the company: records the company before (in[0]), the return value and the company after. */
const mut = (fn, company, call, extraIn = []) => ({
  fn,
  expr: `(()=>{const c=${J(company)};const c0=JSON.parse(JSON.stringify(c));const ret=${call};return{in:[c0,...${J(extraIn)}],out:{ret,after:c}}})()`,
});
const pure = (fn, args, call) => ({ fn, expr: `({in:${J(args)},out:${call}})` });

const logo = (id, data = PNG) => ({ id, name: 'Logo', data, logo: true });
const colorsF = { id: 'f1', cat: 'brandid', web: 'brand', brandKind: 'colors', colors: ['#112233', '#445566', '#778899'], ink: '#101010', surface: '#FAFAFA', status: 'approved' };
const fontF = { id: 'f2', cat: 'brandid', web: 'brand', brandKind: 'font', font: 'Playfair Display', status: 'approved' };
const logoF = { id: 'f3', cat: 'brandid', web: 'brand', brandKind: 'logo', logo: 'm1', lum: 0.3, tone: 'dark', box: false, status: 'approved' };

const brandReply = {
  url: 'https://nile.example/',
  colors: [{ hex: '#1f4fd6', uses: 9, from: '.btn' }, { hex: '#E8833A', uses: 4, from: 'a:hover' }, { hex: 'nothex', uses: 1 }],
  neutrals: [{ hex: '#111111', uses: 20, role: 'ink', from: 'body' }, { hex: '#ffffff', uses: 30, role: 'surface', from: 'body' }],
  fonts: [{ family: 'Inter', role: 'heading', from: 'h1' }, { family: ' Plus Jakarta Sans ', role: 'body', from: 'body' }],
  logosPng: [
    { key: 'k1', png: PNG, url: 'https://nile.example/logo.svg', from: 'header img', hint: 'header', meas: { lum: 0.2, tone: 'dark', box: false } },
    { key: 'k2', png: PNG2, url: '', from: 'inline svg', recoloured: true, meas: { lum: 0.9, tone: 'light', box: true } },
  ],
};

export const cases = [
  mut('brandLogos', base({ media: [logo('m1')], brand: { colors: [], logo: 'm1', from: { logo: 'f9' } } }), 'brandLogos(c)'),
  mut('brandLogos', base({ media: [logo('m1'), { id: 'm2', name: 'photo', data: PNG }], brand: { colors: [], logos: [{ id: 'm1', use: 'auto' }, { id: 'm2', use: 'auto' }, { id: 'gone', use: 'dark' }] } }), 'brandLogos(c)'),
  mut('brandLogos', base({ media: ['a', 'b', 'c', 'd', 'e'].map((x) => logo(x)), brand: { colors: [], logos: ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, use: 'auto' })) } }), 'brandLogos(c)'),
  mut('applyBrand', base({ findings: [colorsF] }), 'applyBrand(c,c.findings[0])'),
  mut('applyBrand', base({ findings: [{ ...colorsF, colors: ['#112233'], ink: 'bad' }] }), 'applyBrand(c,c.findings[0])'),
  mut('applyBrand', base({ findings: [fontF] }), 'applyBrand(c,c.findings[0])'),
  mut('applyBrand', base({ media: [logo('m1')], findings: [logoF] }), 'applyBrand(c,c.findings[0])'),
  mut('brandOk', base({ findings: [{ ...colorsF, colors: [] }] }), 'brandOk(c,c.findings[0],true)'),
  mut('brandOk', base({ findings: [logoF] }), 'brandOk(c,c.findings[0],true)'),
  mut('brandOk', base({ media: ['a', 'b', 'c', 'd', 'm1'].map((x) => logo(x)), brand: { colors: [], logos: ['a', 'b', 'c', 'd'].map((id) => ({ id, use: 'auto' })) }, findings: [logoF] }), 'brandOk(c,c.findings[0],true)'),
  mut('brandOk', base({ media: [logo('m1')], findings: [logoF] }), 'brandOk(c,c.findings[0],true)'),
  mut('brandOk', base({ findings: [{ id: 'x', cat: 'overview', text: 'hi' }] }), 'brandOk(c,c.findings[0],true)'),
  mut('brandAdd', base(), `brandAdd(c,${J(brandReply)},'https://nile.example')`, [brandReply, 'https://nile.example']),
  mut('brandAdd', base({ findings: [{ id: 'old', cat: 'brandid', web: 'brand', brandKind: 'colors', status: 'pending', colors: ['#000000'] }, { id: 'ap', cat: 'brandid', web: 'brand', brandKind: 'font', status: 'approved', font: 'Plus Jakarta Sans', orig: 'Plus Jakarta Sans' }] }), `brandAdd(c,${J(brandReply)},'https://nile.example')`, [brandReply, 'https://nile.example']),
  mut('deEntCo', base({ findings: [{ id: 'f1', text: 'It&rsquo;s &amp; ours', ev: '&quot;quote&quot;' }, { id: 'f2', text: 'plain' }], sources: [{ id: 's1', text: 'Caf&eacute; &#039;Nile&#039;' }] }), 'deEntCo(c)'),
  ...['Inter', 'Playfair Display', 'Nunito', 'Noto Sans Arabic', 'Amiri', 'Comic Neue', '', 'Source Serif Pro', 'PT Sans'].map((f) => pure('brandFont', [f], `brandFont(${J(f)})`)),
  mut('mediaOf', base({ media: [logo('m1'), { id: 'm2', name: 'p', data: PNG }, { id: 'm3', name: 'lib', data: PNG, lib: true }] }), 'mediaOf(c)'),
  mut('logoUsed', base({ media: [logo('m1'), logo('m2'), logo('m3'), logo('m4')], brand: { colors: [], logos: [{ id: 'm1', use: 'auto' }] }, campaigns: [{ brief: { logos: ['m2'] } }], findings: [{ id: 'f', logo: 'm3' }] }), "['m1','m2','m3','m4'].map(id=>logoUsed(c,id))"),
  mut('lmeta', base({ media: [{ ...logo('m1'), lum: 0.5, tone: 'mid', box: true }], brand: { colors: [], logos: [{ id: 'm1', use: 'dark', lum: 0.1 }] } }), "lmeta(c,'m1')"),
  mut('bInUse', base({ media: [logo('m1')], brand: { colors: [], logos: [{ id: 'm1', use: 'auto', from: 'f3' }], from: { colors: 'f1' } }, findings: [colorsF, fontF, logoF] }), 'c.findings.map(f=>bInUse(c,f))'),
  {
    fn: 'newCompany',
    expr: `(()=>{const o=${J({
      name: 'Nile', id: 'c9',
      data: { meta: [{ date: '2026-01-01', platform: 'facebook', format: 'video' }], ga4: [], gsc: [], leads: [] },
      media: [logo('m1')], brand: { colors: ['#000000'], logo: 'm1' },
      findings: [{ id: 'f1', text: 'A &amp; B', ev: 'x' }], sources: [{ id: 's1', text: '&lt;b&gt;' }],
      campaigns: [{ name: 'Grow leads from LinkedIn with a clear offer for the', recTitle: 'Grow leads from LinkedIn with a clear offer for the clinic owners' }, { name: 'Short', recTitle: 'Short' }],
      zz: 1,
    })};const o0=JSON.parse(JSON.stringify(o));return{in:[o0],out:newCompany(o)}})()`,
  },
];
