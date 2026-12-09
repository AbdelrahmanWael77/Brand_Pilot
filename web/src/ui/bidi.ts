/* Arabic screens: each Latin / numeric run ("Facebook 12%", "/pricing", "1,233") is isolated so it keeps its own
   order inside right-to-left text. The old page did this two ways: bd() (2306–2308) while building HTML, and
   bidiPass() (3267–3274) over the page after each render. BD is the same pattern in both (and in server/report.js). */

/** The old page's run pattern (public/index.html 2307). */
export const BD = /(?:[+\-\/#@$](?=[A-Za-z0-9]))?[A-Za-z0-9](?:(?:[A-Za-z0-9 .,%\/:+'&_\-–→÷×=]|\([A-Za-z0-9 .,%\/:+'&_\-–→÷×=]*\))*(?:[A-Za-z0-9%]|\([A-Za-z0-9 .,%\/:+'&_\-–→÷×=]*\)))?/g;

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
