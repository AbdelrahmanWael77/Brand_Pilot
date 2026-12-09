/* Reading a website into sources, and its brand identity (ported from public/index.html scan 5072, siteRead 5092,
   siteReadAll 5087, siteSkip 3443, siteGoOn 5341, brandScan 2730). Progress lives in useWork; company changes go
   through useApp.updateCompany(cid, …) for the company that started the read, whatever company is open by then. */
import { fetchUrl, websiteBrand, websitePages } from '../api/endpoints.ts';
import { brandAdd, LOGO_MAX, logoOk, type LogoPng } from '../lib/brand.ts';
import { hsh, logoPrep, logoWhy } from '../lib/logoPrep.ts';
import { brandNote, pgKey, pgPath, siteAdd, siteErr, siteHave } from '../lib/website.ts';
import { SRC_MAX } from '../lib/sources.ts';
import { pick } from '../i18n/lang.ts';
import { toast } from '../ui/toast.ts';
import { autoDiscover, cancelAuto, discover, onHome } from './discover.ts';
import { useApp } from './store.ts';
import { limitWait, patchSite, useWork, type Site } from './work.ts';
import type { Company } from './company.ts';

const L = (en: string, ar?: string) => pick(useApp.getState().lang, en, ar);
const company = (cid: string) => useApp.getState().companies[cid];
/** Runs a change on one company (by id) and returns what the change returned. */
function onCompany<T>(cid: string, fn: (c: Company) => T): T | undefined {
  let out: T | undefined;
  if (!company(cid)) return undefined;
  useApp.getState().updateCompany(cid, (c) => { out = fn(c); });
  return out;
}
/** A page longer than 200,000 characters: say only its first part was kept (the old addText toast). */
const cutToast = (a: false | { title: string; cut: boolean } | undefined) => {
  if (!a || !a.cut) return;
  const n = SRC_MAX.toLocaleString('en');
  toast(a.title + ': ' + L('longer than ' + n + ' characters — only the first ' + n + ' were kept.', 'أطول من ' + n + ' حرف — تم الاحتفاظ بأول ' + n + ' حرف فقط.'));
};
export const sitePending = (cid: string) => { const x = useWork.getState().site; return !!(x && x.cid === cid && x.st !== 'done'); };

/** Reads the first page of a website, adds it as a source, and offers the site's other pages to pick. */
export async function scan(cid: string, url: string): Promise<void> {
  const u = String(url || '').trim();
  if (!/^https?:\/\//i.test(u)) return toast(L('Enter a website URL starting with https:// first.', 'أدخل رابط الموقع أولاً (يبدأ بـ https://).'), 'err');
  const w = useWork.getState();
  if (w.scanning || (w.site && w.site.st === 'read')) return toast(L('The website is still being read.', 'ما زالت قراءة الموقع جارية.'));
  useWork.setState({ scanning: true, site: null, rd: { cid, kind: 'site', url: u, t0: Date.now() } });
  const { r, code } = await websitePages(cid, u);
  useWork.setState({ scanning: false });
  if (!r) {
    useWork.setState({ rd: null });
    toast(siteErr(code, L) + ' ' + L('You can save the page as HTML and upload it, or paste its text.', 'يمكنك حفظ الصفحة كـHTML ورفعها، أو لصق نصها.'), 'err');
    return;
  }
  const c0 = company(cid);
  if (!c0) return;
  const have = siteHave(c0), known = have.has(pgKey(r.url));
  const got = !known ? onCompany(cid, (c) => siteAdd(c, r, undefined, L)) : false;
  if (got) cutToast(got);
  const added = !!got;
  if (added) have.add(pgKey(r.url));
  const seen = new Set<string>();
  const links = (Array.isArray(r.links) ? r.links : [])
    .filter((l) => l && typeof l.url === 'string' && pgKey(l.url) && !seen.has(l.url) && !!seen.add(l.url))
    .slice(0, 80).map((l) => ({ url: l.url, label: String(l.label || '') }));
  const sel = (Array.isArray(r.chosen) ? r.chosen : []).filter((x) => seen.has(x) && !have.has(pgKey(x)));
  if (!added && !known) toast(L('The first page returned no readable text — it may be built by scripts.', 'لم تُرجع الصفحة الأولى نصاً مقروءاً — ربما تُبنى بالسكربتات.'), 'err');
  /* the page picker only for the company that is open (old: C()===c); otherwise its follow-ups run now */
  if (links.length && useApp.getState().active === cid) {
    useWork.setState({ site: { cid, st: 'pick', url: r.url, links, sel, sug: [...sel], by: r.chosenBy === 'ai' ? 'ai' : 'rules', brand: r.url, i: 0, n: 0, ok: 0, dup: 0, fail: [], left: 0, limit: false, cur: '', until: 0 } });
  } else if (added) toast(L('Website page read and added as a source. No links to other pages of the site were found on it.', 'تمت قراءة صفحة الموقع وإضافتها كمصدر. لم توجد فيها روابط لصفحات أخرى من الموقع.'), 'ok');
  else if (known) toast(L('This page is already one of your sources, and no links to other pages were found on it.', 'هذه الصفحة موجودة بالفعل ضمن مصادرك، ولم توجد فيها روابط لصفحات أخرى.'));
  if (!sitePending(cid)) { void brandScan(cid, r.url); if (added) autoDiscover(cid); }
}

/** Ticks or unticks a page in the picker. */
export function tick(url: string, on: boolean): void {
  const x = useWork.getState().site;
  if (!x || x.st !== 'pick') return;
  patchSite({ sel: on ? [...new Set([...x.sel, url])] : x.sel.filter((u) => u !== url) });
}

/** Reads every page not read yet. */
export function readAll(cid: string): Promise<void> {
  const x = useWork.getState().site, c = company(cid);
  if (!x || x.cid !== cid || x.st !== 'pick' || !c) return Promise.resolve();
  const have = siteHave(c);
  patchSite({ sel: x.links.filter((l) => !have.has(pgKey(l.url))).map((l) => l.url) });
  return readSelected(cid);
}

/** Reads the ticked pages, 4 at a time; each page becomes its own source. At the server's reading allowance a
 *  reader waits the time it gives and goes on by itself. */
export async function readSelected(cid: string): Promise<void> {
  const x = useWork.getState().site;
  if (!x || x.cid !== cid || x.st !== 'pick' || !x.sel.length) return;
  const todo = x.links.filter((l) => x.sel.includes(l.url));
  patchSite({ st: 'read', i: 0, n: todo.length, ok: 0, dup: 0, fail: [], left: 0, limit: false, cur: '', until: 0 });
  const get = () => useWork.getState().site as Site;
  const has = (u: string) => { const c = company(cid); return !!c && siteHave(c).has(pgKey(u)); };
  let nx = 0;
  const page = async (l: { url: string; label: string }) => {
    const t = l.label || pgPath(l.url);
    patchSite({ i: get().i + 1, cur: t });
    if (has(l.url)) { patchSite({ dup: get().dup + 1 }); return; }
    let o = await fetchUrl(cid, l.url);
    while (o.code === 'too_many_attempts') { await limitWait(o.wait, (until) => patchSite({ until })); o = await fetchUrl(cid, l.url); }
    if (!o.r) { patchSite({ fail: [...get().fail, { t, why: siteErr(o.code, L) }] }); return; }
    const r = o.r;
    if (has(r.url)) { patchSite({ dup: get().dup + 1 }); return; }
    const added = onCompany(cid, (c) => siteAdd(c, r, l.label, L));
    if (added) { patchSite({ ok: get().ok + 1 }); cutToast(added); }
    else patchSite({ fail: [...get().fail, { t, why: L('No readable text came back — the page may need JavaScript.', 'لم يعد نص مقروء — ربما تحتاج الصفحة إلى JavaScript.') }] });
  };
  await Promise.all(Array.from({ length: Math.min(4, todo.length) }, async () => { while (nx < todo.length) await page(todo[nx++]); }));
  patchSite({ st: 'done', cur: '' });
  siteGoOn(cid);
}

/** "Only the first page": skip the picker; or, once done, close the reading. */
export function skip(cid: string): void {
  const x = useWork.getState().site;
  if (x && x.st === 'pick') { patchSite({ st: 'done', skip: true, i: 0, n: 0, ok: 0, dup: 0, fail: [], left: 0, limit: false, cur: '' }); siteGoOn(cid); }
  else if (x && x.st === 'done') useWork.setState({ site: null, rd: null });
}

/** After the pages: the brand scan once, then fact finding. */
export function siteGoOn(cid: string): void {
  const x = useWork.getState().site;
  if (x && x.cid === cid && x.brand) { const u = x.brand; patchSite({ brand: null }); void brandScan(cid, u); }
  /* on Home the reading starts at once with its steps (the old siteGoOn on view 'dash') */
  const c = useApp.getState().companies[cid];
  if (onHome(cid) && !useWork.getState().disc && c && c.sources.some((s) => s.text && !s.an)) { cancelAuto(cid); discover(cid); }
  else autoDiscover(cid);
}

/** Colours, font and logo versions from the website, proposed as pending findings. Each logo version is stored as a
 *  PNG and measured first; one that cannot be converted is not proposed. */
export async function brandScan(cid: string, url: string): Promise<void> {
  if (useWork.getState().brandBusy) return toast(L('The brand identity of a website is still being read — try again in a moment.', 'ما زالت قراءة هوية علامة من موقع جارية — حاول بعد قليل.'));
  useWork.setState({ brandBusy: cid, brandNotes: null });
  const o = await websiteBrand(cid, url);
  const bad: string[] = [];
  const logosPng: LogoPng[] = [];
  if (o.r) {
    const src = (Array.isArray(o.r.logos) && o.r.logos.length ? o.r.logos : o.r.logo ? [o.r.logo] : []).filter((x) => x && logoOk(x.dataUrl)).slice(0, LOGO_MAX);
    for (const x of src) {
      try {
        const p = await logoPrep(String(x.dataUrl));
        logosPng.push({ ...x, key: hsh(String(x.dataUrl)), png: p.png, meas: p.meas } as LogoPng);
      } catch (e) {
        const w = logoWhy(e);
        bad.push(L('A logo version could not be converted to PNG, so it was not proposed: ', 'تعذّر تحويل نسخة من الشعار إلى PNG، لذلك لم تُقترح: ') + L(w[0], w[1]));
      }
    }
  }
  useWork.setState({ brandBusy: null });
  if (!o.r) {
    const note = L('Brand colours, font and logo could not be read: ', 'تعذّرت قراءة ألوان العلامة وخطها وشعارها: ') + siteErr(o.code, L);
    useWork.setState({ brandNotes: { cid, notes: [note] } });
    toast(note, 'err');
    return;
  }
  const reply = { ...o.r, logosPng };
  const n = onCompany(cid, (c) => brandAdd(c, reply, url)) || 0;
  useWork.setState({ brandNotes: { cid, notes: (Array.isArray(o.r.notes) ? o.r.notes : []).map((x) => brandNote(x, L)).filter(Boolean).concat(bad) } });
  toast(n ? L(`${n} brand identity finding(s) found on your website — review them in Company info.`, `وُجدت ${n} نتيجة عن هوية العلامة في موقعك — راجعها في معلومات الشركة.`) : L('Nothing new for the brand identity was found on the website.', 'لم يُعثر على جديد في هوية العلامة على الموقع.'), n ? 'ok' : '');
}
