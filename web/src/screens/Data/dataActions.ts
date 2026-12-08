/* The Data screen's actions, ported from public/index.html: imp 5263 and files 5103 (importing files, here one
   function for both), importExcel's messages 5053, tpl 5264, clearData 5265, loadBase 5266, loadCamp 5267.
   File reading is async; each import then runs inside one updateCompany(cid, …), with the company the action
   started in. Messages are toasted in the current language. */
import { importRows, importSheets, wantsTag, type ImportError } from '../../lib/dataImport.ts';
import { SCH, PLK, PLN, impPl, impNote, kindLbl, cardNote, type DataRow, type ImportRecord, type Kind } from '../../lib/dataParse.ts';
import { learn, type Camp } from '../../lib/results.ts';
import { tagged } from '../../lib/tagging.ts';
import { loadFixtures } from '../../lib/fixtures.ts';
import { readSheets, XLS_WHY } from '../../lib/xlsx.ts';
import { log } from '../../lib/knowledge.ts';
import { download } from '../../lib/download.ts';
import { arabDigits } from '../../lib/format.ts';
import { SRC_FILE_MAX } from '../../lib/sources.ts';
import { addTextMsgs } from '../Sources/sourceActions.ts';
import type { Company } from '../../state/company.ts';
import { useApp } from '../../state/store.ts';
import { useWork } from '../../state/work.ts';
import { askBox } from '../../ui/ask.tsx';
import { toast } from '../../ui/toast.ts';
import type { CardKey } from './conn.ts';

type L = (en: string, ar?: string) => string;
export type ImportCtx = {
  L: L;
  lang: 'en' | 'ar';
  /** The card the file was added on (its dataset and platform); none for "several files" and Sources. */
  card?: { kind: Kind; plat: string };
  /** On the Data screen: a meta import with untagged posts opens Tag posts, as the old page did on view integ. */
  onData?: boolean;
};

const ext = (name: string) => name.split('.').pop()!.toLowerCase();
const update = (cid: string, fn: (c: Company) => void) => useApp.getState().updateCompany(cid, fn);

function openTag(cid: string, kind: Kind, origin: ImportRecord['origin'], rows: DataRow[], ctx: ImportCtx) {
  /* only while the Data screen of this company is on screen when the import finishes */
  if (ctx.onData && useWork.getState().dataOn && useApp.getState().active === cid && wantsTag(kind, origin, rows)) useWork.setState((w) => ({ tag: { cid, f: null, p: w.tag && w.tag.cid === cid ? w.tag.p : '' } }));
}

/** Imports files into company `cid`. CSV/JSON/Excel only; returns true when a text source was added (an unrecognised
 *  JSON file on Sources or "several files"), so the caller can start fact finding. */
export async function importFiles(cid: string, files: File[], ctx: ImportCtx): Promise<boolean> {
  const { L, lang } = ctx;
  let added = false;
  for (const f of files) {
    const e = ext(f.name), nm = f.name;
    if (e === 'xls' || e === 'xlsx') { await importExcel(cid, f, ctx); continue; }
    if (!ctx.card && f.size > SRC_FILE_MAX) { toast(nm + ': ' + L('file over 5 MB — too large to read here.', 'الملف أكبر من 5 ميغابايت — أكبر من أن يُقرأ هنا.'), 'err'); continue; }
    let t: string;
    try { t = await f.text(); } catch { toast(L('Could not read the file.', 'تعذّرت قراءة الملف.'), 'err'); continue; }
    let msg: [string, '' | 'ok' | 'err'] | null = null;
    const extra: string[] = [];
    update(cid, (c) => {
      const arab = arabDigits(lang, c);
      if (ctx.card) {
        /* imp: the card's dataset first; a file that fits another dataset is filed there and the toast says so */
        const want = ctx.card.kind, cp = ctx.card.plat;
        try {
          let r, moved = false;
          try { r = importRows(c, t, 'file', nm, want, L, arab); } catch (x) {
            if (!(x as ImportError).other) throw x;
            r = importRows(c, t, 'file', nm, undefined, L, arab);
            moved = true;
          }
          const i = r.info;
          learn(c, L, arab);
          msg = [(moved || i.kind !== want ? nm + ': ' + L(`this is a ${SCH[i.kind].en} file, so it was filed there, not under ${SCH[want].en}. `, `هذا ملف ${SCH[i.kind].ar}، فوُضع هناك وليس ضمن ${SCH[want].ar}. `) : '')
            + L(`${i.rows} rows imported (${i.from} → ${i.to}).`, `تم استيراد ${i.rows} صف (${i.from} → ${i.to}).`) + impNote(i, L, arab) + cardNote(i, cp, L), i.skipped || i.capped ? '' : 'ok'];
          openTag(cid, i.kind, 'file', r.rows, ctx);
        } catch (x) { msg = [nm + ': ' + (x as Error).message, 'err']; }
        return;
      }
      if (e !== 'csv' && e !== 'json') return;
      /* files: the dataset is recognised by its columns; a JSON file that is not an export is kept as a text source */
      try {
        const r = importRows(c, t, 'file', nm, undefined, L, arab), i = r.info;
        learn(c, L, arab);
        msg = [L(`${nm}: ${i.rows} rows imported as ${kindLbl(i, L)} data.`, `${nm}: تم استيراد ${i.rows} صف.`) + impNote(i, L, arab), i.skipped || i.capped ? '' : 'ok'];
        openTag(cid, i.kind, 'file', r.rows, ctx);
      } catch (x) {
        if (e === 'json' && !(x as ImportError).stop) {
          const a = addTextMsgs(c, nm, 'document', t, L('Source', 'المصدر'));
          a.msgs.forEach((m) => m && extra.push(L(m.text[0], m.text[1])));
          if (a.ok) { added = true; msg = [nm + ': ' + L('not a recognised performance export — kept as a text source.', 'ليس تصدير أداء معروفاً — حُفظ كمصدر نصي.'), '']; }
        } else msg = [nm + ': ' + (x as Error).message, 'err'];
      }
    });
    extra.forEach((m) => toast(m, /nothing was added|لم يُضف/.test(m) ? 'err' : ''));
    if (msg) toast(msg[0], msg[1]);
  }
  return added;
}

/** importExcel: the workbook's sheets are read first, then imported in one company update. */
async function importExcel(cid: string, f: File, ctx: ImportCtx) {
  const { L, lang } = ctx, nm = f.name;
  const r = await readSheets(f);
  if ('error' in r) return toast(nm + ': ' + L(XLS_WHY[r.error][0], XLS_WHY[r.error][1]), 'err');
  let msg: [string, '' | 'ok' | 'err'] = ['', ''];
  update(cid, (c) => {
    const arab = arabDigits(lang, c);
    const s = importSheets(c, nm, r.sheets, L, arab);
    if (!s.ok) { msg = [nm + ': ' + s.message, 'err']; return; }
    learn(c, L, arab);
    const i = s.info;
    msg = [nm + ': ' + L(`${i.rows} rows imported as ${kindLbl(i, L)} data${s.many ? ` from the sheet “${s.sheet}”` : ''}.`, `تم استيراد ${i.rows} صف${s.many ? ` من الورقة «${s.sheet}»` : ''}.`) + impNote(i, L, arab), i.skipped || i.capped ? '' : 'ok'];
    openTag(cid, i.kind, 'file', s.rows, ctx);
  });
  toast(msg[0], msg[1]);
}

const TPL_HEAD: Record<Kind, string> = {
  meta: 'date,platform,post_id,theme,language,reach,impressions,engagements,link_clicks,spend,campaign',
  ga4: 'date,channel,landing_page,device,sessions,engaged_sessions,enquiries,campaign',
  gsc: 'date,query,page,clicks,impressions,position',
  leads: 'date,source,campaign,segment,status',
};

/** A template CSV for a dataset. The meta example row keeps the old page's removed `format` value (12 values). */
export function template(k: Kind, plat: string): void {
  const ex = { meta: '2026-11-01,' + (plat || 'facebook') + ',p1,image,how-to tips,ar,1800,2200,64,21,,', ga4: '2026-11-01,Organic Search,/,mobile,120,70,3,', gsc: '2026-11-01,example query,/,4,180,7.2', leads: '2026-11-01,Facebook,my-campaign,Agencies,qualified' }[k];
  download(`brandpilot-${plat || k}-template.csv`, TPL_HEAD[k] + '\n' + ex + '\n', 'text/csv');
}

/** Removes a card's data after asking. A platform card keeps the other platforms' rows; a posts import record goes
 *  when none of its platforms has rows left (one without platform info stays while any posts row remains). */
export async function clearData(cid: string, k: CardKey, L: L): Promise<void> {
  if ((PLK as string[]).includes(k)) {
    const nm = PLN[k];
    if (!(await askBox(L(`Remove all imported ${nm[0]} rows? The rows of the other platforms are kept.`, `إزالة كل صفوف ${nm[1]} المستوردة؟ تبقى صفوف المنصات الأخرى.`)))) return;
    update(cid, (c) => {
      c.data.meta = c.data.meta.filter((r) => r.platform !== k);
      const left = c.data.meta.length;
      c.imports = (c.imports as ImportRecord[]).filter((i) => {
        if (i.kind !== 'meta') return true;
        const p = impPl(i);
        return p ? p.some((x) => c.data.meta.some((r) => r.platform === x)) : left > 0;
      });
      log(c, 'import', nm[0] + ' data removed', 'تمت إزالة بيانات ' + nm[1]);
    });
    return;
  }
  if (!(await askBox(L('Remove all imported rows of this dataset?', 'إزالة كل الصفوف المستوردة لهذه المجموعة؟')))) return;
  const kind = k as Kind;
  update(cid, (c) => {
    c.data[kind] = [];
    c.imports = (c.imports as ImportRecord[]).filter((i) => i.kind !== kind);
    log(c, 'import', `${kind.toUpperCase()} data removed`, `تمت إزالة بيانات ${kind.toUpperCase()}`);
  });
}

/** Demo mode: the demo company's baseline results. */
export function loadBase(cid: string, L: L, lang: 'en' | 'ar'): void {
  let msg: [string, 'ok' | 'err'] = ['', 'ok'];
  update(cid, (c) => {
    try {
      loadFixtures(c, 'base', null, c.demo === 'baytolive' ? 'gsc' : null, L, arabDigits(lang, c));
      msg = [L('Synthetic baseline exports imported.', 'تم استيراد بيانات الأداء التجريبية.'), 'ok'];
    } catch (e) { msg = [(e as Error).message, 'err']; }
  });
  toast(msg[0], msg[1]);
}

/** Demo mode: a campaign's results. */
export function loadCamp(cid: string, id: string, L: L, lang: 'en' | 'ar'): void {
  let msg: [string, 'ok' | 'err'] = ['', 'ok'];
  update(cid, (c) => {
    const k = (c.campaigns as Camp[]).find((x) => x.id === id);
    if (!k) return;
    try {
      loadFixtures(c, 'camp', k.slug, null, L, arabDigits(lang, c));
      msg = [L('Synthetic campaign results imported through the normal import pipeline.', 'تم استيراد نتائج الحملة التجريبية عبر مسار الاستيراد العادي.'), 'ok'];
    } catch (e) { msg = [(e as Error).message, 'err']; }
  });
  if (msg[0]) toast(msg[0], msg[1]);
}

/** A platform card has a post without a confirmed or file theme. */
export const hasUntagged = (c: Company, k: CardKey) => c.data.meta.some((r) => r.platform === k && !tagged(r as DataRow));
