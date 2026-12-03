// صفحة تسجيل حساب جديد — POST /auth/register
// كلمة السر لازم 8 حروف على الأقل (ده شرط الـ API).
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { useLanguage } from '../language';

export default function RegisterPage() {
  const { register, user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // لو مسجّل دخول بالفعل منفتحش صفحة التسجيل تاني
  if (user) return <Navigate to={from ?? '/'} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register(name, email, password);
      navigate(from ?? '/');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.registerError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1>{t('auth.registerTitle')}</h1>
      {error && <div className="error">{error}</div>}
      <form className="form card" onSubmit={onSubmit}>
        <label>
          {t('auth.name')}
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>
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
          {t('auth.passwordHint')}
          <input
            type="password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? t('auth.registering') : t('auth.registerBtn')}
        </button>
      </form>
      <p>
        {t('auth.haveAccount')} <Link to="/login">{t('auth.loginLink')}</Link>
      </p>
    </div>
  );
}
