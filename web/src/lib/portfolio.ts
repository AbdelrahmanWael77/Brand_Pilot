/* The company CV's project entries ("name | industry | service | year | outcome"), grouped by industry and by service:
   portfolio() in public/index.html 4933–4934. Golden-tested (golden/portfolio.json). */
import type { Company, Finding } from '../state/company.ts';
import { groupBy } from './format.ts';

export type Project = { f: Finding; name: string; ind: string; svc: string; year: number; out: string; ok: boolean };
export type ProjectGroup = { n: string; c: number; rs: Project[] };

export function portfolio(c: Company): { pr: Project[]; ind: ProjectGroup[]; svc: ProjectGroup[]; noOut: Project[]; last: number } {
  const fs = c.findings.filter((f) => f.cat === 'projects' && f.status !== 'rejected' && f.type !== 'unknown');
  const pr: Project[] = fs.map((f) => {
    const p = String(f.text).split('|').map((x) => x.trim());
    return { f, name: p[0], ind: p[1] || '', svc: p[2] || '', year: +(p[3] || (String(f.text).match(/\b(20\d\d)\b/) || [])[1] || 0), out: p[4] || '', ok: f.status === 'approved' };
  });
  const cnt = (k: 'ind' | 'svc') => Object.entries(groupBy(pr.filter((p) => p[k]) as unknown as Record<string, unknown>[], k))
    .map(([n, rs]) => ({ n, c: rs.length, rs: rs as unknown as Project[] })).sort((a, b) => b.c - a.c);
  return { pr, ind: cnt('ind'), svc: cnt('svc'), noOut: pr.filter((p) => !p.out), last: Math.max(0, ...pr.map((p) => p.year)) };
}
