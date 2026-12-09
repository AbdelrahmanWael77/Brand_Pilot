import { create } from 'zustand';
import * as ep from '../api/endpoints.ts';
import type { User } from '../api/endpoints.ts';
import { ApiError, setUnauthorizedHandler } from '../api/client.ts';
import { applyDocumentLang, loadPrefs, pick, savePrefs, type Lang, type Range } from '../i18n/lang.ts';
import { impSig } from '../lib/dataParse.ts';
import { applyDowngrade, companyBody, normalizeCompany, type Company } from './company.ts';
import { createSync, type SaveStatus } from './sync.ts';
import { createApprovalSync } from './approvals.ts';
import type { ApprovalEntry } from '../lib/knowledge.ts';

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
  /** Sign-out was asked for while an edit is still unsaved: the user chooses to sign out anyway or stay. */
  signOutBlocked: boolean;
  boot: Boot;
  /** Fact statuses recorded on the server, per company (memory only, never saved in the company). */
  facts: Record<string, ApprovalEntry>;
  /** The server runs in demo mode (demo-only controls are shown). */
  demo: boolean;
  /** A fingerprint of what the server holds for each company (the old SYNC.sent), for caches keyed by it. */
  saved: Record<string, string>;
  /** The chosen period ('28' by default), kept across reloads (the old S.ui.range). */
  range: Range;
  setRange(r: Range): void;
  /** The Guide panel is open (kept across reloads). */
  gdOpen: boolean;
  setGdOpen(v: boolean): void;
  /** Why start-up failed: the server could not be reached, or it answered with an error. */
  bootError: 'network' | 'other';
  bootstrap(): Promise<void>;
  signIn(user: User): Promise<void>;
  /** Saves first; with an unsaved edit left it stays signed in and sets signOutBlocked, unless force. */
  signOut(force?: boolean): Promise<void>;
  keepSignedIn(): void;
  /** The session is gone (a 401): show sign-in without any further request. */
  expireSession(): void;
  setActive(id: string): void;
  setLang(lang: Lang): void;
  newCompany(): Promise<void>;
  /** Creates a company on the server, lets init fill it, makes it active and saves it; its id, or null on failure. */
  addCompany(name: string, init?: (c: Company) => void): Promise<string | null>;
  /** quiet: the change only clears recorded decisions — saved without another approval round */
  updateCompany(id: string, recipe: (c: Company) => void, opts?: { quiet?: boolean }): void;
  clearNotice(): void;
  /** Read the server's fact statuses for a company and send pending decisions (also runs after each save). */
  syncApprovals(id: string): Promise<void>;
  /** Sends every unsaved edit now; true when the server holds everything (the old synced(), 3589). */
  saveNow(): Promise<boolean>;
};

const prefs = loadPrefs();

/* The old page's save-failure wording (syncFail in public/index.html). */
const SAVE_RETRY: [string, string] = ['Could not save to the server. Your latest changes are not saved yet — will retry.', 'تعذّر الحفظ على الخادم. آخر تغييراتك لم تُحفظ بعد — ستُعاد المحاولة.'];
const SAVE_TOO_LARGE: [string, string] = ['This company data is too large to save to the server (5 MB limit). Remove large media or imports.', 'بيانات هذه الشركة أكبر من أن تُحفظ على الخادم (الحد 5 ميغابايت). احذف وسائط أو استيرادات كبيرة.'];

export const useApp = create<AppState>()((set, get) => {
  const say = (t: [string, string]) => pick(get().lang, t[0], t[1]);
  /** Edits left unsent when the session expired, kept for the same user's next sign-in. */
  let carry: { userId: string; companies: Company[] } | null = null;
  const sync = createSync({
    putState: ep.putState,
    onStatus: (saveStatus) => {
      const n = get().notice;
      set({ saveStatus, ...(saveStatus === 'saved' && (n === say(SAVE_RETRY) || n === say(SAVE_TOO_LARGE)) ? { notice: null } : {}) });
    },
    onFail: (kind) => set({ notice: say(kind === 'too_large' ? SAVE_TOO_LARGE : SAVE_RETRY) }),
    onSaved: (id) => { void approvals(id); },
    onSent: (id, body) => set({ saved: { ...get().saved, [id]: impSig(body) } }),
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

  const approvals = createApprovalSync({
    listFacts: (id) => ep.listFacts(id),
    sendDecisions: (id, ds) => ep.sendDecisions(id, ds),
    getCompany: (id) => get().companies[id],
    clearDecs: (id, sent) => {
      if (!sent.length) return;
      get().updateCompany(id, (c) => c.findings.forEach((f) => { if (sent.some((x) => x.id === f.id && x.dec === f.dec)) delete f.dec; }), { quiet: true });
    },
    setEntry: (id, entry) => set({ facts: { ...get().facts, [id]: entry } }),
  });

  if (typeof document !== 'undefined') {
    const onHide = () => {
      if (document.visibilityState === 'hidden' && get().user) void sync.flush({ keepalive: true });
    };
    document.addEventListener('visibilitychange', onHide);
    /* Vite hot reload (development) replaces this module: drop the old copy's listener. */
    import.meta.hot?.dispose(() => document.removeEventListener('visibilitychange', onHide));
  }

  const remember = () => savePrefs({ lang: get().lang, active: get().active, range: get().range, gdOpen: get().gdOpen });
  const signedOut = { user: null, companies: {}, order: [], boot: 'signedOut' as const, signOutBlocked: false };

  return {
    user: null,
    companies: {},
    order: [],
    active: prefs.active,
    lang: prefs.lang,
    saved: {},
    range: prefs.range,
    gdOpen: prefs.gdOpen,
    saveStatus: 'idle',
    notice: null,
    signOutBlocked: false,
    boot: 'loading',
    bootError: 'network',
    facts: {},
    demo: false,

    async bootstrap() {
      set({ boot: 'loading' });
      try {
        const user = await ep.getMe();
        if (!user) return set(signedOut);
        const left = sync.takePending();
        const kept = carry && carry.userId === user.id ? carry.companies : left.length && get().user?.id === user.id ? left : [];
        carry = null;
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
          sync.markSent(row.id, ''); // as the old createCo: the server holds an empty company
          order.push(row.id);
        }
        const resend = kept.filter((c) => companies[c.id]);
        for (const c of resend) companies[c.id] = c;
        const saved = get().active;
        set({ user, companies, order, active: companies[saved] ? saved : order[0], boot: 'ready' });
        Promise.resolve().then(() => ep.getConfig()).then((r) => set({ demo: r?.demo === true }), () => set({ demo: false }));
        remember();
        if (fresh) sync.schedule(fresh);
        for (const c of resend) sync.schedule(c);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return set(signedOut);
        set({ boot: 'offline', bootError: e instanceof ApiError ? 'other' : 'network' });
      }
    },

    async signIn() {
      await get().bootstrap();
    },

    async signOut(force = false) {
      const saved = await sync.flush();
      if (!saved && !force) return set({ signOutBlocked: true });
      sync.takePending();
      carry = null;
      try {
        await ep.logout();
      } catch {
        /* the session ends on the server anyway when it expires */
      }
      set(signedOut);
    },

    expireSession() {
      const user = get().user;
      sync.stop();
      if (user) carry = { userId: user.id, companies: sync.takePending() };
      set(signedOut);
    },

    keepSignedIn() {
      set({ signOutBlocked: false });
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
      await get().addCompany(pick(get().lang, 'New company', 'شركة جديدة'));
    },

    async addCompany(name, init) {
      let row;
      try {
        row = await ep.createCompany(name);
      } catch {
        set({ notice: pick(get().lang, 'Could not create the company. Please try again.', 'تعذّر إنشاء الشركة. حاول مجدداً.') });
        return null;
      }
      const c = normalizeCompany({ name });
      c.id = row.id;
      init?.(c);
      sync.markSent(row.id, '');
      set({ companies: { ...get().companies, [row.id]: c }, order: [...get().order, row.id], active: row.id });
      remember();
      sync.schedule(c);
      return row.id;
    },

    updateCompany(id, recipe, opts) {
      const cur = get().companies[id];
      if (!cur) return;
      const copy = structuredClone(cur);
      recipe(copy);
      set({ companies: { ...get().companies, [id]: copy } });
      sync.schedule(copy, opts);
    },

    clearNotice() {
      set({ notice: null });
    },

    syncApprovals(id) {
      return approvals(id);
    },

    saveNow() {
      return sync.flush();
    },

    setRange(range) {
      set({ range });
      remember();
    },

    setGdOpen(gdOpen) {
      set({ gdOpen });
      remember();
    },
  };
});

/* Any 401 means the session is gone: show sign-in, with no reload and no further request. */
setUnauthorizedHandler(() => useApp.getState().expireSession());
