// صفحة تسجيل الدخول — POST /auth/login
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { useLanguage } from '../language';

export default function LoginPage() {
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate('/'); // بعد الدخول بنرجع للرئيسية
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.loginError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1>{t('auth.loginTitle')}</h1>
      {error && <div className="error">{error}</div>}
      <form className="form card" onSubmit={onSubmit}>
        <label>
          {t('auth.email')}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          {t('auth.password')}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? t('auth.loggingIn') : t('auth.loginBtn')}
        </button>
      </form>
      <p className="muted">
        {t('auth.demo')}
        <br />
        {t('auth.demoAdmin')} admin@shop.local / Admin123!
        <br />
        {t('auth.demoCustomer')} customer@shop.local / Customer123!
      </p>
      <p>
        {t('auth.noAccount')} <Link to="/register">{t('auth.registerLink')}</Link>
      </p>
    </div>
  );
}
