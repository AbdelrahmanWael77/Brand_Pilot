/* The Data screen (view `integ`), ported from V.integ and its wrapper in public/index.html (4848–4858, 5414–5418):
   where you stand ("N of 6 sources added"), demo results in demo mode, the six source cards, several files at once,
   and the Canva card. Tag posts (Task 7) replaces the screen while it is open. The old header badge
   syn(c) never shows (it is empty whenever syn0 has something), so it is not ported; the shell's demo bar is. */
import { useEffect, useState, type ChangeEvent } from 'react';
import { campResult, type Camp } from '../../lib/results.ts';
import { useApp } from '../../state/store.ts';
import { useWork } from '../../state/work.ts';
import { Icon } from '../../ui/Icon.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { useKnow } from '../Know/useKnow.ts';
import { cardKind, CONN, type CardKey } from './conn.ts';
import { ConnectInfo } from './ConnectInfo.tsx';
import { clearData, importFiles, loadBase, loadCamp, template } from './dataActions.ts';
import { SourceCard } from './SourceCard.tsx';
import { CanvaCard, useLive } from './LiveParts.tsx';
import { TagPosts } from './TagPosts.tsx';

export function DataScreen() {
  const { L, lang, c } = useKnow();
  const live = useLive({ L, lang, cid: c.id });
  const demo = useApp((s) => s.demo);
  const [connect, setConnect] = useState<CardKey | null>(null);
  const tag = useWork((w) => w.tag);
  /* leaving the Data screen closes Tag posts (the old go() reset S.ui.tag) */
  useEffect(() => {
    useWork.setState({ dataOn: true });
    return () => useWork.setState((w) => ({ dataOn: false, ...(w.tag ? { tag: null } : {}) }));
  }, []);
  if (tag && tag.cid === c.id && c.data.meta.length) return <TagPosts />;
  const D = c.data;
  const have: [string, unknown[]][] = [['ga4', D.ga4], ['gsc', D.gsc], ['facebook', D.meta.filter((r) => r.platform === 'facebook')], ['instagram', D.meta.filter((r) => r.platform === 'instagram')], ['linkedin', D.meta.filter((r) => r.platform === 'linkedin')], ['leads', D.leads]];
  const on = have.filter((x) => x[1].length).length;
  const camps = c.campaigns as Camp[];
  const camp = camps.find((k) => (k.assets || []).length && !campResult(c, k));
  const ctx = { L, lang };
  const many = (e: ChangeEvent<HTMLInputElement>) => { const l = e.target.files ? [...e.target.files] : []; e.target.value = ''; void importFiles(c.id, l, { ...ctx, onData: true }); };
  const tagOpen = (p: string) => useWork.setState({ tag: { cid: c.id, f: null, p } });

  return (
    <>
      <PageHeader title={L('Data', 'البيانات')} lede={L('Your results, and where to add more.', 'نتائجك، وأين تضيف المزيد.')} />
      <div className="stack">
        <section className={'pf-bn ' + (on ? 'good' : 'neu')}>
          <div className="pf-bn-t">
            <span className="pf-bn-k"><Icon name="db" size={15} />{L('Your data', 'بياناتك')}</span>
            <h2>{on ? L(`${on} of ${have.length} sources added`, `${on} من ${have.length} مصادر مضافة`) : L('Add your first export to unlock Performance', 'أضف أول تصدير لتفعيل الأداء')}</h2>
          </div>
        </section>
        {demo && !!c.demo && (
          <p className="src7-demo" data-demo-results="">
            {L('Demo', 'تجريبي')}:{' '}
            {!c.imports.length && <button className="lk" onClick={() => loadBase(c.id, L, lang)}>{L('Add demo results', 'أضف نتائج تجريبية')}</button>}
            {camp
              ? <button className="lk" onClick={() => loadCamp(c.id, camp.id, L, lang)}>{L('Add demo results for the campaign', 'أضف نتائج تجريبية للحملة')}</button>
              : <span>{camps.some((k) => (k.assets || []).length) ? L('Campaign results already added.', 'نتائج الحملة مضافة بالفعل.') : L('Make a campaign first.', 'أنشئ حملة أولاً.')}</span>}
          </p>
        )}
        <div className="src7-l">
          {CONN(L).map((x) => {
            const pc = x.k === 'facebook' || x.k === 'instagram' || x.k === 'linkedin';
            return (
              <SourceCard key={x.k} x={x} c={c} L={L} lang={lang} live={live(x.k)}
                onFile={(f) => void importFiles(c.id, [f], { ...ctx, onData: true, card: { kind: cardKind(x.k), plat: pc ? x.k : '' } })}
                onConnect={() => setConnect(x.k)}
                onTemplate={() => template(cardKind(x.k), pc ? x.k : '')}
                onClear={() => void clearData(c.id, x.k, L)}
                onTag={() => tagOpen(x.k)} />
            );
          })}
        </div>
      </div>
      <p className="src7-many">
        <label>{L('Add several files at once', 'أضف عدة ملفات معاً')}<input type="file" multiple accept=".csv,.json,.xls,.xlsx" className="sr-only" onChange={many} /></label>
      </p>
      <div style={{ marginTop: 14 }}><CanvaCard ctx={{ L, lang, cid: c.id }} /></div>
      {connect && <ConnectInfo k={connect} L={L} onClose={() => setConnect(null)} />}
    </>
  );
}
