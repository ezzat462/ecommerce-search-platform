import { Link, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import { useLanguage } from './language';
import HomePage from './pages/HomePage';
import LandingPage from './pages/LandingPage';
import ProductPage from './pages/ProductPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import CartPage from './pages/CartPage';
import OrdersPage from './pages/OrdersPage';
import AdminPage from './pages/AdminPage';

export default function App() {
  const { user, logout } = useAuth();
  const { lang, toggleLang, t } = useLanguage();

  return (
    <div>
      <header className="topbar">
        <Link to="/" className="logo">
          🛒 {t('app.name')}
        </Link>
        <nav className="nav">
          <Link to="/">{t('nav.home')}</Link>
          <Link to="/shop">{t('nav.shop')}</Link>
          {user && <Link to="/cart">{t('nav.cart')}</Link>}
          {user && <Link to="/orders">{t('nav.orders')}</Link>}
          {user?.role === 'ADMIN' && <Link to="/admin">{t('nav.admin')}</Link>}
        </nav>
        <div className="user-area">
          {/* زر تبديل اللغة — بيقلب الواجهة كلها عربي/إنجليزي فورا */}
          <button className="btn btn-ghost" onClick={toggleLang}>
            {lang === 'ar' ? t('lang.switchToEnglish') : t('lang.switchToArabic')}
          </button>
          {user ? (
            <>
              <span>
                {t('nav.hello', { name: user.name })}{' '}
                {user.role === 'ADMIN' ? t('nav.adminBadge') : ''}
              </span>
              <button className="btn btn-ghost" onClick={logout}>
                {t('nav.logout')}
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">
                {t('nav.login')}
              </Link>
              <Link to="/register" className="btn btn-primary">
                {t('nav.register')}
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="container">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/shop" element={<HomePage />} />
          <Route path="/products/:id" element={<ProductPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<p>{t('app.notFound')}</p>} />
        </Routes>
      </main>

      <footer className="footer">{t('app.footer')}</footer>
    </div>
  );
}
