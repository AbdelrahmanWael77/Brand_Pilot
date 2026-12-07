/* Approvals recorded on the server (newDesign P4), ported from decSync (2624–2633) and apprLine0 (2637) in
   public/index.html. After each save the page sends only the decisions a person made here (approve, reject, back to
   review, re-approve, facts they typed), then reads the server's statuses again. */
import type { Decision, DecisionResult, ServerFact } from '../api/endpoints.ts';
import type { ApprovalEntry } from '../lib/knowledge.ts';
import type { Company, Finding } from './company.ts';

const addDays = (d: string, n: number) => {
  const x = new Date(d + 'T00:00:00Z');
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

/** The decisions to send for this company, in finding order (the rules of decSync). */
export function decisionsFor(c: Company, facts: ServerFact[], tracked: boolean, today: string): Decision[] {
  const map = Object.fromEntries(facts.map((f) => [f.id, f]));
  const out: Decision[] = [];
  for (const f of c.findings) {
    const s = map[f.id];
    if (!s) continue;
    if (f.dec === 'r' && s.status !== 'rejected') out.push({ id: f.id, status: 'rejected' });
    else if (f.dec === 'p' && s.approval) out.push({ id: f.id, status: 'pending' });
    else if (f.dec === 'ra' && f.status === 'approved') out.push({ id: f.id, status: 'approved', reviewBy: addDays(today, 365) });
    else if (f.status === 'approved' && (f.dec === 'a' || (f.type === 'user' && !s.approval && tracked)) && !(s.approval && s.status === 'approved')) out.push({ id: f.id, status: 'approved' });
  }
  return out;
}

export type ApprovalState =
  | { kind: 'legacy' }
  | { kind: 'saving' }
  | { kind: 'expired'; reviewBy?: string }
  | { kind: 'unrecorded' }
  | { kind: 'recorded'; by?: string | null; at?: string; reviewBy?: string };

/** The line under an approved fact: approved before tracking, being recorded, past its review date, not recorded,
 *  or who approved it and when. null when there is nothing to say (not approved, a conflict, or nothing read yet). */
export function approvalState(f: Finding, entry: ApprovalEntry | undefined): ApprovalState | null {
  if (f.status !== 'approved' || f.type === 'conflict') return null;
  if (!entry) return null;
  const s = entry.map[f.id] as ServerFact | undefined;
  if (!entry.tracked || (s && s.approval && s.approval.legacy && s.status === 'approved')) return { kind: 'legacy' };
  if (!s || (s.status === 'pending' && f.dec)) return { kind: 'saving' };
  if (s.status === 'expired') return { kind: 'expired', reviewBy: s.approval?.reviewBy };
  if (s.status === 'pending') return { kind: 'unrecorded' };
  if (s.approval) return { kind: 'recorded', by: s.approval.by, at: s.approval.at, reviewBy: s.approval.reviewBy };
  return null;
}

export type ApprovalSyncDeps = {
  listFacts(id: string): Promise<{ facts: ServerFact[]; tracked?: boolean }>;
  sendDecisions(id: string, decisions: Decision[]): Promise<{ results: DecisionResult[] }>;
  getCompany(id: string): Company | undefined;
  /** remove `dec` from these findings (the server accepted their decisions) — only where `dec` is still the one that
   *  was sent: a decision changed while the request was in flight is kept for the next run */
  clearDecs(id: string, sent: { id: string; dec: Finding['dec'] }[]): void;
  setEntry(id: string, entry: ApprovalEntry): void;
};

/** One run per company at a time; errors are swallowed (the next save tries again), as in the old page. */
export function createApprovalSync(deps: ApprovalSyncDeps) {
  const busy = new Set<string>(), again = new Set<string>();
  return async function run(id: string): Promise<void> {
    const c = deps.getCompany(id);
    if (!c) return;
    /* asked for while a run is going on: run once more afterwards, so a decision made meanwhile is sent */
    if (busy.has(id)) { again.add(id); return; }
    busy.add(id);
    try {
      let r = await deps.listFacts(id);
      const cur = deps.getCompany(id) || c;
      const dec = decisionsFor(cur, r.facts, !!r.tracked, new Date().toISOString().slice(0, 10));
      if (dec.length) {
        const was = new Map(cur.findings.map((f) => [f.id, f.dec]));
        const res = await deps.sendDecisions(id, dec.slice(0, 500));
        deps.clearDecs(id, (res.results || []).filter((x) => !x.error).map((x) => ({ id: x.id, dec: was.get(x.id) })));
        r = await deps.listFacts(id);
      }
      deps.setEntry(id, { tracked: !!r.tracked, map: Object.fromEntries(r.facts.map((f) => [f.id, f])) });
    } catch {
      /* the next save tries again */
    } finally {
      busy.delete(id);
      if (again.delete(id)) await run(id);
    }
  };
}
