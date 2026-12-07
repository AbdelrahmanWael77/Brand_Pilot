import { create } from 'zustand';
import * as ep from '../api/endpoints.ts';
import type { User } from '../api/endpoints.ts';
import { ApiError, setUnauthorizedHandler } from '../api/client.ts';
import { applyDocumentLang, loadPrefs, pick, savePrefs, type Lang } from '../i18n/lang.ts';
import { applyDowngrade, companyBody, normalizeCompany, type Company } from './company.ts';
import { createSync, type SaveStatus } from './sync.ts';

export type Boot = 'loading' | 'signedOut' | 'ready' | 'offline';

export type AppState = {
  user: User | null;
  companies: Record<string, Company>;
  /** Company ids in the order the server lists them (the switcher's order). */
  order: string[];
  active: string;
  lang: Lang;
  saveStatus: SaveStatus;
  /** A one-off message for the user (e.g. findings returned to review); null when there is none. */
  notice: string | null;
  boot: Boot;
  bootstrap(): Promise<void>;
  signIn(user: User): Promise<void>;
  signOut(): Promise<void>;
  /** The session is gone (a 401): show sign-in without any further request. */
  expireSession(): void;
  setActive(id: string): void;
  setLang(lang: Lang): void;
  newCompany(): Promise<void>;
  updateCompany(id: string, recipe: (c: Company) => void): void;
  clearNotice(): void;
};

const prefs = loadPrefs();

export const useApp = create<AppState>()((set, get) => {
  const sync = createSync({
    putState: ep.putState,
    onStatus: (saveStatus) => set({ saveStatus }),
    onDowngrade: (id, ids) => {
      const c = get().companies[id];
      if (!c) return;
      const copy = structuredClone(c);
      const n = applyDowngrade(copy, ids);
      if (!n) return;
      const L = (en: string, ar: string) => pick(get().lang, en, ar);
      set({
        companies: { ...get().companies, [id]: copy },
        notice: L(
          `${n} finding(s) have no source evidence and were returned to review. Add the fact yourself instead, so it is labeled as entered manually.`,
          `${n} نتيجة بلا دليل من المصادر أُعيدت إلى المراجعة. أضف الحقيقة بنفسك لتُعلَّم كمدخلة يدوياً.`,
        ),
      });
      sync.schedule(copy);
    },
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && get().user) void sync.flush({ keepalive: true });
    });
  }

  const remember = () => savePrefs({ lang: get().lang, active: get().active });
  const signedOut = { user: null, companies: {}, order: [], boot: 'signedOut' as const };

  return {
    user: null,
    companies: {},
    order: [],
    active: prefs.active,
    lang: prefs.lang,
    saveStatus: 'idle',
    notice: null,
    boot: 'loading',

    async bootstrap() {
      set({ boot: 'loading' });
      try {
        const user = await ep.getMe();
        if (!user) return set(signedOut);
        const list = await ep.listCompanies();
        const companies: Record<string, Company> = {};
        const order: string[] = [];
        for (const row of list) {
          const st = await ep.getState(row.id);
          const c = normalizeCompany(st || { name: row.name });
          c.id = row.id;
          companies[row.id] = c;
          order.push(row.id);
          sync.markSent(row.id, st ? companyBody(c) : '');
        }
        let fresh: Company | null = null;
        if (!order.length) {
          const name = pick(get().lang, 'My company', 'شركتي');
          const row = await ep.createCompany(name);
          fresh = normalizeCompany({ name });
          fresh.id = row.id;
          companies[row.id] = fresh;
          order.push(row.id);
        }
        const saved = get().active;
        set({ user, companies, order, active: companies[saved] ? saved : order[0], boot: 'ready' });
        remember();
        if (fresh) sync.schedule(fresh);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return set(signedOut);
        set({ boot: 'offline' });
      }
    },

    async signIn() {
      await get().bootstrap();
    },

    async signOut() {
      await sync.flush();
      try {
        await ep.logout();
      } catch {
        /* the session ends on the server anyway when it expires */
      }
      set(signedOut);
    },

    expireSession() {
      set(signedOut);
    },

    setActive(id) {
      if (!get().companies[id]) return;
      set({ active: id });
      remember();
    },

    setLang(lang) {
      set({ lang });
      applyDocumentLang(lang);
      remember();
    },

    async newCompany() {
      const name = pick(get().lang, 'New company', 'شركة جديدة');
      const row = await ep.createCompany(name);
      const c = normalizeCompany({ name });
      c.id = row.id;
      set({ companies: { ...get().companies, [row.id]: c }, order: [...get().order, row.id], active: row.id });
      remember();
      sync.schedule(c);
    },

    updateCompany(id, recipe) {
      const cur = get().companies[id];
      if (!cur) return;
      const copy = structuredClone(cur);
      recipe(copy);
      set({ companies: { ...get().companies, [id]: copy } });
      sync.schedule(copy);
    },

    clearNotice() {
      set({ notice: null });
    },
  };
});

/* Any 401 means the session is gone: show sign-in, with no reload and no further request. */
setUnauthorizedHandler(() => useApp.getState().expireSession());
