/* Home while the company is being set up (setupView, public/index.html 5344–5355; inSetup 5287), in priority order:
   the reading tracker, the five reading steps, what was found (with one-click approval of source-stated facts), and
   the start box. */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { kScope, supF } from '../../lib/knowledge.ts';
import { periods } from '../../lib/metrics.ts';
import { fmt } from '../../lib/format.ts';
import { DEFN } from '../../lib/sources.ts';
import { guessName } from '../../lib/text.ts';
import type { Company } from '../../state/company.ts';
import { useApp } from '../../state/store.ts';
import { useWork } from '../../state/work.ts';
import { scan } from '../../state/website.ts';
import { autoDiscover } from '../../state/discover.ts';
import { toast } from '../../ui/toast.ts';
import { useKnow } from '../Know/useKnow.ts';
import { BulkDialog } from '../Know/KnowParts.tsx';
import { kGo } from '../Know/knowActions.ts';
import { AddSourceBox } from '../Sources/SourcesScreen.tsx';
import { DISC, ReadTracker, readTrackShows, SitePicker } from '../Sources/ReadTracker.tsx';

/** Still being set up: nothing approved and no performance data (the period does not matter: no data, no period). */
export const inSetup = (c: Company) => !c.findings.some((f) => f.status === 'approved') && !periods(c, '28');

export function HomeSetup() {
  const { L, c, run } = useKnow();
  const nav = useNavigate();
  const w = useWork();
  const [picker, setPicker] = useState(false);
  const [dialog, setDialog] = useState(false);
  const d = w.disc && w.disc.cid === c.id ? w.disc : null;
  const F = c.findings, read = c.sources.filter((s) => s.text), unread = c.sources.filter((s) => !s.text);
  const supL = F.filter((f) => supF(f, c)), sup = supL.length;
  const flag = F.filter((f) => f.needs && f.status === 'pending').length, q = F.filter((f) => f.type === 'unknown' && f.status === 'pending').length;

  const how = (
    <div className="grid g3 su3">
      {[[L('1 · BrandPilot reads', '1 · BrandPilot يقرأ'), L('It extracts statements about your services, audience, offers and tone — each with the sentence it came from.', 'يستخرج عبارات عن خدماتك وجمهورك وعروضك ونبرتك — كلٌّ مع الجملة التي جاء منها.')],
        [L('2 · You approve', '2 · أنت تعتمد'), L('Nothing is used until you approve it. Conflicts and unsupported claims are flagged for your decision.', 'لا يُستخدم شيء قبل اعتمادك. التعارضات والادعاءات غير المدعومة تُعلَّم لقرارك.')],
        [L('3 · Everything builds on it', '3 · كل شيء يُبنى عليه'), L('Audit, strategy and bilingual campaigns come only from approved knowledge and the data you import.', 'التقييم والاستراتيجية والحملات ثنائية اللغة تأتي فقط من معلومات الشركة المعتمدة والبيانات التي تستوردها.')]]
        .map(([t, p]) => <section className="card" key={t}><h3>{t}</h3><p className="muted">{p}</p></section>)}
    </div>
  );
  /* the page picker opens by itself when a website offers pages to choose (as on Sources) */
  const offer = w.site && w.site.st === 'pick' && w.site.cid === c.id ? w.site.url : null;
  const [seenOffer, setSeenOffer] = useState<string | null>(null);
  if (offer !== seenOffer) {
    setSeenOffer(offer);
    if (offer) setPicker(true);
  }

  /* (a) reading a website, or the AI at work */
  if (readTrackShows(c.id, w, true) && !d) {
    return (
      <>
        <div className="hero hero-rd"><h1>{L('Getting to know your business', 'نتعرّف على نشاطك')}</h1><p>{L('Each step shows here. Nothing is used until you approve it.', 'تظهر كل خطوة هنا. لا يُستخدم شيء قبل اعتمادك.')}</p></div>
        <ReadTracker home onPick={() => setPicker(true)} onDone={(next) => { useWork.setState({ rd: null }); if (next) nav('/' + next); }} />
        {picker && <SitePicker onClose={() => setPicker(false)} />}
      </>
    );
  }
  /* (b) the five reading steps */
  if (d) {
    return (
      <>
        <div className="hero"><h1>{L('Reading your materials…', 'جارٍ قراءة موادك…')}</h1><p>{L('BrandPilot records only what your sources actually say.', 'BrandPilot يسجّل فقط ما تقوله مصادرك فعلاً.')}</p></div>
        <section className="card" style={{ marginTop: 16 }} role="status">
          <ul className="prog">{DISC(L).map((t, i) => <li key={i} className={i < d.step ? 'd' : i === d.step ? 'a' : ''}><i></i>{t}</li>)}</ul>
        </section>
        {how}
      </>
    );
  }
  /* (c) what was found */
  if (F.length) {
    const kpi = (l: string, v: number) => <div className="card kpi"><span>{l}</span><b>{fmt(v)}</b></div>;
    /* kBulk → kAsk (5132–5134): one click when nothing needs a decision, otherwise the dialog lists what does */
    const bulk = () => {
      const s = kScope(c, '');
      if (!s.ready.length) return;
      if (s.claims.length) setDialog(true); else run((x) => kGo(x, 'all', ''));
    };
    return (
      <>
        <div className="hero"><h1>{L('Here is what BrandPilot found', 'هذا ما وجده BrandPilot')}</h1><p>{L(`${read.length} sources read · ${F.length} statements found. Nothing is used until you approve it.`, `قُرئ ${read.length} مصدراً · وُجدت ${F.length} عبارة. لا يُستخدم شيء قبل اعتمادك.`)}</p></div>
        <section className="card stack" style={{ marginTop: 16 }}>
          <div className="grid gk">{kpi(L('Ready to approve', 'جاهزة للاعتماد'), sup)}{kpi(L('Need your decision', 'تحتاج قرارك'), flag)}{kpi(L('Open questions', 'أسئلة مفتوحة'), q)}</div>
          {sup
            ? <div><b>{L('Examples of what was found', 'أمثلة مما وُجد')}</b><ul className="su-l">{supL.slice(0, 4).map((f) => <li key={f.id} dir="auto">{String(f.text).length > 160 ? String(f.text).slice(0, 160) + "…" : String(f.text)}</li>)}</ul></div>
            : <p className="note w">{L('Your sources do not state these plainly, so each one needs a quick look from you.', 'مصادرك لا تذكر هذه بوضوح، لذا تحتاج كلٌّ منها نظرة سريعة منك.')}</p>}
          <div className="row">
            {sup > 0 && <button className="btn pri" onClick={bulk}>{L(`Approve ${sup} source-stated facts`, `اعتمد ${sup} حقيقة مذكورة في المصادر`)}</button>}
            <button className={'btn' + (sup ? '' : ' pri')} onClick={() => nav('/know')}>{sup ? L('Review one by one', 'راجع واحدة واحدة') : L('Check them now', 'تحقق منها الآن')}</button>
            <button className="btn" onClick={() => nav('/onboard')}>{L('Add more sources', 'أضف مصادر أخرى')}</button>
          </div>
        </section>
        {dialog && <BulkDialog cat="" onClose={() => setDialog(false)} onGo={(mode) => { run((x) => kGo(x, mode, '')); setDialog(false); }} />}
      </>
    );
  }
  /* (d) the start box; a website names the company from its first page while the name is the default (addSrc 3441) */
  const onWebsite = async (url: string) => {
    const n0 = c.sources.length;
    await scan(c.id, url);
    const x = useApp.getState().companies[c.id];
    if (!x || x.sources.length <= n0 || (x.name && !DEFN.includes(x.name))) return;
    const s = x.sources[n0], i = String(s.title || '').lastIndexOf(' — ');
    const g = guessName(i > 0 ? String(s.title).slice(0, i) : '', url);
    if (g) {
      useApp.getState().updateCompany(c.id, (y) => { y.name = g; });
      toast(L(`Company name set to “${g}” from the website. You can change it in Company sources.`, `تم ضبط اسم الشركة على «${g}» من الموقع.`));
    }
  };
  return (
    <>
      <div className="hero">
        <h1>{L('Let’s get to know your business', 'لنتعرّف على نشاطك')}</h1>
        <p>{L('Give BrandPilot your website or any document you already have. It drafts your company profile from them — you approve what is true, and the audit, strategy and campaigns follow from that.', 'قدّم لـBrandPilot موقعك أو أي مستند لديك. يصوغ ملف شركتك منها — تعتمد الصحيح، ثم يتبعه التقييم والاستراتيجية والحملات.')}</p>
        <div className="qs">
          <AddSourceBox home onWebsite={(url) => void onWebsite(url)} onAdded={() => autoDiscover(c.id)} />
          {unread.length > 0 && (
            <div className="note w">
              {L(`${unread.length} file(s) are registered but their text cannot be read here (PDF / Office): `, `${unread.length} ملف مسجَّل لكن نصه غير مقروء هنا (PDF / Office): `)}
              <span dir="auto">{unread.slice(0, 3).map((s) => s.title).join(' · ')}</span>. {L('Paste the text below, or add a text / HTML version.', 'الصق النص أدناه، أو أضف نسخة نصية / HTML.')}
            </div>
          )}
        </div>
      </div>
      {how}
    </>
  );
}
