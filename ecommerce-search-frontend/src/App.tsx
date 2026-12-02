import { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import { useLanguage } from './language';
import { cartApi } from './api';
import {
  guestCartCount,
  GUEST_CART_CHANGED_EVENT,
  SERVER_CART_CHANGED_EVENT,
} from './guestCart';
import HomePage from './pages/HomePage';
import LandingPage from './pages/LandingPage';
import ProductPage from './pages/ProductPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import OrdersPage from './pages/OrdersPage';
import AdminPage from './pages/AdminPage';

export default function App() {
  const { user, loading, logout } = useAuth();
  const { lang, toggleLang, t } = useLanguage();

  // عدّاد السلة في الهيدر — ظاهر للكل (ضيف أو مسجّل). للضيف بنعدّ من
  // localStorage، وللمسجّل من سلة السيرفر. بيتحدّث مع كل تغيير في السلة.
  const [cartCount, setCartCount] = useState(0);
  useEffect(() => {
    async function refresh() {
      if (user) {
        try {
          const c = await cartApi.get();
          setCartCount(c.items.reduce((s, it) => s + it.quantity, 0));
        } catch {
          setCartCount(0);
        }
      } else {
        setCartCount(guestCartCount());
      }
    }
    refresh();
    window.addEventListener(GUEST_CART_CHANGED_EVENT, refresh);
    window.addEventListener(SERVER_CART_CHANGED_EVENT, refresh);
    return () => {
      window.removeEventListener(GUEST_CART_CHANGED_EVENT, refresh);
      window.removeEventListener(SERVER_CART_CHANGED_EVENT, refresh);
    };
  }, [user]);

  return (
    <div>
      <header className="topbar">
        <Link to="/" className="logo">
          🛒 {t('app.name')}
        </Link>
        <nav className="nav">
          <Link to="/">{t('nav.home')}</Link>
          <Link to="/shop">{t('nav.shop')}</Link>
          <Link to="/cart" className="cart-link">
            {t('nav.cart')}
            {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
          </Link>
          {user && <Link to="/orders">{t('nav.orders')}</Link>}
          {user?.role === 'ADMIN' && <Link to="/admin">{t('nav.admin')}</Link>}
        </nav>
        <div className="user-area">
          {/* زر تبديل اللغة — بيقلب الواجهة كلها عربي/إنجليزي فورا */}
          <button className="btn btn-ghost" onClick={toggleLang}>
            {lang === 'ar' ? t('lang.switchToEnglish') : t('lang.switchToArabic')}
          </button>
          {loading ? null : user ? (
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
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<p>{t('app.notFound')}</p>} />
        </Routes>
      </main>

      <footer className="footer">{t('app.footer')}</footer>
    </div>
  );
}
