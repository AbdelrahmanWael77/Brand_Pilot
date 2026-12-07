/* Sign-in errors, copied from the old page (AUTH_ERR): [English, Arabic] per server error code. */
export const AUTH_ERR: Record<string, [string, string]> = {
  invalid_email: ['Enter a valid email address.', 'أدخل بريداً إلكترونياً صحيحاً.'],
  invalid_password: ['Password must be at least 8 characters.', 'يجب ألا تقل كلمة المرور عن 8 أحرف.'],
  too_many_attempts: ['Too many attempts. Try again in a few minutes.', 'محاولات كثيرة. حاول مجدداً بعد بضع دقائق.'],
  invalid_credentials: ['Wrong email or password.', 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'],
  email_taken: ['An account with this email already exists. Sign in instead.', 'يوجد حساب بهذا البريد بالفعل. سجّل الدخول.'],
  network: ['Cannot reach the server. Check that it is running and try again.', 'تعذّر الاتصال بالخادم. تأكد من تشغيله وحاول مجدداً.'],
  other: ['Something went wrong. Please try again.', 'حدث خطأ. حاول مجدداً.'],
};

/** The same checks the server makes (server/auth.js parseCredentials), so an obvious mistake needs no request. */
export function checkCredentials(email: string, password: string): 'invalid_email' | 'invalid_password' | null {
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'invalid_email';
  if (password.length < 8 || password.length > 200) return 'invalid_password';
  return null;
}
