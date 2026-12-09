import { create } from 'zustand';

/* Work in progress (the old SRV, memory only, never saved): website reading, brand scan, fact finding. Every entry
   carries the id of the company it belongs to (cid), so a company switch never sends results to the wrong company. */

export type SiteLink = { url: string; label: string };
export type Site = {
  cid: string;
  st: 'pick' | 'read' | 'done';
  url: string;
  links: SiteLink[];
  sel: string[];
  sug: string[];
  by: 'ai' | 'rules';
  /** the page whose brand is scanned once the pages are read (null once started) */
  brand: string | null;
  i: number; n: number; ok: number; dup: number;
  fail: { t: string; why: string }[];
  left: number; limit: boolean; cur: string; skip?: boolean;
  /** paused at the server's reading allowance until this time (ms), 0 when not paused */
  until: number;
};
export type ReadTrack = { cid: string; kind: 'site'; url: string; t0: number };
export type AiRead = { cid: string; title: string; i: number; n: number; until: number };
export type AiDone = { cid: string; n: number; known: number; dropped: number; sources: number; err?: string; errTitle?: string; seen?: boolean };
export type Disc = { cid: string; step: number };
export type DiscDone = { cid: string; n: number; seen?: boolean };

export type Work = {
  rd: ReadTrack | null;
  scanning: boolean;
  site: Site | null;
  brandBusy: string | null;
  brandNotes: { cid: string; notes: string[] } | null;
  disc: Disc | null;
  discDone: DiscDone | null;
  aiWait: string | null;
  aiRead: AiRead | null;
  aiDone: AiDone | null;
  /** AI available on the server (GET /api/ai/status): null = not known yet */
  ai: boolean | null;
  /** Tag posts is open on the Data screen for this company (the old S.ui.tag / tagF / tagP). */
  tag: Tag | null;
  /** Home is on screen for this company: reading runs with its visible steps there (the old view === 'dash'). */
  homeOn: string | null;
  /** The Data screen is on screen (the old page checked S.ui.view==='integ' when an import finished). */
  dataOn: boolean;
};
export type Tag = { cid: string; f: 'sug' | 'nosug' | 'done' | 'all' | null; p: string };

export const useWork = create<Work>()(() => ({
  rd: null, scanning: false, site: null, brandBusy: null, brandNotes: null,
  disc: null, discDone: null, aiWait: null, aiRead: null, aiDone: null, ai: null, tag: null, dataOn: false, homeOn: null,
}));

/** Updates the site being read (no-op when there is none). */
export const patchSite = (p: Partial<Site>) => useWork.setState((w) => (w.site ? { site: { ...w.site, ...p } } : {}));

/** At the server's reading allowance (429): wait the time it gives (clamped 5–900 s), showing when it goes on. */
export async function limitWait(sec: number, mark: (until: number) => void): Promise<void> {
  const until = Date.now() + Math.max(5, Math.min(+sec || 60, 900)) * 1000;
  mark(until);
  await new Promise((k) => setTimeout(k, until - Date.now()));
  mark(0);
}
