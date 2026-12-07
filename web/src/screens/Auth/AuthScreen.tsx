import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../../api/client.ts';
import { login, register } from '../../api/endpoints.ts';
import { useApp } from '../../state/store.ts';
import { Icon } from '../../ui/Icon.tsx';
import { AUTH_ERR, checkCredentials } from './authErrors.ts';

/** Sign in / create an account. Markup, classes and wording are the old page's (authRender in public/index.html). */
export function AuthScreen({ mode }: { mode: 'login' | 'register' }) {
  const lang = useApp((s) => s.lang);
  const setLang = useApp((s) => s.setLang);
  const signIn = useApp((s) => s.signIn);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);
  const ar = lang === 'ar';
  const T = (en: string, a: string) => (ar ? a : en);
  const reg = mode === 'register';
  const e = err ? AUTH_ERR[err] || AUTH_ERR.other : null;

  const fail = (code: string) => {
    setErr(code);
    (code === 'invalid_email' || code === 'email_taken' ? emailRef : passRef).current?.focus();
  };

  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    const email = (emailRef.current?.value || '').trim();
    const password = passRef.current?.value || '';
    const bad = checkCredentials(email.toLowerCase(), password);
    if (bad) return fail(bad);
    setErr('');
    setBusy(true);
    try {
      const user = await (reg ? register : login)(email, password);
      await signIn(user);
    } catch (x) {
      fail(x instanceof ApiError ? x.code || 'other' : 'network');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <section className="auth-cover">
        <div className="logo"><i><Icon name="logo" size={21} /></i>BrandPilot</div>
        <div>
          {ar ? <h1>قرارات تسويقية <em>تستطيع إثباتها</em>.</h1> : <h1>Marketing decisions you can <em>prove</em>.</h1>}
          <p>{T('BrandPilot reads your sources and data, keeps the evidence for every statement, and builds the audit, advice and bilingual campaigns only from what you approve.', 'يقرأ BrandPilot مصادرك وبياناتك، ويحتفظ بالدليل لكل عبارة، ويبني التدقيق والنصائح والحملات ثنائية اللغة مما تعتمده أنت فقط.')}</p>
          <ol>
            <li>{T('Add your website, documents and performance exports', 'أضف موقعك ومستنداتك وتصديرات الأداء')}</li>
            <li>{T('Approve the facts — each keeps its evidence', 'اعتمد الحقائق — كلٌّ يحتفظ بدليله')}</li>
            <li>{T('Read the audit and ask the Marketing Director', 'اقرأ التدقيق واسأل مدير التسويق')}</li>
            <li>{T('Create English and Arabic campaigns from what is approved', 'أنشئ حملات بالإنجليزية والعربية مما اعتُمد')}</li>
          </ol>
        </div>
        <small>English · العربية</small>
      </section>
      <div className="auth-form">
        <form className="card stack" noValidate onSubmit={submit}>
          <div className="row">
            <span className="eyebrow"><i></i>{reg ? T('New account', 'حساب جديد') : T('Welcome back', 'مرحباً بعودتك')}</span>
            <span className="sp"></span>
            <button type="button" className="btn sm" aria-label={T('Switch to Arabic', 'التبديل إلى الإنجليزية')} onClick={() => setLang(ar ? 'en' : 'ar')}>
              <Icon name="lang" size={15} />{ar ? 'English' : 'العربية'}
            </button>
          </div>
          <div>
            <h2>{reg ? T('Create your account', 'أنشئ حسابك') : T('Sign in', 'تسجيل الدخول')}</h2>
            <p className="muted">{reg ? T('Your companies and their data are private to your account.', 'شركاتك وبياناتها خاصة بحسابك.') : T('Sign in to open your companies.', 'سجّل الدخول لفتح شركاتك.')}</p>
          </div>
          {e && (
            <div className="err" role="alert">
              {T(e[0], e[1])}
            </div>
          )}
          <label className="f">
            {T('Email', 'البريد الإلكتروني')}
            <input ref={emailRef} type="email" name="email" dir="ltr" autoComplete="email" required autoFocus />
          </label>
          <label className="f">
            {T('Password', 'كلمة المرور')}
            <input ref={passRef} type="password" name="password" dir="ltr" autoComplete={reg ? 'new-password' : 'current-password'} required minLength={8} />
          </label>
          {reg && <p className="muted">{T('At least 8 characters.', '8 أحرف على الأقل.')}</p>}
          <button className="btn pri" disabled={busy}>
            {busy ? T('Please wait…', 'يرجى الانتظار…') : reg ? T('Create account', 'إنشاء الحساب') : T('Sign in', 'تسجيل الدخول')}
          </button>
          <p className="small ctr">
            {reg ? T('Already have an account?', 'لديك حساب بالفعل؟') : T('New to BrandPilot?', 'جديد على BrandPilot؟')}{' '}
            <Link className="lnk" to={reg ? '/login' : '/register'} onClick={() => setErr('')}>
              {reg ? T('Sign in', 'سجّل الدخول') : T('Create an account', 'أنشئ حساباً')}
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}
