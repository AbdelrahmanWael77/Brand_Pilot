/* Finding facts in a company's sources, ported from public/index.html (discover 5115, autoDisc 5342, aiDisc 5317,
   aiDisc0 5322, aiOn 3555): the rules engine first, then — when the server has an AI model — AI reading of every
   source not read by the AI yet, 3 at a time, in pieces of up to 60,000 characters. All results go to the company
   that started the run (cid). */
import { aiStatus, extractFacts } from '../api/endpoints.ts';
import { ApiError } from '../api/client.ts';
import { extract } from '../lib/extract.ts';
import { aiAddFacts, aiPieces, log } from '../lib/knowledge.ts';
import { pick } from '../i18n/lang.ts';
import { toast } from '../ui/toast.ts';
import { useApp } from './store.ts';
import { limitWait, useWork, type AiDone } from './work.ts';
import type { Company } from './company.ts';

const L = (en: string, ar?: string) => pick(useApp.getState().lang, en, ar);
const company = (cid: string) => useApp.getState().companies[cid];
function onCompany<T>(cid: string, fn: (c: Company) => T): T | undefined {
  let out: T | undefined;
  if (!company(cid)) return undefined;
  useApp.getState().updateCompany(cid, (c) => { out = fn(c); });
  return out;
}
const sitePending = (cid: string) => { const x = useWork.getState().site; return !!(x && x.cid === cid && x.st !== 'done'); };

/** Is an AI model configured on the server? Asked once. */
export async function aiOn(): Promise<boolean> {
  const w = useWork.getState();
  if (w.ai !== null) return w.ai;
  try { const r = await aiStatus(); useWork.setState({ ai: !!r.configured }); } catch { return false; }
  return !!useWork.getState().ai;
}

/** The rules engine over every source; marks the sources analysed and logs it. Returns the number of new findings. */
function rulesRun(cid: string): number {
  return onCompany(cid, (c) => {
    const n = extract(c);
    c.sources.forEach((s) => { if (s.text) s.an = 1; });
    log(c, 'discovery', `Discovery extracted ${n} new findings from ${c.sources.filter((s) => s.text).length} sources`, `استخرج الاكتشاف ${n} نتيجة جديدة`);
    return n;
  }) || 0;
}

/** "Read my sources": the 5 reading steps (380 ms each), the rules engine, then AI reading. */
export function discover(cid: string): void {
  useWork.setState({ disc: { cid, step: 0 }, discDone: null });
  const tick = () => {
    const d = useWork.getState().disc;
    if (!d || d.cid !== cid) return;
    if (d.step + 1 >= 5) {
      const n = rulesRun(cid);
      useWork.setState({ disc: null, discDone: { cid, n } });
      void aiDisc(cid);
    } else {
      useWork.setState({ disc: { cid, step: d.step + 1 } });
      setTimeout(tick, 380);
    }
  };
  setTimeout(tick, 380);
}

const autoT = new Map<string, ReturnType<typeof setTimeout>>();
/** Home of this company is on screen and it is the active one: reading shows its five steps there. */
export const onHome = (cid: string) => useWork.getState().homeOn === cid && useApp.getState().active === cid;
/** Cancels a pending automatic reading (the old clearTimeout(autoDisc.t)). */
export const cancelAuto = (cid: string) => { clearTimeout(autoT.get(cid)); autoT.delete(cid); };
/** After a source is added: wait 500 ms (more may come), then find the facts in what is new — unless a run is going
 *  on or website pages are still being chosen or read. Each company has its own wait, and a company the person has
 *  left is still analysed (its results stay with it). */
export function autoDiscover(cid: string): void {
  clearTimeout(autoT.get(cid));
  autoT.set(cid, setTimeout(() => {
    autoT.delete(cid);
    const c = company(cid), w = useWork.getState();
    if (!c || w.disc || sitePending(cid) || !c.sources.some((s) => s.text && !s.an)) return;
    if (onHome(cid)) return discover(cid);
    const n = rulesRun(cid);
    useWork.setState({ discDone: { cid, n } });
    toast(n ? L(`${n} new finding(s) extracted from your sources — they wait for your review in Company info.`, `استُخرجت ${n} نتيجة جديدة من مصادرك — بانتظار مراجعتك في معلومات الشركة.`) : L('The new source was analysed: it adds no new statements.', 'تم تحليل المصدر الجديد: لا يضيف عبارات جديدة.'), n ? 'ok' : '');
    void aiDisc(cid);
  }, 500));
}

/** AI reading of the sources not read by the AI yet (one run at a time). */
export async function aiDisc(cid: string): Promise<void> {
  const w = useWork.getState();
  if (w.aiRead || w.aiWait) return;
  useWork.setState({ aiWait: cid });
  try { await aiDisc0(cid); } finally { useWork.setState({ aiWait: null }); }
}

/** "Read with AI" on one source (again): forget it was read, then read. */
export function aiAgain(cid: string, sourceId?: string): Promise<void> {
  if (sourceId) onCompany(cid, (c) => { const s = c.sources.find((x) => x.id === sourceId); if (s) delete s.aiAt; });
  return aiDisc(cid);
}

const AI_PAR = 3;
async function aiDisc0(cid: string): Promise<void> {
  if (useWork.getState().aiRead || !(await aiOn())) return;
  const c0 = company(cid);
  if (!c0) return;
  const todo = c0.sources.filter((s) => s.text && !s.aiAt).map((s) => s.id);
  if (!todo.length) return;
  const done: AiDone = { cid, n: 0, known: 0, dropped: 0, sources: 0, err: '' };
  useWork.setState({ aiDone: null, aiRead: { cid, title: String(c0.sources.find((s) => s.id === todo[0])?.title || ''), i: 1, n: todo.length, until: 0 } });
  const lang = useApp.getState().lang === 'ar' ? 'ar' : 'en';
  let next = 0, fin = 0, stop = false;
  const patch = (p: Partial<NonNullable<ReturnType<typeof useWork.getState>['aiRead']>>) => useWork.setState((w) => (w.aiRead ? { aiRead: { ...w.aiRead, ...p } } : {}));
  const one = async (sid: string) => {
    const s = company(cid)?.sources.find((x) => x.id === sid);
    if (!s || !s.text) return;
    patch({ title: String(s.title || '') });
    for (const text of aiPieces(String(s.text))) {
      let r;
      for (;;) {
        if (stop) return;
        try { r = await extractFacts(cid, { title: String(s.title || ''), kind: String(s.kind || 'document'), text, lang }); break; } catch (e) {
          const st = e instanceof ApiError ? e.status : 0;
          if (st === 429) { await limitWait((e as ApiError).retryAfter, (until) => patch({ until })); continue; }
          if (st === 503) useWork.setState({ ai: false });
          done.err = 'fail';
          done.errTitle = String(s.title || '');
          stop = true;
          return;
        }
      }
      const a = onCompany(cid, (c) => { const src = c.sources.find((x) => x.id === sid); return src ? aiAddFacts(c, src, r.facts || []) : { n: 0, known: 0 }; }) || { n: 0, known: 0 };
      done.n += a.n;
      done.known += a.known;
      done.dropped += (r.dropped && r.dropped.evidence) || 0;
    }
    onCompany(cid, (c) => { const src = c.sources.find((x) => x.id === sid); if (src) src.aiAt = Date.now(); });
    done.sources++;
  };
  const worker = async () => {
    while (!stop && next < todo.length) {
      const sid = todo[next++];
      await one(sid);
      fin++;
      patch({ i: Math.min(todo.length, fin + 1) });
    }
  };
  try {
    await Promise.all(Array.from({ length: Math.min(AI_PAR, todo.length) }, worker));
  } finally {
    useWork.setState({ aiRead: null });
  }
  useWork.setState({ aiDone: done });
  if (done.sources || done.n) onCompany(cid, (c) => log(c, 'discovery', `The AI read ${done.sources} source(s) and suggested ${done.n} new finding(s) for review`, `قرأ الذكاء الاصطناعي ${done.sources} مصدر واقترح ${done.n} نتيجة جديدة للمراجعة`));
  if (useApp.getState().active === cid && done.n) toast(L(`${done.n} new finding(s) suggested by the AI — they wait for your review in Company info.`, `اقترح الذكاء الاصطناعي ${done.n} نتيجة جديدة — بانتظار مراجعتك في معلومات الشركة.`), 'ok');
}
