import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { readFileSync } from 'node:fs';
import { test, expect, vi, beforeEach } from 'vitest';
import { normalizeCompany, type Company } from '../../state/company.ts';

vi.mock('../../api/endpoints.ts', () => ({
  getMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), listCompanies: vi.fn(), createCompany: vi.fn(), getState: vi.fn(),
  putState: vi.fn(async () => ({ ok: true, updatedAt: 't' })), getConfig: vi.fn(async () => ({ demo: false })),
  listFacts: vi.fn(async () => ({ facts: [], tracked: false })), sendDecisions: vi.fn(async () => ({ results: [] })), demoExpire: vi.fn(),
  aiStatus: vi.fn(async () => ({ configured: false })), extractFacts: vi.fn(), suggestThemes: vi.fn(),
  metaInfo: vi.fn(async () => ({ configured: false, connected: false })), googleInfo: vi.fn(async () => ({ configured: false, connected: false })), canvaInfo: vi.fn(async () => ({ configured: false, connected: false })),
}));
const ep = await import('../../api/endpoints.ts');
const { useApp } = await import('../../state/store.ts');
const { useWork } = await import('../../state/work.ts');
const { useToasts } = await import('../../ui/toast.ts');
const { default: App } = await import('../../App.tsx');

const themes = (...t: string[]) => t.map((text, i) => ({ id: 't' + i, cat: 'themes', text, status: 'approved' }));
const post = (o: Record<string, unknown>) => ({ date: '2026-11-01', platform: 'facebook', reach: 10, engagements: 1, ...o });
function ready(c: Company, tag = true, extra = {}) {
  useApp.setState({ boot: 'ready', lang: 'en', user: { id: 'u1', email: 'a@b.co' }, companies: { [c.id]: c }, order: [c.id], active: c.id, notice: null, facts: {}, demo: false, ...extra });
  useWork.setState({ tag: tag ? { cid: c.id, f: null, p: '' } : null, ai: false });
}
const show = (path = '/integ') => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const co = () => useApp.getState().companies.c1;
const toasts = () => useToasts.getState().list.map((t) => t.text);
const initial = useApp.getState();
beforeEach(() => { useApp.setState(initial, true); useToasts.setState({ list: [] }); vi.clearAllMocks(); });

test('importing an untagged meta file opens Tag posts', async () => {
  ready(normalizeCompany({ id: 'c1', findings: themes('offer', 'tips') }), false);
  show();
  const fb = screen.getByRole('heading', { level: 2, name: 'Facebook Pages' }).closest('section') as HTMLElement;
  await userEvent.upload(within(fb).getByLabelText('Add a file'), new File([readFileSync('sample-data/native/facebook-native.csv', 'utf8')], 'fb.csv'));
  expect(await screen.findByRole('heading', { level: 1, name: 'Tag posts by theme' })).toBeInTheDocument();
  expect(screen.getByText('0 of 3 posts tagged')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Back to Data' }));
  expect(screen.getByRole('heading', { level: 1, name: 'Data' })).toBeInTheDocument();
});

test('confirming a suggestion marks it Confirmed and moves the progress bar', async () => {
  ready(normalizeCompany({ id: 'c1', findings: themes('offer', 'tips'), data: { meta: [post({ text: 'Big offer today' }), post({ date: '2026-10-01', text: 'nothing' })], ga4: [], gsc: [], leads: [] } }));
  show();
  expect(screen.getByText('0 of 2 posts tagged')).toBeInTheDocument();
  expect(screen.getByText('because the caption mentions “offer”')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  expect(co().data.meta[0]).toMatchObject({ theme: 'offer', theme_ok: 1, language: 'en' });
  expect(co().data.meta[0].theme_suggested).toBeUndefined();
  expect(screen.getByText('1 of 2 posts tagged')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('tab', { name: 'Tagged (1)' }));
  expect(screen.getByText('Confirmed')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(co().data.meta[0].theme).toBeUndefined();
});

test('Confirm the suggestions shown confirms only those rows, then the finish card shows', async () => {
  ready(normalizeCompany({ id: 'c1', findings: themes('offer', 'tips'), data: { meta: [post({ text: 'offer one' }), post({ text: 'two tips' }), post({ text: 'plain' })], ga4: [], gsc: [], leads: [] } }));
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Confirm the 2 suggestions shown' }));
  expect(toasts()).toContain('2 suggestions confirmed.');
  expect(co().data.meta.map((r) => r.theme)).toEqual(['offer', 'tips', undefined]);
  await userEvent.click(screen.getByRole('button', { name: 'Mark the 1 shown as “No theme”' }));
  expect(screen.getByRole('heading', { level: 2, name: 'All 3 posts are tagged' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Done — back to Data' }));
  expect(toasts()).toContain('All 3 posts are tagged and saved.');
  expect(useWork.getState().tag).toBeNull();
});

test('choosing a theme and a language in the row', async () => {
  ready(normalizeCompany({ id: 'c1', findings: themes('offer', 'tips'), data: { meta: [post({ text: 'hello' })], ga4: [], gsc: [], leads: [] } }));
  show();
  await userEvent.selectOptions(screen.getByLabelText('Theme'), 'tips');
  expect(co().data.meta[0]).toMatchObject({ theme: 'tips', theme_ok: 1 });
  await userEvent.click(screen.getByRole('tab', { name: 'Tagged (1)' }));
  await userEvent.selectOptions(screen.getByLabelText('Language'), 'ar');
  expect(co().data.meta[0].language).toBe('ar');
});

test('AI suggestions arrive in batches of 40 and are marked as AI', async () => {
  const meta = Array.from({ length: 45 }, (_, i) => post({ text: 'caption ' + i, post_id: 'p' + i }));
  ready(normalizeCompany({ id: 'c1', findings: themes('offer', 'tips'), data: { meta, ga4: [], gsc: [], leads: [] } }));
  useWork.setState({ ai: true });
  vi.mocked(ep.aiStatus).mockResolvedValue({ configured: true });
  vi.mocked(ep.suggestThemes).mockImplementation(async (_id, body) => ({ suggestions: body.posts.map((p) => ({ id: p.id, theme: Number(p.id) % 2 ? 'tips' : 'gone', why: 'w' + p.id, confidence: 'high' })) }));
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Ask the AI for suggestions' }));
  await waitFor(() => expect(ep.suggestThemes).toHaveBeenCalledTimes(2));
  expect(vi.mocked(ep.suggestThemes).mock.calls.map((c) => c[1].posts.length)).toEqual([40, 5]);
  expect(vi.mocked(ep.suggestThemes).mock.calls[1][1].posts[0]).toEqual({ id: '40', text: 'caption 40' });
  await waitFor(() => expect(toasts()[0]).toBe('The AI suggested a theme for 22 post(s) and found none for 23. Nothing is tagged until you confirm.'));
  expect(co().data.meta[1]).toMatchObject({ theme_suggested: 'tips', theme_src: 'ai', theme_conf: 'high', theme_ai: 1, theme_why: 'w1' });
  expect(co().data.meta[0].theme_ai).toBe(1);
  expect(screen.getAllByText('AI suggestion · high confidence').length).toBeGreaterThan(0);
});

test('fewer than 2 themes shows the warning with a link to Company info', async () => {
  ready(normalizeCompany({ id: 'c1', data: { meta: [post({ text: 'x' })], ga4: [], gsc: [], leads: [] } }));
  show();
  expect(screen.getByText(/You have no approved content themes yet/)).toBeInTheDocument();
  expect(screen.getByText('Suggestions here come from keyword rules. No AI model is connected on this server.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Add content themes' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Company info' })).toBeInTheDocument();
});

test('the post reader opens, and closing returns focus', async () => {
  const long = 'Read this #Offer now. '.repeat(10);
  ready(normalizeCompany({ id: 'c1', findings: themes('offer', 'tips'), data: { meta: [post({ text: long })], ga4: [], gsc: [], leads: [] } }));
  show();
  const open = screen.getByRole('button', { name: /Read this #Offer now.*Read all/ });
  await userEvent.click(open);
  const d = screen.getByRole('dialog');
  expect(within(d).getByRole('heading', { name: 'Post' })).toBeInTheDocument();
  expect(d.querySelectorAll('.htag')).toHaveLength(10);
  expect(within(d).getByRole('button', { name: 'Close' })).toHaveFocus();
  await userEvent.click(within(d).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(open).toHaveFocus();
});

test('platform tabs show when posts come from more than one platform', async () => {
  ready(normalizeCompany({ id: 'c1', findings: themes('offer', 'tips'), data: { meta: [post({ text: 'a' }), post({ platform: 'instagram', text: 'b' })], ga4: [], gsc: [], leads: [] } }));
  show();
  await userEvent.click(screen.getByRole('tab', { name: 'Instagram (1)' }));
  expect(screen.getByText('0 of 1 posts tagged')).toBeInTheDocument();
  expect(useWork.getState().tag).toMatchObject({ p: 'instagram' });
});

test('Arabic labels', () => {
  ready(normalizeCompany({ id: 'c1', findings: themes('offer', 'tips'), data: { meta: [post({ text: 'عرض offer' })], ga4: [], gsc: [], leads: [] } }), true, { lang: 'ar' });
  show();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('وسم المنشورات بالموضوع');
  expect(screen.getByRole('button', { name: 'العودة إلى البيانات' })).toBeInTheDocument();
  expect(screen.getByText('لأن النص يذكر «offer»')).toBeInTheDocument();
});

test('review fix: AI answers land on the posts that were sent, even when posts are removed meanwhile', async () => {
  const meta = [post({ text: 'first', post_id: 'a' }), post({ text: 'second', post_id: 'b' }), post({ text: 'third', post_id: 'c' })];
  ready(normalizeCompany({ id: 'c1', findings: themes('offer', 'tips'), data: { meta, ga4: [], gsc: [], leads: [] } }));
  useWork.setState({ ai: true });
  vi.mocked(ep.aiStatus).mockResolvedValue({ configured: true });
  vi.mocked(ep.suggestThemes).mockImplementation(async (_id, body) => {
    /* a Meta sync replaces the first post while the AI is asked */
    useApp.getState().updateCompany('c1', (c) => { c.data.meta.splice(0, 1); });
    return { suggestions: body.posts.map((p) => ({ id: p.id, theme: p.text === 'third' ? 'tips' : 'offer', why: 'w-' + p.text })) };
  });
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Ask the AI for suggestions' }));
  await waitFor(() => expect(toasts()[0]).toMatch(/^The AI suggested a theme for 2 post\(s\)/));
  const by = Object.fromEntries(co().data.meta.map((r) => [r.text, r]));
  expect(by.second).toMatchObject({ theme_suggested: 'offer', theme_why: 'w-second' });
  expect(by.third).toMatchObject({ theme_suggested: 'tips', theme_why: 'w-third' });
});
