/* Website brand findings: the card body with its editors (old brandBody 2755–2766) and the "In your designs" brand kit
   (old brandBox 2743–2753). Changes are saved as they are made; an approved card in use is applied at once. */
import type { ChangeEvent } from 'react';
import { bInUse, brandFont, brandLogos, FONT_LBL, lmeta, logoOk } from '../../lib/brand.ts';
import { logoPrep, logoWhy, readDataUrl } from '../../lib/logoPrep.ts';
import type { Finding } from '../../state/company.ts';
import { askBox } from '../../ui/ask.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { ColorInput } from '../../ui/ColorInput.tsx';
import { toast } from '../../ui/toast.ts';
import { logoLine, kSrc } from './KnowSection.tsx';
import { brandAddCol, brandDrop, brandFontSave, brandHex, brandLogoSet, brandUp, brandUse, logoDel, logoUse } from './knowActions.ts';
import { useKnow } from './useKnow.ts';

export function LogoTiles({ data, alt }: { data?: string; alt: string }) {
  return (
    <span className="lgt">
      <span style={{ background: '#FFFFFF' }}><img src={data} alt={alt} /></span>
      <span style={{ background: '#0F172A' }}><img src={data} alt="" /></span>
    </span>
  );
}

export function BrandFinding({ f, edit }: { f: Finding; edit: boolean }) {
  const { L, c, run } = useKnow();
  const pend = f.status === 'pending', mv = pend || edit;
  const line = <p className="ft" dir="auto">{f.text}</p>;
  const use = f.status === 'approved' && !bInUse(structuredClone(c), f)
    ? <p className="small" style={{ marginTop: 6 }}><span className="muted">{L('Approved, but not in use now.', 'معتمدة، لكنها غير مستخدمة الآن.')}</span> <button className="btn sm" onClick={() => run((x) => brandUse(x, f.id))}>{L('Use this again', 'استخدمها مجدداً')}</button></p>
    : null;

  if (f.brandKind === 'logo') {
    const m = c.media.find((x) => x.id === f.logo), ok = !!m && logoOk(m.data);
    const tl = f.tone === undefined ? '' : f.box ? L('Measured: it has its own background, so it is drawn as it is.', 'القياس: له خلفيته الخاصة، لذلك يُرسم كما هو.')
      : f.tone === 'light' ? L('Measured: a light logo, for dark backgrounds.', 'القياس: شعار فاتح، للخلفيات الداكنة.')
        : f.tone === 'dark' ? L('Measured: a dark logo, for light backgrounds.', 'القياس: شعار داكن، للخلفيات الفاتحة.')
          : L('Could not be measured: it will be drawn inside a white box.', 'تعذّر قياسه: سيُرسم داخل مربع أبيض.');
    const upload = async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (file.size > 500000) return toast(L('The image is larger than 500 KB.', 'الصورة أكبر من 500 ك.ب.'), 'err');
      const d = await readDataUrl(file);
      if (!/^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,/.test(d)) return toast(L('Use a PNG, JPEG, WebP, SVG or GIF image.', 'استخدم صورة PNG أو JPEG أو WebP أو SVG أو GIF.'), 'err');
      let p;
      try { p = await logoPrep(d); } catch (err) { const w = logoWhy(err); return toast(L('This logo cannot be used: ', 'لا يمكن استخدام هذا الشعار: ') + L(w[0], w[1]), 'err'); }
      run((x) => brandLogoSet(x, f.id, file.name, p.png, p.meas));
    };
    return <>
      {line}
      {ok ? <>
        <p><LogoTiles data={m!.data} alt={L('Logo', 'الشعار')} /></p>
        {tl && <p className="small muted">{tl}</p>}
        {f.hint && <p className="small muted">{L('The website names this file “', 'الموقع يسمّي هذا الملف «')}{f.hint}{L('”. BrandPilot does not rely on the name.', '». BrandPilot لا يعتمد على الاسم.')}</p>}
        {f.recoloured && <p className="small"><span className="badge b-unk">{L('Colour chosen by BrandPilot', 'اللون اختاره BrandPilot')}</span> {L('On the website this logo takes its colour from the page, so BrandPilot made a dark and a light version.', 'في الموقع يأخذ هذا الشعار لونه من الصفحة، لذلك صنع BrandPilot نسخة داكنة وأخرى فاتحة.')}</p>}
      </> : <p className="muted small">{L('The logo image is no longer stored. Read the website again, or edit this card and upload the image.', 'صورة الشعار لم تعد محفوظة. اقرأ الموقع مجدداً، أو عدّل هذه البطاقة وارفع الصورة.')}</p>}
      {edit && (
        <p className="small row">
          <label className="btn sm" style={{ cursor: 'pointer', position: 'relative' }}>{L('Replace with an image…', 'استبدلها بصورة…')}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif" onChange={upload} style={{ position: 'absolute', opacity: 0, width: 1 }} />
          </label>{' '}
          <span className="muted">{L('PNG, JPEG, WebP, SVG or GIF, at most 500 KB.', 'PNG أو JPEG أو WebP أو SVG أو GIF، بحد أقصى 500 ك.ب.')}</span>
        </p>
      )}
      {use}
    </>;
  }

  if (f.brandKind === 'font') {
    const fm = brandFont(f.font);
    return <>
      {line}
      <p className="small muted">{L('Campaigns will use: ', 'ستستخدم الحملات: ')}{L(FONT_LBL[fm.key][0], FONT_LBL[fm.key][1])}{fm.match ? '' : ' — ' + L('no close match among the three built-in styles, so the default is kept', 'لا يوجد تطابق قريب بين الأنماط الثلاثة المدمجة، لذا يبقى الافتراضي')}</p>
      {edit && (
        <form className="row" style={{ margin: '6px 0' }} onSubmit={(e) => { e.preventDefault(); const t = String(new FormData(e.currentTarget).get('t') || ''); run((x) => brandFontSave(x, f.id, t)); }}>
          <input name="t" defaultValue={f.font || ''} required maxLength={80} dir="ltr" aria-label={L('Font name', 'اسم الخط')} style={{ flex: 1, minWidth: 160 }} />
          <button className="btn sm pri">{L('Save font', 'احفظ الخط')}</button>
        </form>
      )}
      {use}
    </>;
  }

  const rl = [L('Primary', 'أساسي'), L('Secondary', 'ثانوي'), L('Accent', 'مميز')];
  const ev = (h?: string) => ((f.evs || []).find((e) => e.hex === h) || { from: '' }).from;
  const sw = (h: string | undefined, k: number | 'ink' | 'surface') => edit
    ? <ColorInput value={String(h || '#888888').toLowerCase()} onCommit={(v) => run((x) => brandHex(x, f.id, k, v))} label={L('Change colour', 'غيّر اللون') + ' ' + (h || '')} style={{ width: 34, height: 30, padding: 1 }} />
    : <span className="sw" style={{ background: h }} title={h}></span>;
  return <>
    {line}
    <ul className="blist">
      {(f.colors || []).map((h, i) => (
        <li key={i + h} className="brow">
          {sw(h, i)} <b dir="ltr">{h}</b> <span className="small">{i < 3 ? rl[i] : L('Spare — not used', 'احتياطي — غير مستخدم')}</span> <span className="small muted" dir="ltr">{ev(h)}</span>
          {mv && <> <span className="sp"></span>
            {i > 0 && <><button className="btn sm" onClick={() => run((x) => brandUp(x, f.id, i))} aria-label={L('Move up', 'انقل لأعلى') + ' ' + h}>↑</button> </>}
            <button className="btn sm" onClick={() => run((x) => brandDrop(x, f.id, i))} aria-label={L('Remove', 'احذف') + ' ' + h}>✕</button>
          </>}
        </li>
      ))}
      {([['ink', f.ink, L('Dark text', 'نص داكن')], ['surface', f.surface, L('Light background', 'خلفية فاتحة')]] as const).filter((x) => x[1] || edit).map(([k, h, lab]) => (
        <li key={k} className="brow">
          {sw(h, k)} <b dir="ltr">{h || '—'}</b> <span className="small">{lab}{h ? '' : ' · ' + L('not set — the default is used', 'غير محدد — يُستخدم الافتراضي')}</span> <span className="small muted" dir="ltr">{h ? ev(h) : ''}</span>
          {mv && h && <> <span className="sp"></span><button className="btn sm" onClick={() => run((x) => brandDrop(x, f.id, k))} aria-label={L('Remove', 'احذف') + ' ' + h}>✕</button></>}
        </li>
      ))}
    </ul>
    {edit ? <>
      <p className="small"><label>{L('Add a colour', 'أضف لوناً')} <ColorInput value="#888888" onCommit={(v) => run((x) => brandAddCol(x, f.id, v))} style={{ width: 34, height: 30, padding: 1, verticalAlign: 'middle' }} /></label></p>
      <p className="small muted">{L('Changes are saved as you make them. If this card is the one in use, new campaigns follow it; existing campaigns keep their look.', 'تُحفظ التغييرات فور إجرائها. إن كانت هذه البطاقة هي المستخدمة فستتبعها الحملات الجديدة؛ وتحتفظ الحملات الحالية بمظهرها.')}</p>
    </> : pend ? <p className="small muted">{L('The first colour is the primary one. Move colours up or remove the ones you do not want before approving.', 'أول لون هو اللون الأساسي. انقل الألوان لأعلى أو احذف ما لا تريده قبل الاعتماد.')}</p> : null}
    {use}
  </>;
}

/** "In your designs": the colours, font and logo versions new campaigns start from, each with where it came from. */
export function BrandKit({ onDetails, onScan, busy = false, notes }: { onDetails(id: string): void; onScan?(): void; busy?: boolean; notes?: string[] | null }) {
  const { L, c, run } = useKnow();
  const cc = structuredClone(c);
  const logos = brandLogos(cc), b = cc.brand;
  const pf = (k: string) => c.findings.filter((f) => f.status === 'pending' && f.web === 'brand' && f.brandKind === k);
  const from = (b.from || {}) as Record<string, string | null | undefined>;
  const fid = (k: string) => { const v = from[k]; return v && v !== 'user' && c.findings.some((x) => x.id === v) ? v : null; };
  const det = (id: string | null) => (id ? <button className="btn sm ghost" onClick={() => onDetails(id)}>{L('Details', 'التفاصيل')}</button> : null);
  const src = (k: string) => {
    const v = from[k];
    if (v === 'user') return k === 'logo' ? L('uploaded by you', 'رفعته أنت') : L('set by you', 'حدّدتها أنت');
    const f = v && c.findings.find((x) => x.id === v);
    return f ? kSrc(c, f, L) + (f.status === 'approved' ? '' : ' · ' + L('since rejected, still in use', 'رُفضت لاحقاً وما زالت مستخدمة')) : L('BrandPilot default', 'افتراضي من BrandPilot');
  };
  const wait = (k: string) => (!from[k] && pf(k).length ? <span className="bk-w">{L('found on your website — confirm it above', 'وُجدت على موقعك — أكّدها أعلاه')}</span> : null);
  const nm = [L('Primary', 'أساسي'), L('Secondary', 'ثانوي'), L('Dark text', 'نص داكن'), L('Light background', 'خلفية فاتحة'), L('Accent', 'مميز')];
  const fm = brandFont(b.font);
  const del = async (id: string) => {
    if (await askBox(L('Remove this logo version from your brand? Existing campaigns keep theirs.', 'إزالة هذه النسخة من الشعار من هويتك؟ الحملات الحالية تحتفظ بشعارها.'), { danger: true, ok: L('Remove', 'أزل') })) run((x) => logoDel(x, id));
  };
  return (
    <div className="bk" id="k-brand">
      <div className="bk-h">
        <div><b>{L('In your designs', 'في تصاميمك')}</b><span>{L('New campaigns start from this. Existing campaigns keep their look.', 'منها تبدأ الحملات الجديدة. الحملات الحالية تحتفظ بمظهرها.')}</span></div>
        {onScan && /^https?:\/\//i.test(String(c.website || '').trim()) && (
          <button className="btn sm" onClick={onScan} disabled={busy}><Icon name="search" size={14} /><span>{busy ? L('Looking…', 'جارٍ البحث…') : L('Look for it on the website', 'ابحث عنها في الموقع')}</span></button>
        )}
      </div>
      <div className="bk-r">
        <span className="bk-l">{L('Colours', 'الألوان')}</span>
        <div className="bk-v">
          <div className="bk-sw">{b.colors.map((h, i) => <span key={i} className="bk-c"><i style={{ background: h }}></i><span><b>{nm[i]}</b><code dir="ltr">{h}</code></span></span>)}</div>
          <span className="bk-s">{src('colors')}</span>{wait('colors')}
        </div>
        {det(fid('colors'))}
      </div>
      <div className="bk-r">
        <span className="bk-l">{L('Font', 'الخط')}</span>
        <div className="bk-v">
          <b dir="auto">{b.font ? b.font : L(FONT_LBL.sans[0], FONT_LBL.sans[1])}</b>
          {b.font && <span className="bk-n">{fm.match ? L(`Designs use the closest built-in style: ${L(FONT_LBL[fm.key][0], FONT_LBL[fm.key][1])}`, `تستخدم التصاميم أقرب نمط مدمج: ${L(FONT_LBL[fm.key][0], FONT_LBL[fm.key][1])}`) : L('No close match among the built-in styles — designs use Modern sans', 'لا تطابق قريب بين الأنماط المدمجة — تستخدم التصاميم الخط الحديث')}</span>}
          <span className="bk-s">{src('font')}</span>{wait('font')}
        </div>
        {det(fid('font'))}
      </div>
      <div className="bk-r">
        <span className="bk-l">{L('Logo', 'الشعار')}</span>
        <div className="bk-v">
          {logos.length ? <>
            <div className="lgl">
              {logos.map((v) => {
                const m = c.media.find((x) => x.id === v.id), k = lmeta(cc, v.id), f = c.findings.find((x) => x.id === v.from);
                return (
                  <div key={v.id} className="lgr">
                    <LogoTiles data={m?.data} alt={L('Logo version', 'نسخة من الشعار')} />
                    <div style={{ flex: '1 1 140px', minWidth: 0 }}>
                      <b className="small">{logoLine(k, L)}</b><br />
                      <span className="bk-s">{v.from === 'user' ? L('uploaded by you', 'رفعته أنت') : f ? kSrc(c, f, L) : L('approved earlier', 'معتمد سابقاً')}{k.lum === undefined ? ' · ' + L('measuring…', 'جارٍ القياس…') : ''}</span>
                    </div>
                    <select value={k.use} onChange={(e) => run((x) => logoUse(x, v.id, e.target.value))} aria-label={L('Use this version on', 'استخدم هذه النسخة على')} style={{ width: 'auto' }}>
                      <option value="auto">{L('Automatic', 'تلقائي')}</option>
                      <option value="light">{L('Light backgrounds', 'الخلفيات الفاتحة')}</option>
                      <option value="dark">{L('Dark backgrounds', 'الخلفيات الداكنة')}</option>
                    </select>
                    {f && det(f.id)}
                    <button className="btn sm ghost bk-x" onClick={() => void del(v.id)} aria-label={L('Remove this logo version', 'أزل نسخة الشعار هذه')}><Icon name="x" size={15} /></button>
                  </div>
                );
              })}
            </div>
            <span className="bk-s">{L(`${logos.length} version(s) — the one with the best contrast is used on each background`, `${logos.length} نسخة — تُستخدم الأوضح على كل خلفية`)}</span>
          </> : <><span className="bk-s">{L('No logo yet.', 'لا شعار بعد.')}</span>{wait('logo')}</>}
        </div>
      </div>
      {busy && <p className="small" role="status">{L('Looking for colours, font and logo on the website…', 'جارٍ البحث عن الألوان والخط والشعار في الموقع…')}</p>}
      {notes && notes.length > 0 && <ul className="small muted">{notes.map((x) => <li key={x}>{x}</li>)}</ul>}
    </div>
  );
}
