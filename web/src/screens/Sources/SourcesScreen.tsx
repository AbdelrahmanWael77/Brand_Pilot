/* Company sources (view `onboard`), ported from V.onboard in public/index.html (3377–3451): add a source (website
   address, pasted text or files), the sources with what each one gave, the brand identity designs start from, and the
   company profile. Website reading (Task 9) and fact finding (Task 10) plug in through the props of AddSourceBox. */
import { useEffect, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { brandFont, brandLogos, FONT_LBL, mediaOf } from '../../lib/brand.ts';
import { kSrcS } from '../../lib/knowledge.ts';
import { PDF_WHY, readPdf } from '../../lib/pdf.ts';
import { CURS, cur, DEFN, fileKind, SRC_ACCEPT, SRC_FILE_MAX, SRCK, textKind } from '../../lib/sources.ts';
import { isUrl } from '../../lib/text.ts';
import { readDataUrl } from '../../lib/logoPrep.ts';
import type { Company } from '../../state/company.ts';
import { useApp } from '../../state/store.ts';
import { Icon } from '../../ui/Icon.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { toast } from '../../ui/toast.ts';
import type { Msg } from '../Know/knowActions.ts';
import { useKnow } from '../Know/useKnow.ts';
import { addImage, addTextMsgs, addUnreadable, delSrc, loadDemo, pasteText, setBasic } from './sourceActions.ts';
import { ReadTracker, SitePicker } from './ReadTracker.tsx';
import { useWork } from '../../state/work.ts';
import { brandScan, scan } from '../../state/website.ts';
import { aiAgain, aiOn, autoDiscover, discover } from '../../state/discover.ts';
import { AiNote, DiscDoneNote } from './WorkNotes.tsx';
import { importFiles } from '../Data/dataActions.ts';

type L = (en: string, ar?: string) => string;
const say = (L: L, msgs: Msg[]) => msgs.forEach((m) => { if (m) toast(L(m.text[0], m.text[1]), m.kind); });

/** Runs an action on the active company and shows all its messages. */
function useRunMany() {
  const { L, c } = useKnow();
  const update = useApp((s) => s.updateCompany);
  return (fn: (c: Company) => Msg[]) => {
    let msgs: Msg[] = [];
    update(c.id, (x) => { msgs = fn(x); });
    say(L, msgs);
  };
}

/** home: the Home setup box (old addBox(c, true)), which also asks for the company name while it is the default. */
export function AddSourceBox({ onWebsite, onAdded, home = false }: { onWebsite?(url: string): void; onAdded?(): void; home?: boolean }) {
  const { L, lang, c } = useKnow();
  const runMany = useRunMany();
  const [v, setV] = useState('');
  const [nm, setNm] = useState('');
  const askName = home && (!c.name || DEFN.includes(c.name));
  const [drag, setDrag] = useState(false);
  const u = isUrl(v);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const t = v.trim(), name = nm.trim();
    if (askName && name) { runMany((x) => { x.name = name.slice(0, 80); return []; }); setNm(''); }
    if (!t) return toast(L('Paste your website address or some text first — or add files.', 'الصق عنوان موقعك أو نصاً أولاً — أو أضف ملفات.'), 'err');
    if (isUrl(t)) {
      const url = /^https?:\/\//i.test(t) ? t : 'https://' + t;
      runMany((c) => { c.website = url; return []; });
      setV('');
      onWebsite?.(url);
      return;
    }
    let ok = false;
    runMany((c) => { const r = pasteText(c, t, L('Pasted text', 'نص ملصوق')); ok = r.ok; return r.msgs; });
    if (ok) { setV(''); onAdded?.(); }
  };

  const files = async (list: FileList | File[]) => {
    for (const f of [...list]) {
      const k = fileKind(f.name);
      if (k === 'image') {
        if (f.size > 5e5) { toast(f.name + ': ' + L('image over 500 KB. Pictures are saved inside the company, which has a size limit — use a smaller image.', 'الصورة أكبر من 500 ك.ب. تُحفظ الصور داخل الشركة ولها حد للحجم — استخدم صورة أصغر.'), 'err'); continue; }
        const d = await readDataUrl(f);
        runMany((c) => [addImage(c, f.name, d)]);
      } else if (k === 'data') {
        /* performance exports are imported as on the Data screen (the old files action); an unrecognised JSON file
           is kept as a text source */
        if (await importFiles(c.id, [f], { L, lang })) onAdded?.();
      } else if ((k === 'text' || k === 'html') && f.size > SRC_FILE_MAX) {
        toast(f.name + ': ' + L('file over 5 MB — too large to read here.', 'الملف أكبر من 5 ميغابايت — أكبر من أن يُقرأ هنا.'), 'err');
      } else if (k === 'text' || k === 'html') {
        const t = await f.text();
        let ok = false;
        runMany((c) => { const r = addTextMsgs(c, f.name, textKind(f.name), t); ok = r.ok; return r.msgs; });
        if (ok) onAdded?.();
      } else if (k === 'pdf') {
        const r = await readPdf(f, (p, n) => toast(f.name + ': ' + L(`reading page ${p} of ${n}…`, `جارٍ قراءة الصفحة ${p} من ${n}…`)));
        if (!r.ok) { toast(f.name + ': ' + L(PDF_WHY[r.why][0], PDF_WHY[r.why][1]), 'err'); continue; }
        let ok = false;
        runMany((c) => {
          const a = addTextMsgs(c, f.name, /cv|profile|portfolio|project|case/i.test(f.name) ? 'portfolio' : 'document', r.text);
          ok = a.ok;
          return a.ok ? [...a.msgs, { text: [f.name + `: text read from ${r.pages} page(s).`, f.name + `: تمت قراءة النص من ${r.pages} صفحة.`], kind: 'ok' }] : a.msgs;
        });
        if (ok) onAdded?.();
      } else {
        runMany((c) => [addUnreadable(c, f.name)]);
      }
    }
  };
  const onFiles = (e: ChangeEvent<HTMLInputElement>) => { const l = e.target.files; if (l) void files([...l]); e.target.value = ''; };
  const onDrop = (e: DragEvent<HTMLFormElement>) => { e.preventDefault(); setDrag(false); if (e.dataTransfer?.files.length) void files(e.dataTransfer.files); };

  return (
    <form className={'ab2' + (drag ? ' drag' : '')} id="ib" onSubmit={submit} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false); }} onDrop={onDrop}>
      {askName && (
        <label className="f ab2-n">
          <span>{L('Company name', 'اسم الشركة')}<span className="muted small">{L('optional — taken from the website', 'اختياري — يؤخذ من الموقع')}</span></span>
          <input name="name" dir="auto" maxLength={80} placeholder={L('e.g. MD Labs', 'مثال: MD Labs')} value={nm} onChange={(e) => setNm(e.target.value)} />
        </label>
      )}
      <label className="ab2-l" htmlFor="ibv">{L('Your website — or any text about your business', 'موقعك — أو أي نص عن نشاطك')}</label>
      <div className="ab2-r">
        <span className="ab2-ic" aria-hidden="true"><Icon name={u ? 'globe' : 'file'} size={18} /></span>
        <textarea id="ibv" name="v" rows={1} dir="auto" aria-describedby="ab2-h" placeholder="yourcompany.com" value={v}
          onChange={(e) => { setV(e.target.value); e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 240) + 'px'; }} />
        <button className="btn pri"><span>{u || !v.trim() ? L('Read my website', 'اقرأ موقعي') : L('Add this text', 'أضف هذا النص')}</span><Icon name="next" size={15} /></button>
      </div>
      <p id="ab2-h" className="ab2-h">{L('A website is read page by page — you choose the pages, usually under a minute. Pasted text from a profile, brochure or about page works too.', 'يُقرأ الموقع صفحة صفحة — تختار أنت الصفحات، وعادةً في أقل من دقيقة. يعمل أيضاً النص الملصوق من ملف تعريفي أو كتيّب أو صفحة «من نحن».')}</p>
      <label className="ab2-drop"><Icon name="upload" size={18} />
        <span><b>{L('Add files', 'أضف ملفات')}</b> · {L('company profile, brand guide, plans (PDF or text). CSV / Excel results go to Your data.', 'ملف تعريفي، دليل العلامة، خطط (PDF أو نص). نتائج CSV / Excel تذهب إلى بياناتك.')}</span>
        <input type="file" multiple accept={SRC_ACCEPT} className="sr-only" onChange={onFiles} />
      </label>
    </form>
  );
}

function SourceRows({ aiMenu }: { aiMenu?(id: string): React.ReactNode }) {
  const { L, c, run } = useKnow();
  const nav = useNavigate();
  if (!c.sources.length) return <p className="ks-empty">{L('No sources yet. Start with your website — it is usually the richest one.', 'لا مصادر بعد. ابدأ بموقعك — فهو عادةً أغنى المصادر.')}</p>;
  return (
    <ul className="srl sr2">
      {c.sources.map((s) => {
        const [k, en, ar] = SRCK[String(s.kind)] || ['file', String(s.kind || 'Source'), String(s.kind || 'مصدر')];
        const F = c.findings.filter((f) => f.src === s.id && f.status !== 'rejected'), ok = F.filter((f) => f.status === 'approved').length, pend = F.length - ok;
        const t = String(s.title || ''), cut = t.search(/\s[—-]\s+https?:\/\//), nm = cut > 0 ? t.slice(0, cut) : t, url = cut > 0 ? kSrcS(t.slice(cut).replace(/^\s[—-]\s+/, '')) : '';
        const meta = [L(en, ar), s.aiAt ? L('Read by AI', 'قرأه الذكاء الاصطناعي') : '', `${L('added', 'أُضيف')} ${s.date || ''}`].filter(Boolean).join(' · ');
        return (
          <li key={s.id} className="sr">
            <i className="sr-i" aria-hidden="true"><Icon name={k} size={18} /></i>
            <div className="sr-b">
              <p className="sr-t" dir="auto">{nm}</p>
              {url && <p className="sr-u" dir="ltr">{url}</p>}
              <p className="sr-m">
                <span>{meta}</span>
                {!s.text && <span className="kchip pend">{L('Text not readable — paste it', 'النص غير مقروء — الصقه')}</span>}
                {s.cut && <span className="kchip pend">{L('First part only', 'الجزء الأول فقط')}</span>}
                {s.demo && <span className="badge b-syn">{L('Synthetic', 'تجريبي')}</span>}
              </p>
            </div>
            <div className="sr-n">
              {F.length ? <>
                <button className="lk" onClick={() => nav('/know')}>{L(`${F.length} facts`, `${F.length} حقيقة`)}</button>
                <span className={pend ? 'sr-p' : ''}>{pend ? L(`${pend} to check`, `${pend} للتحقق`) : L('all confirmed', 'كلها مؤكدة')}</span>
              </> : <span>{s.text ? (s.an ? L('No facts found', 'لم تُوجد حقائق') : L('Not analysed yet', 'لم يُحلَّل بعد')) : '—'}</span>}
            </div>
            <details className="kmenu sr-a">
              <summary className="btn sm ghost" aria-label={`${L('Actions for', 'إجراءات لـ')} ${nm}`} title={L('More actions', 'إجراءات أخرى')}>⋯</summary>
              <div className="kmenu-p">
                {aiMenu?.(s.id)}
                <button className="kmenu-d" onClick={() => run((x) => delSrc(x, s.id))}><Icon name="x" size={14} /><span>{L('Remove source', 'أزل المصدر')}</span></button>
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}

function BrandCard({ onScan, busy }: { onScan?(): void; busy?: boolean }) {
  const { L, c } = useKnow();
  const nav = useNavigate();
  const cc = structuredClone(c);
  const b = cc.brand, logos = brandLogos(cc).map((v) => c.media.find((m) => m.id === v.id)).filter(Boolean) as Company['media'];
  const nm = [L('Primary', 'أساسي'), L('Secondary', 'ثانوي'), L('Dark text', 'نص داكن'), L('Light background', 'خلفية فاتحة'), L('Accent', 'مميز')];
  const fm = brandFont(b.font), web = /^https?:\/\//i.test(String(c.website || '').trim());
  const from = (b.from || {}) as Record<string, string | null | undefined>;
  const srcOf = () => {
    if (from.colors === 'user') return L('set by you', 'حدّدتها أنت');
    const f = from.colors && c.findings.find((x) => x.id === from.colors);
    return f ? L('from: ', 'من: ') + '“' + f.text + '”' + (f.status === 'approved' ? '' : ' · ' + L('since rejected, still in use', 'رُفضت لاحقاً وما زالت مستخدمة')) : L('default', 'افتراضي');
  };
  const review = () => { nav('/know'); setTimeout(() => document.getElementById('k-brandcat')?.scrollIntoView?.({ block: 'start' }), 0); };
  return (
    <section className="ks bc" aria-labelledby="bc-h">
      <header className="ks-h">
        <h2 id="bc-h">{L('Your brand identity', 'هوية علامتك')}</h2>
        <span className="sp"></span>
        {web && onScan && <button className="btn sm" onClick={onScan} disabled={busy}><Icon name="search" size={15} />{L('Find it on my website', 'ابحث عنها في موقعي')}</button>}
        <button className="btn sm" onClick={review}>{L('Review and edit', 'راجع وعدّل')}</button>
      </header>
      <p className="muted">{L('Every design starts from this: these colours, this font and your real logo file — the logo is never redrawn.', 'كل تصميم يبدأ من هذا: هذه الألوان وهذا الخط وملف شعارك الحقيقي — لا يُعاد رسم الشعار أبداً.')}</p>
      <div className="bc-g">
        <div className="bc-b bc-logo">
          <span className="bc-l">{L('Logo', 'الشعار')}</span>
          {logos.length ? logos.map((m) => <span key={m.id} className={'bc-lt' + ((m.lum ?? 0) > 0.6 ? ' dk' : '')}><img src={m.data} alt={L('Logo', 'الشعار') + ' — ' + (m.name || '')} /></span>)
            : <span className="bc-none">{L('No logo yet — your company name is written instead.', 'لا شعار بعد — يُكتب اسم شركتك بدلاً منه.')}</span>}
        </div>
        <div className="bc-b bc-cols">
          <span className="bc-l">{L('Colours', 'الألوان')} <span className="muted">· {srcOf()}</span></span>
          {b.colors.map((h, i) => <div key={i} className="bc-c"><span style={{ background: h }} aria-hidden="true"></span><b>{nm[i]}</b><code dir="ltr">{h}</code></div>)}
        </div>
        <div className="bc-b bc-font">
          <span className="bc-l">{L('Font', 'الخط')}</span>
          <span className={'bc-aa ' + fm.key} aria-hidden="true">Aa أب</span>
          <b dir="auto">{b.font ? b.font : L('No font found yet', 'لم يُعثر على خط بعد')}</b>
          <span>{L('Designs use', 'تستخدم التصاميم')}: {L(FONT_LBL[fm.key][0], FONT_LBL[fm.key][1])}</span>
        </div>
      </div>
      {busy && <p className="kr-s" role="status">{L('Looking for colours, font and logo on the website…', 'جارٍ البحث عن الألوان والخط والشعار في الموقع…')}</p>}
    </section>
  );
}

function ProfileForm() {
  const { L, c, run } = useKnow();
  const inp = (k: string, label: string, ph = '', type = 'text') => {
    const v = k.startsWith('s.') ? (c.socials as Record<string, string>)[k.slice(2)] : String((c as Record<string, unknown>)[k] ?? '');
    return (
      <label className="f">{label}
        <input key={k + ':' + v} type={type} defaultValue={v} placeholder={ph} dir="auto"
          onBlur={(e) => { const nv = e.target.value; if (nv.trim() === v) return; run((x) => setBasic(x, k, nv)); }} />
      </label>
    );
  };
  const open = !c.name || DEFN.includes(c.name) || !c.objective;
  const cu = cur(c);
  return (
    <details className="ks kprof" open={open || undefined}>
      <summary className="ks-h"><h2>{L('Company profile', 'ملف الشركة')}</h2><span className="muted" dir="auto">{[c.name, c.industry].filter(Boolean).join(' · ')}</span><span className="sp"></span><Icon name="chev" size={18} /></summary>
      <div className="stack" style={{ marginTop: 12 }}>
        <div className="grid g3">
          {inp('name', L('Company name', 'اسم الشركة'))}
          {inp('industry', L('Industry', 'المجال'))}
          {inp('objective', L('Main business objective', 'هدف العمل الرئيسي'), L('e.g. more qualified enquiries from Cairo SMBs', 'مثال: استفسارات مؤهلة أكثر'))}
        </div>
        <div className="grid g3">
          {inp('website', L('Website', 'الموقع'), 'https://', 'url')}
          <label className="f">{L('Currency of your spend figures', 'عملة أرقام الإنفاق')}
            <select value={cu} onChange={(e) => run((x) => setBasic(x, 'currency', e.target.value))}>
              {(CURS.includes(cu) ? CURS : [cu, ...CURS]).map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
        </div>
        <div className="grid g3">
          {inp('s.facebook', 'Facebook', 'https://', 'url')}
          {inp('s.instagram', 'Instagram', 'https://', 'url')}
          {inp('s.linkedin', 'LinkedIn', 'https://', 'url')}
        </div>
        <p className="kr-s">{L('A profile URL identifies the account. It does not grant access to private analytics — import exports or connect them under Data (bottom of the menu).', 'رابط الحساب يعرّف به فقط ولا يمنح صلاحية للتحليلات الخاصة — استورد التصديرات أو اربطها من البيانات (أسفل القائمة).')}</p>
      </div>
    </details>
  );
}

export function SourcesScreen() {
  const { L, lang, c } = useKnow();
  const runMany = useRunMany();
  const nav = useNavigate();
  const demo = useApp((s) => s.demo);
  const [adding, setAdding] = useState(false);
  const [picker, setPicker] = useState(false);
  const site = useWork((w) => w.site);
  const brandBusy = useWork((w) => w.brandBusy === c?.id);
  const aiIsOn = useWork((w) => w.ai === true);
  const aiBusy = useWork((w) => !!w.aiRead);
  const discBusy = useWork((w) => !!w.disc);
  useEffect(() => { void aiOn(); }, []);
  const tracking = useWork((w) => (!!w.rd && w.rd.cid === c?.id) || (!!w.disc && w.disc.cid === c?.id) || w.aiWait === c?.id || (!!w.aiRead && w.aiRead.cid === c?.id));
  /* the page picker opens by itself when a website offers pages to choose (old: MODAL after scan): adjusted during
     render when the offer changes, React's pattern for state that follows other state */
  const offer = site && site.st === 'pick' && site.cid === c?.id ? site.url : null;
  const [seenOffer, setSeenOffer] = useState<string | null>(null);
  if (offer !== seenOffer) {
    setSeenOffer(offer);
    if (offer) setPicker(true);
  }
  if (!c) return null;
  const rdDone = (next: 'know' | '') => {
    const w = useWork.getState();
    useWork.setState({ rd: null, ...(w.site && w.site.st === 'done' ? { site: null } : {}) });
    if (next) nav('/' + next); else setTimeout(() => document.getElementById('ibv')?.focus(), 0);
  };
  const F = c.findings, P = F.filter((f) => f.status === 'pending').length;
  const media = mediaOf(c);
  return (
    <>
      <PageHeader title={L('Company sources', 'مصادر الشركة')} lede={L('What BrandPilot learns your company from.', 'ما يتعلّم منه BrandPilot عن شركتك.')}>
        {demo && !!c.demo && !c.sources.length && <button className="btn" onClick={() => runMany((x) => loadDemo(x, L, lang))}>{L('Load synthetic demo materials', 'حمّل المواد التجريبية')}</button>}
        {F.length > 0 && <button className="btn pri" onClick={() => nav('/know')}>{P ? L(`Review ${P} in Company info`, `راجع ${P} في معلومات الشركة`) : L('Open Company info', 'افتح معلومات الشركة')}</button>}
      </PageHeader>
      <DiscDoneNote />
      <AiNote />
      {tracking ? <ReadTracker onPick={() => setPicker(true)} onDone={rdDone} /> : (!c.sources.length || adding) && (
        <section className="ib-card" aria-labelledby="ib-h">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2 id="ib-h">{L('Add a source', 'أضف مصدراً')}</h2>
            {c.sources.length > 0 && <button className="btn sm ghost" onClick={() => setAdding(false)}>{L('Close', 'أغلق')}</button>}
          </div>
          <AddSourceBox onWebsite={(url) => void scan(c.id, url)} onAdded={() => autoDiscover(c.id)} />
        </section>
      )}
      <div className="src-g">
        <section className="ks" aria-labelledby="sr-h">
          <header className="ks-h">
            <h2 id="sr-h">{L('Your sources', 'مصادرك')} <span className="muted">({c.sources.length})</span></h2>
            <span className="sp"></span>
            <button className="btn sm ghost" onClick={() => discover(c.id)} disabled={!c.sources.some((s) => s.text) || discBusy}>{F.length ? L('Read all again', 'اقرأ الكل مجدداً') : L('Read my sources', 'اقرأ مصادري')}</button>
            {c.sources.length > 0 && !adding && <button className="btn sm pri" onClick={() => setAdding(true)}><Icon name="plus" size={15} />{L('Add a source', 'أضف مصدراً')}</button>}
          </header>
          <SourceRows aiMenu={(id) => {
            const s = c.sources.find((x) => x.id === id);
            if (!s || !s.text || !aiIsOn) return null;
            return <button className="kmenu-d kmenu-n" onClick={() => void aiAgain(c.id, id)} disabled={aiBusy || discBusy}><Icon name="spark" size={14} /><span>{s.aiAt ? L('Analyse again with AI', 'حلّل مجدداً بالذكاء الاصطناعي') : L('Read with AI', 'اقرأ بالذكاء الاصطناعي')}</span></button>;
          }} />
          {media.length > 0 && (
            <details className="src-m">
              <summary>{L('Creative assets', 'المواد الإبداعية')} <span className="muted">({media.length})</span></summary>
              <div>{media.map((m) => <img key={m.id} src={m.data} alt={m.name} loading="lazy" />)}</div>
              <button className="btn sm" onClick={() => nav('/studio')}>{L('Manage in Campaign Studio → Pictures', 'أدِرها في إنشاء حملة ← الصور')}</button>
            </details>
          )}
        </section>
        <BrandCard onScan={() => void brandScan(c.id, c.website)} busy={brandBusy} />
        <ProfileForm />
      </div>
      {picker && <SitePicker onClose={() => setPicker(false)} />}
    </>
  );
}
