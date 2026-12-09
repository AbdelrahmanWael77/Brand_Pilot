/* Home helpers, ported from public/index.html: greet (3350), goalTxt (3351), ASKQ (5590), stepOf (5632). */
import type { Company } from '../state/company.ts';
import { periods } from './metrics.ts';
import type { AuditItem } from '../ui/Evidence.tsx';

type L = (en: string, ar?: string) => string;

/** The greeting for the local hour (passed in, so it can be tested). */
export const greet = (hour: number, L: L) => (hour < 12 ? L('Good morning', 'صباح الخير') : hour < 18 ? L('Good afternoon', 'مساء الخير') : L('Good evening', 'مساء الخير'));

/** The company's goal in the reader's language. */
export const goalTxt = (c: Company, lang: 'en' | 'ar') => (lang === 'ar' && c.objectiveAr ? String(c.objectiveAr) : String(c.objective || ''));

/** The suggested questions for the Director. */
export const ASKQ = (L: L) => [L('What should we do first?', 'بماذا نبدأ؟'), L('Why so few enquiries?', 'لماذا الاستفسارات قليلة؟'), L('Which channel works best?', 'أي قناة تنجح أكثر؟'), L('How did the last 28 days go?', 'كيف كانت آخر 28 يوماً؟')];

/** A recommendation as one short step: its own step, its title, or the start of its action (at most 12 words). */
export function stepOf(x: Pick<AuditItem, 'step' | 'title' | 'action'>): string {
  if (x.step) return String(x.step);
  if (x.title) return x.title;
  const t = String(x.action || x.title || '').split(/[:;،؛]|, (?:instead|then|and|so|بدلاً)/)[0].trim().replace(/[.]$/, ''), w = t.split(/\s+/);
  return w.length > 12 ? w.slice(0, 12).join(' ') + '…' : t;
}

/** Still being set up (inSetup 5287): nothing approved and no performance data (no data, no period). */
export const inSetup = (c: Company) => !c.findings.some((f) => f.status === 'approved') && !periods(c, '28');
