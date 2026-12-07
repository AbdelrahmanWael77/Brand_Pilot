import { vi } from 'vitest';

/** Golden comparisons: undefined values are dropped (the old page's results went through JSON). */
export function normalize(x: unknown): unknown {
  return JSON.parse(JSON.stringify(x ?? null));
}

export type GoldenCase = { fn: string; in: unknown[]; out: unknown };

/** Runs fn the way the recorder ran the old page (scripts/golden/record.mjs): Math.random seeded (mulberry32,
 *  seed 1) and the clock at 2026-12-07T10:00:00Z, so generated ids and dates are identical on both sides. */
export function goldenEnv<T>(fn: () => T): T {
  let a = 1;
  const rnd = vi.spyOn(Math, 'random').mockImplementation(() => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
  vi.useFakeTimers({ now: Date.parse('2026-12-07T10:00:00Z'), toFake: ['Date'] });
  try {
    return fn();
  } finally {
    vi.useRealTimers();
    rnd.mockRestore();
  }
}
