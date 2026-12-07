/* One topic of Company info (the old kSec 3496 with kRowP 3488 / kRowC 3493): statements to check first, then the
   confirmed ones (5 at a time), what the topic is used for, and the "confirm the quoted" shortcut. */
import { lmeta, logoOk } from '../../lib/brand.ts';
import { catName, kFold, kLane, kMatch, kScope, kSrcS, kStat, KUSE, reqQ, TYPES } from '../../lib/knowledge.ts';
import { kCut, kSame } from '../../lib/text.ts';
import { REQ } from '../../../../shared/categories.ts';
import type { Company, Finding } from '../../state/company.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useKnow } from './useKnow.ts';

type L = (en: string, ar?: string) => string;

/** Where a statement comes from, in words (kSrc). */
export const kSrc = (c: Company, f: Finding, L: L) => {
  const s = c.sources.find((x) => x.id === f.src);
  return s ? String(s.title || '') : f.web === 'brand' ? L('Your website', 'موقعك') : f.type === 'user' ? L('Added by you', 'أضفتها أنت') : L('Across your sources', 'من عدة مصادر');
};

/** Why a statement needs a careful look before confirming (kWhy). */
const kWhy = (f: Finding, L: L) =>
  f.noEv ? L('No quote from your sources supports this — it cannot be confirmed until you edit it or add a source that says it.', 'لا يدعمها اقتباس من مصادرك — لا يمكن تأكيدها حتى تعدّلها أو تضيف مصدراً يذكرها.')
    : f.web === 'brand' ? L('Read from your website — check it really is your brand before confirming.', 'قُرئت من موقعك — تأكد أنها هويتك فعلاً قبل التأكيد.')
      : f.type === 'claim' || f.needs ? L('A claim — confirm it only if it is true and you can prove it.', 'ادعاء — أكّده فقط إذا كان صحيحاً ويمكنك إثباته.')
        : f.type === 'interp' ? L('An interpretation of your sources — check the wording before confirming.', 'تفسير لمصادرك — راجع الصياغة قبل التأكيد.')
          : f.type === 'hyp' ? L('A hypothesis, not stated in your sources — confirm it only if you know it is true.', 'فرضية لا تذكرها مصادرك — أكّدها فقط إذا كنت تعرف أنها صحيحة.') : '';

export const Swatches = ({ f }: { f: Finding }) =>
  f.colors ? <>{f.colors.map((h) => <span key={h}> <span className="sw" style={{ background: h }} title={h}></span></span>)}</> : null;

export function Quote({ ev, cite }: { ev: string; cite?: string }) {
  return (
    <blockquote className="kr-q" dir="auto">
      <Icon name="quote" size={15} />
      <span>{ev.length > 240 ? ev.slice(0, 240) + '…' : ev}</span>
      {cite && <cite dir="auto">{cite}</cite>}
    </blockquote>
  );
}

/** Where a logo version is used (the old logoLine). */
export const logoLine = (k: { box: boolean; use: string; tone?: unknown }, L: L) =>
  k.box ? L('drawn as it is (it has its own background)', 'يُرسم كما هو (له خلفيته الخاصة)')
    : k.use === 'light' || (k.use !== 'dark' && k.tone === 'dark') ? L('used on light backgrounds', 'يُستخدم على الخلفيات الفاتحة')
      : k.use === 'dark' || k.tone === 'light' ? L('used on dark backgrounds', 'يُستخدم على الخلفيات الداكنة') : L('used inside a white box', 'يُستخدم داخل مربع أبيض');

/** The light and dark tiles of a website logo finding, with where it is used (kLogo). */
function KLogo({ c, f }: { c: Company; f: Finding }) {
  const { L } = useKnow();
  if (f.brandKind !== 'logo') return null;
  const m = c.media.find((x) => x.id === f.logo);
  if (!m || !logoOk(m.data)) return null;
  const k = lmeta(c, m.id);
  return (
    <div className="kr-lg">
      <span className="lgt">
        <span style={{ background: '#FFFFFF' }}><img src={m.data} alt={L('Logo', 'الشعار')} /></span>
        <span style={{ background: '#0F172A' }}><img src={m.data} alt="" /></span>
      </span>
      <span className="small muted">{k.lum === undefined ? L('measuring…', 'جارٍ القياس…') : logoLine(k, L)}</span>
    </div>
  );
}

export type RowActs = {
  approve(id: string): void;
  reject(id: string): void;
  open(id: string): void;
  pick(id: string): void;
  picked: string[];
};

function RowPending({ f, acts }: { f: Finding; acts: RowActs }) {
  const { L, c } = useKnow();
  const on = acts.picked.includes(f.id), why = kWhy(f, L), ev = f.ev && !f.web ? f.ev : '';
  return (
    <li className={'kr kp-p' + (on ? ' on' : '')} id={'kr-' + f.id}>
      <label className="kr-ck"><input type="checkbox" checked={on} onChange={() => acts.pick(f.id)} aria-label={L('Select', 'حدّد') + ': ' + String(f.text).slice(0, 80)} /></label>
      <div className="kr-b">
        <p className="kr-t" dir="auto">{f.text}<Swatches f={f} /></p>
        <KLogo c={c} f={f} />
        {ev && kSame(f)
          ? <p className="kr-s kr-same" dir="auto"><Icon name="quote" size={15} /><span>{L('Quoted word for word from', 'مقتبسة حرفياً من')} <b dir="auto">{kSrc(c, f, L)}</b></span></p>
          : ev ? <Quote ev={ev} cite={kSrc(c, f, L)} /> : <p className="kr-s" dir="auto">{kSrc(c, f, L)}</p>}
        {why && <p className="kr-why"><Icon name="info" size={16} /><span>{why}</span></p>}
        <div className="kr-a">
          {!f.noEv && <button className="btn sm pri" onClick={() => acts.approve(f.id)}><Icon name="check" size={15} />{L('Confirm', 'أكّد')}</button>}
          <button className="btn sm" onClick={() => acts.reject(f.id)}>{L('Dismiss', 'استبعد')}</button>
          <button className="btn sm ghost" onClick={() => acts.open(f.id)}>{L('Evidence & edit', 'الدليل والتعديل')}</button>
        </div>
      </div>
    </li>
  );
}

function RowConfirmed({ f, acts }: { f: Finding; acts: RowActs }) {
  const { L, c } = useKnow();
  const ty = f.type !== 'fact' && f.type !== 'user' && TYPES[String(f.type)] ? L(TYPES[String(f.type)][0], TYPES[String(f.type)][1]) : '';
  const src = kSrcS(kSrc(c, f, L));
  return (
    <li className="kr kp-c kb">
      <div className="kr-b">
        <p className="kr-t" dir="auto">{f.text}<Swatches f={f} /></p>
        <KLogo c={c} f={f} />
        <p className="kr-s">
          <span className="kb-src" dir="auto" title={src}>{src.split(' — ')[0] || src}</span>
          {ty && <span>{ty}</span>}
          {f.primary && <b>{L('Main action button', 'زر الإجراء الأساسي')}</b>}
          {kCut(f) && <button className="kchip pend kb-cut" onClick={() => acts.open(f.id)}>{L('Looks cut off — fix', 'يبدو مقطوعاً — أصلحه')}</button>}
        </p>
      </div>
      <button className="btn sm ghost kb-d" onClick={() => acts.open(f.id)} aria-label={L('Details', 'التفاصيل') + ': ' + String(f.text).slice(0, 60)}>{L('Details', 'التفاصيل')}</button>
    </li>
  );
}

export function KnowSection({ cat, q, co, showEmpty, open, onMore, onPlain, acts, extra }: {
  cat: string; q: string; co: Finding[]; showEmpty: boolean; open: boolean;
  onMore(): void; onPlain(): void; acts: RowActs; extra?: React.ReactNode;
}) {
  const { L, c } = useKnow();
  const all = c.findings.filter((f) => f.cat === cat && f.status !== 'rejected' && !kLane(c, f, co)), m = all.filter((f) => kMatch(f, q));
  if (q && !m.length) return null;
  if (!q && !showEmpty && kFold(c, cat)) return null;
  const P = m.filter((f) => f.status === 'pending'), OK = m.filter((f) => f.status === 'approved' && !(cat === 'brandid' && !q && f.web === 'brand'));
  const isOpen = !!q || open, shown = isOpen ? OK : OK.slice(0, 5), st = kStat(c, cat), ess = REQ.some((r) => r.cat === cat), plain = kScope(c, cat).plain.length, use = KUSE[cat];
  const name = catName(cat), rq = reqQ(cat);
  return (
    <section className="ks" id={'ks-' + cat}>
      {cat === 'themes' ? <span id="k-themes" className="kanc"></span> : cat === 'brandid' ? <span id="k-brandcat" className="kanc"></span> : null}
      <header className="ks-h">
        <h3>{L(name[0], name[1])}</h3>
        {P.length ? <span className="kchip pend">{L(`${P.length} to check`, `${P.length} للتحقق`)}</span>
          : st === 'pend' ? <span className="kchip pend">{L('Question open', 'سؤال مفتوح')}</span>
            : st === 'ok' ? <span className="kchip ok">{L('Confirmed', 'مؤكدة')}</span>
              : <span className="kchip miss">{ess ? L('Missing', 'ناقصة') : L('Empty', 'فارغة')}</span>}
        <span className="sp"></span>
        {plain > 0 && !q && (
          <button className="btn sm" onClick={onPlain} title={L('Only statements quoted word for word from your sources; claims are left for you', 'فقط العبارات المقتبسة حرفياً من مصادرك؛ تُترك الادعاءات لك')}>
            <Icon name="check" size={15} />{L(`Confirm the ${plain} quoted`, `أكّد ${plain} المقتبسة`)}
          </button>
        )}
      </header>
      {use && <p className="ks-use"><Icon name="target" size={15} /><span>{L('Used for', 'تُستخدم في')}: {L(use[0], use[1])}</span></p>}
      {(P.length > 0 || shown.length > 0) && (
        <ul className="kl">
          {P.map((f) => <RowPending key={f.id} f={f} acts={acts} />)}
          {shown.map((f) => <RowConfirmed key={f.id} f={f} acts={acts} />)}
        </ul>
      )}
      {!q && OK.length > 5 && (
        <button className="btn sm ghost ks-more" onClick={onMore} aria-expanded={isOpen}>
          {isOpen ? L('Show fewer', 'اعرض أقل') : L(`Show all ${OK.length} confirmed`, `اعرض كل المؤكدة (${OK.length})`)}
        </button>
      )}
      {!all.length && (
        <p className="ks-empty">{ess && rq ? <><b>{L('Missing', 'ناقص')}:</b> {L(rq[0], rq[1])}</> : L('Nothing in your sources about this yet.', 'لا شيء عن هذا في مصادرك بعد.')}</p>
      )}
      {!q && extra}
    </section>
  );
}
