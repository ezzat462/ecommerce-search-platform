import { useEffect, useRef, useState } from 'react';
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
import ForgotPasswordPage from './pages/ForgotPasswordPage';

export default function App() {
  const { user, loading, logout } = useAuth();
  const { lang, toggleLang, t } = useLanguage();

  // عدّاد السلة في الهيدر — ظاهر للكل (ضيف أو مسجّل). للضيف بنعدّ من
  // localStorage، وللمسجّل من سلة السيرفر. بيتحدّث مع كل تغيير في السلة.
  const [cartCount, setCartCount] = useState(0);
  // حركة صغيرة على أيقونة السلة لما العدد يزيد (إضافة منتج).
  const [bump, setBump] = useState(false);
  const prevCount = useRef<number | null>(null);
  useEffect(() => {
    if (prevCount.current !== null && cartCount > prevCount.current) {
      setBump(true);
      const id = setTimeout(() => setBump(false), 700);
      prevCount.current = cartCount;
      return () => clearTimeout(id);
    }
    prevCount.current = cartCount;
  }, [cartCount]);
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
          {t('app.name')}
        </Link>
        <nav className="nav">
          <Link to="/">{t('nav.home')}</Link>
          <Link to="/shop">{t('nav.shop')}</Link>
          <Link
            to="/cart"
            className={`cart-link${bump ? ' bump' : ''}`}
            aria-label={`${t('nav.cart')} (${cartCount})`}
            title={t('nav.cart')}
          >
            <svg
              className="cart-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="9" cy="21" r="1.5" />
              <circle cx="19" cy="21" r="1.5" />
              <path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 2-1.5L22 7H6" />
            </svg>
            <span className="cart-label">{t('nav.cart')}</span>
            {cartCount > 0 && (
              <span className="cart-badge" key={cartCount}>
                {cartCount}
              </span>
            )}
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
                {t('nav.hello', { name: user.name || user.email })}{' '}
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
              <Link to="/register" className="btn btn-dark">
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
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route
            path="*"
            element={
              <div className="not-found">
                <h1>404</h1>
                <p>{t('app.notFound')}</p>
                <Link to="/" className="btn btn-primary">
                  {t('app.backHome')}
                </Link>
              </div>
            }
          />
        </Routes>
      </main>

      <footer className="footer">{t('app.footer')}</footer>
    </div>
  );
}
