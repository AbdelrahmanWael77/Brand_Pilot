/** Golden comparisons: ids made by uid() (a 1–2 letter prefix + 7 base-36 characters) become id#n in order of first
 *  appearance, and undefined values are dropped (JSON has none), so a port and the old page compare equal. */
export function normalize(x: unknown): unknown {
  const ids = new Map<string, string>();
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') {
      if (/^[a-z]{1,2}[0-9a-z]{7}$/.test(v) && /\d/.test(v)) {
        if (!ids.has(v)) ids.set(v, `id#${ids.size + 1}`);
        return ids.get(v);
      }
      return v;
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') {
      const o: Record<string, unknown> = {};
      for (const [k, val] of Object.entries(v)) if (val !== undefined) o[k] = walk(val);
      return o;
    }
    return v;
  };
  return walk(JSON.parse(JSON.stringify(x ?? null)));
}

export type GoldenCase = { fn: string; in: unknown[]; out: unknown };
