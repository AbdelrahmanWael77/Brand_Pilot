import { create } from 'zustand';

/* Short messages at the bottom of the screen, as the old page's toast(): 3.5 s, errors 7 s. */
export type Toast = { id: number; text: string; kind: '' | 'ok' | 'err' };
let next = 1;
export const useToasts = create<{ list: Toast[] }>()(() => ({ list: [] }));

export function toast(text: string, kind: Toast['kind'] = ''): void {
  if (!text) return;
  const t = { id: next++, text, kind };
  useToasts.setState((s) => ({ list: [...s.list, t] }));
  setTimeout(() => useToasts.setState((s) => ({ list: s.list.filter((x) => x.id !== t.id) })), kind === 'err' ? 7000 : 3500);
}
