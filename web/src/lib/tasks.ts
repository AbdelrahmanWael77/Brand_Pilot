/* Tasks from recommendations: mkTask (public/index.html 4969) and trackStep (4951). Golden-tested (golden/home.json). */
import type { Company } from '../state/company.ts';
import { postTrack } from '../api/endpoints.ts';
import { agg, dataRange, tracked } from './metrics.ts';
import { log } from './knowledge.ts';
import { uid } from './format.ts';

export type Task = { id: string; status: string; at: number; src: string; base: { er: number | null; qr: number | null; end: string }; title: string; action?: string; metric?: string; rec?: string; plan?: string; [k: string]: unknown };

/** Adds an accepted task (newest first) with the baseline it will be judged against, and logs it. */
export function mkTask(c: Company, o: Partial<Task> & { title: string }): Task {
  const all = agg(c, null), dr = dataRange(c);
  const t = Object.assign({ id: uid('t'), status: 'accepted', at: Date.now(), src: 'rules', base: { er: tracked(c) && all.sessions ? all.enq / all.sessions : null, qr: all.leads ? all.qual / all.leads : null, end: dr ? dr[1] : '' } }, o) as Task;
  (c.tasks as Task[]).unshift(t);
  log(c, 'task', `Improvement task accepted: ${o.title}`, `تم قبول مهمة تحسين: ${o.title}`);
  return t;
}

/** Records the step on the server's track record; errors are ignored, as the old page did. */
export async function trackStep(cid: string, recId: string, kind: 'task' | 'campaign', ref: string, range: string): Promise<void> {
  try { await postTrack(cid, { recId, kind, ref, range }); } catch { /* the step is optional */ }
}
