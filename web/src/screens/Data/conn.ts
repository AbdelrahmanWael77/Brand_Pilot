/* The Data screen's six source cards, ported from public/index.html 4845–4847 (SRCC, SRCI, CONN). */
import type { Kind } from '../../lib/dataParse.ts';

type L = (en: string, ar?: string) => string;
export type CardKey = 'ga4' | 'gsc' | 'facebook' | 'instagram' | 'leads' | 'linkedin';
export type Conn = { k: CardKey; n: string; sc: string[]; d: string };

export const SRCC: Record<CardKey, string> = { ga4: '#E37400', gsc: '#4285F4', facebook: '#1877F2', instagram: '#E1306C', leads: '#16A34A', linkedin: '#0A66C2' };
export const SRCI: Record<CardKey, string> = { ga4: 'analytics', gsc: 'search', facebook: 'user', instagram: 'eye', leads: 'inbox', linkedin: 'building' };

/** The dataset a card imports into: the three platform cards share c.data.meta. */
export const cardKind = (k: CardKey): Kind => (k === 'facebook' || k === 'instagram' || k === 'linkedin' ? 'meta' : k);

export const CONN = (L: L): Conn[] => [
  { k: 'ga4', n: 'Google Analytics 4', sc: ['https://www.googleapis.com/auth/analytics.readonly'], d: L('Visits, channels, landing pages, devices and key events (enquiries).', 'الزيارات والقنوات وصفحات الدخول والأجهزة والأحداث الرئيسية.') },
  { k: 'gsc', n: 'Google Search Console', sc: ['https://www.googleapis.com/auth/webmasters.readonly'], d: L('Queries, pages, clicks, impressions and average position.', 'العبارات والصفحات والنقرات والظهور ومتوسط المركز.') },
  { k: 'facebook', n: 'Facebook Pages', sc: ['pages_read_engagement', 'read_insights', 'instagram_basic', 'instagram_manage_insights'], d: L('Post-level reach, impressions, engagement and link clicks for the Facebook Pages you manage. Meta connects Facebook and Instagram together.', 'الوصول والظهور والتفاعل والنقرات على مستوى المنشور لصفحات فيسبوك التي تديرها. تربط Meta فيسبوك وإنستجرام معاً.') },
  { k: 'instagram', n: 'Instagram', sc: ['pages_read_engagement', 'read_insights', 'instagram_basic', 'instagram_manage_insights'], d: L('Post-level reach, engagement and views for the professional Instagram accounts linked to your Pages. Meta connects Facebook and Instagram together.', 'الوصول والتفاعل والمشاهدات على مستوى المنشور لحسابات إنستجرام المهنية المرتبطة بصفحاتك. تربط Meta فيسبوك وإنستجرام معاً.') },
  { k: 'leads', n: L('Leads / CRM export', 'تصدير العملاء / CRM'), sc: [], d: L('Date, source, campaign, segment and status of each lead — the link between marketing and sales.', 'تاريخ ومصدر وحملة وشريحة وحالة كل عميل — حلقة الوصل بين التسويق والمبيعات.') },
  { k: 'linkedin', n: 'LinkedIn Pages', sc: ['r_organization_social', 'rw_organization_admin'], d: L('Page post analytics. Requires LinkedIn Community Management API approval; use the social posts template with platform = linkedin meanwhile.', 'تحليلات منشورات الصفحة. تتطلب موافقة Community Management API؛ استخدم قالب المنشورات مع platform = linkedin مؤقتاً.') },
];
