/* The "Connect…" explanation (A.connect, public/index.html 5262): what would be authorised and why it cannot be
   connected here. As in the old page, the Meta text is never reached (the cards pass facebook / instagram). */
import { useRef } from 'react';
import { useDialog } from '../../ui/useDialog.ts';
import { CONN, type CardKey } from './conn.ts';

type L = (en: string, ar?: string) => string;

export function ConnectInfo({ k, L, onClose }: { k: CardKey; L: L; onClose(): void }) {
  const box = useRef<HTMLDivElement>(null);
  useDialog(box, onClose);
  const x = CONN(L).find((y) => y.k === k)!;
  const kk: string = k;
  const note = k === 'ga4' || k === 'gsc'
    ? L('Google is not set up on this server yet: an administrator must create an OAuth client in Google Cloud and set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI and TOKEN_KEY on the server. Until then nothing can be connected. Use the file import — it feeds exactly the same analysis.', 'لم يُعَدّ Google على هذا الخادم بعد: يجب أن ينشئ المسؤول عميل OAuth في Google Cloud ويضبط GOOGLE_CLIENT_ID وGOOGLE_CLIENT_SECRET وGOOGLE_REDIRECT_URI وTOKEN_KEY على الخادم. حتى ذلك الحين لا يمكن الاتصال. استخدم استيراد الملفات — يغذي نفس التحليل تماماً.')
    : kk === 'meta'
      ? L('Meta is not set up on this server yet: an administrator must create a Meta app and set META_APP_ID, META_APP_SECRET, META_REDIRECT_URI and TOKEN_KEY on the server. Until then nothing can be connected. Use the file import — it feeds exactly the same analysis.', 'لم يُعَدّ Meta على هذا الخادم بعد: يجب أن ينشئ المسؤول تطبيق Meta ويضبط META_APP_ID وMETA_APP_SECRET وMETA_REDIRECT_URI وTOKEN_KEY على الخادم. حتى ذلك الحين لا يمكن الاتصال. استخدم استيراد الملفات — يغذي نفس التحليل تماماً.')
      : L('This connection is not built into BrandPilot yet, so it stays “Not connected”. Nothing has been connected and no data has been fetched. Use the file import — it feeds exactly the same analysis.', 'هذا الاتصال غير مبني في BrandPilot بعد، فيبقى «غير متصل». لم يتم أي اتصال ولم تُجلب أي بيانات. استخدم استيراد الملفات — يغذي نفس التحليل تماماً.');
  return (
    <div className="ov" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="cx-h" ref={box} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <h2 id="cx-h">{L('Connect', 'اتصال')} {x.n}</h2>
        <ol className="small stack" style={{ paddingInlineStart: 18, margin: '12px 0' }}>
          <li>
            <b>{L('What you would authorise (read-only)', 'ما الذي ستصرّح به (قراءة فقط)')}:</b><br />
            {x.sc.map((s) => <span key={s}><code dir="ltr">{s}</code><br /></span>)}
            {x.d}
          </li>
          <li>{L('You would be sent to the provider’s own consent screen; BrandPilot never sees your password.', 'ستُنقل إلى شاشة موافقة المزوّد نفسه؛ BrandPilot لا يرى كلمة المرور.')}</li>
          <li>{L('The provider returns a code that must be exchanged for a token by a server holding the app secret.', 'المزوّد يعيد رمزاً يجب أن يبدّله خادم يحتفظ بسر التطبيق.')}</li>
        </ol>
        <div className="note w">{note}</div>
        <div className="row" style={{ marginTop: 14 }}><button className="btn pri" onClick={onClose}>{L('Understood', 'مفهوم')}</button></div>
      </div>
    </div>
  );
}
