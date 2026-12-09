/* Home (view `dash`): the old V.dash with its 5356 wrapper — setup mode while the company is still being set up
   (Task 4), otherwise HomeNormal. Buttons to screens that have not moved yet navigate there. */
import { useEffect, useState } from 'react';
import { useWork } from '../../state/work.ts';
import { HomeSetup, inSetup } from './HomeSetup.tsx';
import { useNavigate } from 'react-router';
import { arabDigits } from '../../lib/format.ts';
import { mkTask, trackStep } from '../../lib/tasks.ts';
import { useApp } from '../../state/store.ts';
import { useRecsFor } from '../../state/recs.ts';
import { toast } from '../../ui/toast.ts';
import type { AuditItem } from '../../ui/Evidence.tsx';
import { useKnow } from '../Know/useKnow.ts';
import { HomeNormal, type HomeActs } from './HomeNormal.tsx';

export function HomeScreen() {
  const { L, lang, c } = useKnow();
  const nav = useNavigate();
  const range = useApp((s) => s.range);
  const setRange = useApp((s) => s.setRange);
  const update = useApp((s) => s.updateCompany);
  const recs = useRecsFor(c.id);
  const [hour] = useState(() => new Date().getHours());
  /* reading shows its five steps while Home is on screen (the old view === 'dash') */
  useEffect(() => {
    useWork.setState({ homeOn: c.id });
    return () => useWork.setState((w) => (w.homeOn === c.id ? { homeOn: null } : {}));
  }, [c.id]);

  /* recTask (5150): adds the task once, records the step, says where it went */
  const task = (x: AuditItem) => {
    let id = '';
    update(c.id, (cc) => {
      if (!(cc.tasks as { rec?: string }[]).some((t) => t.rec === x.id)) id = mkTask(cc, { title: x.title, action: x.action, metric: x.metric, rec: x.id }).id;
    });
    if (id) void trackStep(c.id, x.id, 'task', id, range);
    toast(L('Added to your tasks (Next steps → My tasks).', 'أضيفت إلى مهامك (الخطوات التالية ← مهامي).'), 'ok');
  };
  const acts: HomeActs = {
    go: (v) => nav(v === 'dash' ? '/' : '/' + v),
    range: setRange,
    task,
    campaign: (x) => nav('/studio?rec=' + encodeURIComponent(x.id)),
    openCampaign: (id) => nav('/studio?camp=' + encodeURIComponent(id)),
    ask: (q) => nav('/director?q=' + encodeURIComponent(q)),
  };
  if (inSetup(c)) return <HomeSetup />;
  return <HomeNormal c={c} recs={recs} L={L} lang={lang} range={range} hour={hour} arab={arabDigits(lang, c)} acts={acts} />;
}
