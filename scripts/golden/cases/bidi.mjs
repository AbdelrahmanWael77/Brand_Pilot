/* Golden cases for web/src/ui/bidi.ts: bd() (2308) and bidiPass() (3267–3274) in Arabic, recorded from the old page. */
const J = JSON.stringify;
const ar = (body) => `(()=>{const s0=S;S={lang:'ar',ui:{},companies:{},active:null};try{${body}}finally{S=s0}})()`;
const strs = ['زيارات Facebook 12% هذا الأسبوع', 'رابط https://flownest.io/pricing هنا', 'تجربة 14-day مجانية', 'الهاتف +20 100 123 4567', 'نسبة (GA4) و Search Console', 'كلها عربية', 'FlowNest', '/pricing: 54%'];
const html = [
  '<p>زيارات Facebook 12% هذا الأسبوع</p><p dir="ltr">Latin only 5%</p>',
  '<div><b>الموقع:</b> flownest.io · <span>آخر تحديث 9 Dec 2026, 10:56</span><input value="FlowNest 1"><textarea>GA4 data</textarea></div>',
  '<ul><li>الصفحة <bdi>/pricing</bdi> و <bdi>الصفحة /features هنا</bdi></li><li><code>x = 1</code> نص</li></ul>',
  '<h2>5 من 6 مصادر مضافة</h2><select><option>Last 28 days</option></select><svg><text>A 1</text></svg>',
];
export const cases = [
  ...strs.map((s) => ({ fn: 'bd', expr: ar(`return{in:[${J(s)}],out:bd(${J(s)})}`) })),
  ...html.map((h) => ({ fn: 'bidiPass', expr: ar(`const d=document.createElement('div');d.innerHTML=${J(h)};bidiPass(d);return{in:[${J(h)}],out:d.innerHTML}`) })),
];
