import { test, expect } from 'vitest';
import { render, act } from '@testing-library/react';
import { useState } from 'react';
import golden from '../lib/golden/bidi.json';
import type { GoldenCase } from '../lib/golden/normalize.ts';
import { bdRuns, bidiPass, LRI, PDI, useBidi } from './bidi.ts';
import { useRef } from 'react';

const G = golden as GoldenCase[];
/* our isolation marks, written the way the old page wrote its elements, to compare with its HTML */
const asOld = (html: string) => html.split(LRI).join('<bdi dir="ltr">').split(PDI).join('</bdi>');

test('bd matches the old page (golden)', () => {
  for (const g of G.filter((x) => x.fn === 'bd')) {
    const html = bdRuns(g.in[0], 'ar').map((r) => (typeof r === 'string' ? r : `<bdi>${r.r}</bdi>`)).join('');
    expect(html).toBe(g.out);
  }
});

test('the isolation pass matches the old bidiPass (golden)', () => {
  for (const g of G.filter((x) => x.fn === 'bidiPass')) {
    const d = document.createElement('div');
    d.innerHTML = g.in[0] as string;
    bidiPass(d, 'ar');
    expect(asOld(d.innerHTML), g.in[0] as string).toBe(g.out);
  }
});

test('the pass edits text in place, runs twice without change, and English removes the marks', () => {
  const d = document.createElement('div');
  d.innerHTML = '<p>زيارات Facebook 12%</p>';
  const node = d.querySelector('p')!.firstChild!;
  bidiPass(d, 'ar');
  expect(d.querySelector('p')!.firstChild).toBe(node); // the same text node React rendered
  const once = d.innerHTML;
  bidiPass(d, 'ar');
  expect(d.innerHTML).toBe(once);
  bidiPass(d, 'en');
  expect(d.textContent).toBe('زيارات Facebook 12%');
});

function Live({ lang }: { lang: 'en' | 'ar' }) {
  const ref = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(1);
  useBidi(ref, lang);
  return <div ref={ref}><p>زيارات Facebook {n}%</p><button onClick={() => setN(n + 1)}>more</button>{n > 2 && <span>جديد GA4</span>}</div>;
}

test('React updates keep working and new text is isolated', async () => {
  const v = render(<Live lang="ar" />);
  await act(async () => {});
  expect(v.container.querySelector('p')!.textContent).toBe(`زيارات ${LRI}Facebook 1%${PDI}`);
  await act(async () => { v.getByRole('button').click(); });
  await act(async () => { v.getByRole('button').click(); });
  expect(v.container.querySelector('p')!.textContent).toBe(`زيارات ${LRI}Facebook 3%${PDI}`);
  expect(v.container.querySelector('span')!.textContent).toBe(`جديد ${LRI}GA4${PDI}`);
  v.rerender(<Live lang="en" />);
  await act(async () => {});
  expect(v.container.querySelector('span')!.textContent).toBe('جديد GA4');
  v.unmount(); // no React error from text nodes it no longer recognises
});
