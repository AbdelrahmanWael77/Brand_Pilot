import { useEffect, type RefObject } from 'react';
/* Arabic screens: each Latin / numeric run ("Facebook 12%", "/pricing", "1,233") is isolated so it keeps its own
   order inside right-to-left text. The old page did this two ways: bd() (2306–2308) while building HTML, and
   bidiPass() (3267–3274) over the page after each render. BD is the same pattern in both (and in server/report.js). */

/** The old page's run pattern (public/index.html 2307). */
export const BD = /(?:[+\-/#@$](?=[A-Za-z0-9]))?[A-Za-z0-9](?:(?:[A-Za-z0-9 .,%/:+'&_\-–→÷×=]|\([A-Za-z0-9 .,%/:+'&_\-–→÷×=]*\))*(?:[A-Za-z0-9%]|\([A-Za-z0-9 .,%/:+'&_\-–→÷×=]*\)))?/g;

export type Run = string | { r: string };

/** bd() as data: in English the whole text; in Arabic plain parts and isolated runs ({ r }). */
export function bdRuns(s: unknown, lang: 'en' | 'ar'): Run[] {
  const t = String(s ?? '');
  if (lang !== 'ar') return [t];
  const out: Run[] = [];
  let i = 0;
  for (const m of t.matchAll(new RegExp(BD.source, 'g'))) {
    if (m.index! > i) out.push(t.slice(i, m.index));
    out.push({ r: m[0] });
    i = m.index! + m[0].length;
  }
  if (i < t.length) out.push(t.slice(i));
  return out;
}

/* The old bidiPass, React-safe. The old page replaced each text node with <bdi dir="ltr"> elements; React keeps
   references to the text nodes it rendered, so replacing them would break its updates. Instead the same runs get the
   Unicode isolation marks LRI … PDI, which browsers treat exactly as <bdi dir="ltr">, written into the text node
   itself. Same skips as the old page: form fields, code, SVG, [dir="ltr"], and a <bdi> that already holds one run. */
export const LRI = '⁦', PDI = '⁩';
const MARKS = /[⁦⁩]/g;
const BDSKIP = 'script,style,textarea,select,option,svg,pre,code,[dir="ltr"],input';

/** The text with each Latin / number run isolated (any earlier marks removed first). */
export function isolate(s: string): string {
  const t = s.replace(MARKS, '');
  return t.replace(new RegExp(BD.source, 'g'), (m) => LRI + m + PDI);
}

const unmark = (s: string) => s.replace(MARKS, '');

/** Isolates the runs of every text under root in Arabic; in English removes the marks again. React renders
 *  `Facebook {n}%` as several adjacent text nodes; they are read as one text (as the old page's HTML string was), and
 *  a run's LRI and PDI may land in different nodes of the group — browsers pair them across inline text. */
export function bidiPass(root: Element, lang: 'en' | 'ar'): void {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  if (lang !== 'ar') {
    for (let n = w.nextNode(); n; n = w.nextNode()) { const v = n.nodeValue || ''; const u = unmark(v); if (u !== v) n.nodeValue = u; }
    return;
  }
  const one = new RegExp('^(?:' + BD.source + ')$');
  const seen = new Set<Node>();
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (seen.has(n)) continue;
    /* the group: this text node and the text nodes right after it */
    const group: Node[] = [];
    for (let x: Node | null = n; x && x.nodeType === Node.TEXT_NODE; x = x.nextSibling) { group.push(x); seen.add(x); }
    const p = n.parentElement;
    if (!p || p.closest(BDSKIP)) continue;
    const raw = group.map((x) => unmark(x.nodeValue || ''));
    const all = raw.join('');
    if (p.tagName === 'BDI' && one.test(all.trim())) continue;
    /* where each run starts and ends in the joined text */
    const opens = new Set<number>(), closes = new Set<number>();
    for (const m of all.matchAll(new RegExp(BD.source, 'g'))) { opens.add(m.index!); closes.add(m.index! + m[0].length); }
    let at = 0;
    group.forEach((x, i) => {
      const s = raw[i];
      let out = '';
      for (let k = 0; k <= s.length; k++) {
        const pos = at + k;
        /* a run ending exactly at a node boundary closes in the node where it ends */
        if (closes.has(pos) && k > 0) out += PDI;
        if (opens.has(pos) && k < s.length) out += LRI;
        if (k < s.length) out += s[k];
      }
      at += s.length;
      if (out !== x.nodeValue) x.nodeValue = out;
    });
  }
}

/** Keeps the isolation applied under ref while the language is Arabic, re-applying it after every change React
 *  makes (its own writes settle at once: a second pass finds nothing to change). */
export function useBidi(ref: RefObject<HTMLElement | null>, lang: 'en' | 'ar'): void {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    bidiPass(el, lang);
    if (lang !== 'ar') return;
    const mo = new MutationObserver(() => bidiPass(el, 'ar'));
    mo.observe(el, { subtree: true, childList: true, characterData: true });
    return () => mo.disconnect();
  }, [ref, lang]);
}
