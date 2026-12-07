import { test, expect } from 'vitest';
import golden from './golden/text.json';
import { normalize, type GoldenCase } from './golden/normalize.ts';
import * as T from './text.ts';

const fns: Record<string, (...a: never[]) => unknown> = {
  decEnt: T.decEnt, htmlToText: T.htmlToText, headCat: T.headCat, norm: T.norm, isAr: T.isAr, isUrl: T.isUrl,
  guessName: T.guessName,
  kCut: (text: string) => T.kCut({ text }),
  kSame: (ev: string, text: string) => T.kSame({ ev, text }),
};

/* kCtx in the old page returns HTML: compare the quote split (before / marked / after) with the <div class="kev-ctx">. */
const ctxParts = (html: string) => {
  const d = new DOMParser().parseFromString(html, 'text/html').querySelector('.kev-ctx');
  if (!d) return null;
  const m = d.querySelector('mark')!;
  const full = d.textContent ?? '';
  const i = full.indexOf(m.textContent ?? '');
  return { before: full.slice(0, i), mark: m.textContent, after: full.slice(i + (m.textContent ?? '').length) };
};

test('every text helper matches the old page (golden)', () => {
  for (const c of golden as GoldenCase[]) {
    if (c.fn === 'kCtx') {
      const [text, ev] = c.in as [string, string];
      expect(T.findQuote(text, ev), `kCtx ${ev}`).toEqual(ctxParts(c.out as string));
      continue;
    }
    expect(normalize(fns[c.fn](...(c.in as never[]))), `${c.fn}(${JSON.stringify(c.in)})`).toEqual(normalize(c.out));
  }
});
