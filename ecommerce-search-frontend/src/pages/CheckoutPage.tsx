// صفحة إتمام الشراء — الدفع التجريبي (TEST MODE) + الدفع عند الاستلام.
// مفيش بوابة دفع حقيقية هنا: البطاقة التجريبية 4242... بتتحاكي بس
// (السيرفر بيرجّع رقم عملية وهمي)، ومفيش أي فلوس حقيقية بتتخصم،
// ورقم البطاقة الكامل مش بيتبعت ولا بيتخزّن أبدا — آخر 4 أرقام بس.
// لازم تسجيل دخول عشان الطلب يتسجّل باسم حساب (الضيف سلتة محفوظة
// وبتتنقل لحسابه أول ما يسجّل دخول).
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  cartApi,
  ordersApi,
  productsApi,
  toNumber,
  type Product,
} from '../api';
import { useAuth } from '../auth';
import { useLanguage } from '../language';
import { getGuestCart, SERVER_CART_CHANGED_EVENT } from '../guestCart';
import { displayName } from '../productUtils';
import { RowsSkeleton } from '../components/Skeleton';

interface CheckoutRow {
  productId: string;
  quantity: number;
  product: Product;
}

type PaymentMethod = 'MOCK_CARD' | 'COD';

export default function CheckoutPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const navigate = useNavigate();

  const [rows, setRows] = useState<CheckoutRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('MOCK_CARD');
  // البطاقة التجريبية — معبّاة جاهزة، ومش حقيقية.
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [expiry, setExpiry] = useState('12/28');
  const [cvc, setCvc] = useState('123');
  const [cardName, setCardName] = useState('Demo Customer');
  const [processing, setProcessing] = useState(false);
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (user) {
          const cart = await cartApi.get();
          setRows(
            cart.items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              product: item.product,
            })),
          );
        } else {
          // الضيف: بنعرض ملخص سلته بس — الطلب نفسه محتاج تسجيل دخول.
          const guestItems = getGuestCart();
          const products = await Promise.all(
            guestItems.map((it) =>
              productsApi.getById(it.productId).catch(() => null),
            ),
          );
          setRows(
            guestItems
              .map((it, i) => ({
                productId: it.productId,
                quantity: it.quantity,
                product: products[i],
              }))
              .filter((r): r is CheckoutRow => r.product !== null),
          );
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : t('cart.loadError'));
      } finally {
        setLoading(false);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const subtotal = rows.reduce(
    (sum, r) => sum + toNumber(r.product.price) * r.quantity,
    0,
  );

  async function placeOrder(e: FormEvent) {
    e.preventDefault();
    if (!user || processing) return;
    setError('');

    if (!address.trim() || !city.trim()) {
      setError(t('checkout.addressRequired'));
      return;
    }
    if (phone.replace(/\D/g, '').length < 8) {
      setError(t('checkout.phoneInvalid'));
      return;
    }
    const shipping = {
      shippingAddress: address.trim(),
      shippingCity: city.trim(),
      shippingPhone: phone.trim(),
    };

    if (method === 'MOCK_CARD') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length !== 16) {
        setError(t('checkout.invalidCard'));
        return;
      }
      // محاكاة معالجة الدفع — 1.5 ثانية مع spinner، وبعدين إنشاء الطلب.
      setProcessing(true);
      try {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        const order = await ordersApi.create({
          paymentMethod: 'MOCK_CARD',
          cardLast4: digits.slice(-4),
          ...shipping,
        });
        window.dispatchEvent(new Event(SERVER_CART_CHANGED_EVENT));
        navigate('/orders', { state: { newOrderId: order.id } });
      } catch (err) {
        setError(err instanceof Error ? err.message : t('checkout.orderError'));
      } finally {
        setProcessing(false);
      }
    } else {
      setProcessing(true);
      try {
        const order = await ordersApi.create({ paymentMethod: 'COD', ...shipping });
        window.dispatchEvent(new Event(SERVER_CART_CHANGED_EVENT));
        navigate('/orders', { state: { newOrderId: order.id } });
      } catch (err) {
        setError(err instanceof Error ? err.message : t('checkout.orderError'));
      } finally {
        setProcessing(false);
      }
    }
  }

  if (loading) {
    return (
      <div>
        <h1>{t('checkout.title')}</h1>
        <RowsSkeleton rows={3} />
      </div>
    );
  }

  return (
    <div>
      <h1>{t('checkout.title')}</h1>

      {/* شارة الوضع التجريبي — ظاهرة طول الوقت في صفحة الدفع */}
      <div className="test-mode-banner">
        <strong>{t('checkout.testMode')}</strong>
        <span>{t('checkout.testModeDesc')}</span>
      </div>

      {error && <div className="error">{error}</div>}

      {rows.length === 0 ? (
        <div className="empty-state">
          <p>{t('checkout.empty')}</p>
          <Link to="/shop" className="btn btn-primary">
            {t('cart.goShopping')}
          </Link>
        </div>
      ) : (
        <form onSubmit={placeOrder}>
          <h2>{t('checkout.summary')}</h2>
          <div className="card" style={{ marginBottom: 16 }}>
            {rows.map((row) => (
              <div key={row.productId} className="row space-between" style={{ marginBottom: 8 }}>
                <span className="cart-item">
                  {row.product.imageUrl && (
                    <Link
                      to={`/products/${row.productId}`}
                      className="product-img-link"
                    >
                      <img
                        className="cart-thumb"
                        src={row.product.imageUrl}
                        alt={displayName(row.product, lang)}
                      />
                    </Link>
                  )}
                  <Link to={`/products/${row.productId}`}>
                    {displayName(row.product, lang)}
                  </Link>{' '}
                  × {row.quantity}
                </span>
                <span>${(toNumber(row.product.price) * row.quantity).toFixed(2)}</span>
              </div>
            ))}
            <div className="row space-between">
              <span>{t('cart.shipping')}</span>
              <span>{t('cart.shippingFree')}</span>
            </div>
            <div className="row space-between">
              <span>{t('cart.tax')}</span>
              <span>$0.00</span>
            </div>
            <div className="row space-between">
              <strong>{t('cart.total', { total: subtotal.toFixed(2) })}</strong>
            </div>
          </div>

          <h2>{t('checkout.shipping')}</h2>
          <div className="card form" style={{ marginBottom: 16, maxWidth: 'none' }}>
            <label>
              {t('checkout.address')}
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t('checkout.addressPh')}
                autoComplete="street-address"
                required
              />
            </label>
            <div className="row">
              <label className="field grow">
                {t('checkout.city')}
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  autoComplete="address-level2"
                  required
                />
              </label>
              <label className="field grow">
                {t('checkout.phone')}
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  type="tel"
                  inputMode="tel"
                  placeholder="01x xxxx xxxx"
                  autoComplete="tel"
                  required
                />
              </label>
            </div>
          </div>

          <h2>{t('checkout.method')}</h2>
          <div className="card" style={{ marginBottom: 16 }}>
            <label className="payment-option">
              <input
                type="radio"
                name="paymentMethod"
                checked={method === 'MOCK_CARD'}
                onChange={() => setMethod('MOCK_CARD')}
              />
              <span>
                <strong>{t('checkout.mockCard')}</strong>
                <br />
                <span className="muted">{t('checkout.mockCardDesc')}</span>
              </span>
            </label>
            <label className="payment-option">
              <input
                type="radio"
                name="paymentMethod"
                checked={method === 'COD'}
                onChange={() => setMethod('COD')}
              />
              <span>
                <strong>{t('checkout.cod')}</strong>
                <br />
                <span className="muted">{t('checkout.codDesc')}</span>
              </span>
            </label>

            {method === 'MOCK_CARD' && (
              <div className="form" style={{ marginTop: 12 }}>
                <label>
                  {t('checkout.cardNumber')}
                  <input
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    inputMode="numeric"
                    autoComplete="cc-number"
                    required
                  />
                </label>
                <div className="row">
                  <label className="field grow">
                    {t('checkout.expiry')}
                    <input
                      value={expiry}
                      onChange={(e) => setExpiry(e.target.value)}
                      placeholder="MM/YY"
                      autoComplete="cc-exp"
                      required
                    />
                  </label>
                  <label className="field grow">
                    {t('checkout.cvc')}
                    <input
                      value={cvc}
                      onChange={(e) => setCvc(e.target.value)}
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      required
                    />
                  </label>
                </div>
                <label>
                  {t('checkout.cardName')}
                  <input
                    value={cardName}
                    onChange={(e) => setCardName(e.target.value)}
                    autoComplete="cc-name"
                    required
                  />
                </label>
              </div>
            )}
          </div>

          {!user ? (
            <div className="guest-auth">
              <div className="error">{t('checkout.loginRequired')}</div>
              <div className="guest-auth-actions">
                <Link to="/login" state={{ from: '/checkout' }} className="btn btn-primary">
                  {t('checkout.loginBtn')}
                </Link>
                <Link to="/register" state={{ from: '/checkout' }} className="btn btn-dark">
                  {t('checkout.registerBtn')}
                </Link>
              </div>
            </div>
          ) : (
            <button
              className="btn btn-primary"
              type="submit"
              disabled={processing}
            >
              {processing
                ? t('checkout.processing')
                : method === 'MOCK_CARD'
                  ? t('checkout.payNow', { total: `$${subtotal.toFixed(2)}` })
                  : t('checkout.placeCodOrder')}
            </button>
          )}
        </form>
      )}
    </div>
  );
}
