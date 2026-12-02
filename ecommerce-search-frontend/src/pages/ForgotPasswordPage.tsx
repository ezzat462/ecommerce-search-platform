// صفحة "نسيت كلمة السر". السيرفر لسه معندوش إرسال إيميل، فالصفحة
// بتوضّح ده بصراحة بدل ما تقول إن رابط اتبعت.
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../language';

export default function ForgotPasswordPage() {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setDone(true);
  }

  return (
    <div>
      <h1>{t('auth.forgotTitle')}</h1>
      {done ? (
        <div className="card">
          <p>{t('auth.forgotSent')}</p>
        </div>
      ) : (
        <form className="form card" onSubmit={onSubmit}>
          <p className="muted">{t('auth.forgotDesc')}</p>
          <label>
            {t('auth.email')}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <button className="btn btn-primary" type="submit">
            {t('auth.forgotSend')}
          </button>
        </form>
      )}
      <p className="auth-links">
        <Link to="/login">{t('auth.backToLogin')}</Link>
      </p>
    </div>
  );
}
