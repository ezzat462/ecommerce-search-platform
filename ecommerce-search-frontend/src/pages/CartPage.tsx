// صفحة السلة — بتشتغل للمسجّل وللضيف:
// - المسجّل: GET /cart للعرض، PATCH /cart/items/:id لتغيير الكمية،
//   DELETE /cart/items/:id للحذف.
// - الضيف: السلة من localStorage (guestCart.ts) وبيانات المنتجات من
//   GET /products/:id — من غير ما يتسجّل. أول ما يسجّل دخول، السلة
//   بتتنقل لحسابه أوتوماتيك (auth.tsx).
// زرار "إتمام الشراء" بيودّي لصفحة /checkout — الطلب نفسه بيتعمل هناك.
// تغيير الكمية بيقفل الصف ده بس (spinner صغير)، مش زرار الطلب.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  cartApi,
  productsApi,
  toNumber,
  type Product,
} from '../api';
import { useAuth } from '../auth';
import { useLanguage } from '../language';
import {
  getGuestCart,
  removeGuestItem,
  updateGuestQty,
  SERVER_CART_CHANGED_EVENT,
} from '../guestCart';
import { displayName } from '../productUtils';
import { RowsSkeleton } from '../components/Skeleton';
import { StarIcon } from '../components/Stars';

interface CartRow {
  productId: string;
  quantity: number;
  product: Product;
}

export default function CartPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const navigate = useNavigate();
  const [rows, setRows] = useState<CartRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // منتجات مقترحة لما السلة تبقى فاضية — أعلى المنتجات تقييما.
  const [suggested, setSuggested] = useState<Product[]>([]);
  // الصف اللي بيتعدّل حاليا — أزراره بس اللي بتتقفل، مش الصفحة كلها.
  const [busyRow, setBusyRow] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError('');
    try {
      let newRows: CartRow[];
      if (user) {
        const cart = await cartApi.get();
        newRows = cart.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          product: item.product,
        }));
      } else {
        const guestItems = getGuestCart();
        const products = await Promise.all(
          guestItems.map((it) =>
            productsApi.getById(it.productId).catch(() => null),
          ),
        );
        newRows = guestItems
          .map((it, i) => ({
            productId: it.productId,
            quantity: it.quantity,
            product: products[i],
          }))
          .filter((r): r is CartRow => r.product !== null);
      }
      setRows(newRows);
      // السلة فاضية: نجيب منتجات مقترحة بدل الفراغ.
      if (newRows.length === 0) {
        try {
          const res = await productsApi.search({
            sort: 'rating',
            page: 1,
            limit: 4,
          });
          setSuggested(res.items);
        } catch {
          setSuggested([]);
        }
      } else {
        setSuggested([]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t('cart.loadError'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function changeQty(productId: string, qty: number) {
    if (qty < 1) return;
    setBusyRow(productId);
    try {
      if (user) {
        await cartApi.update(productId, qty);
        window.dispatchEvent(new Event(SERVER_CART_CHANGED_EVENT));
        await load();
      } else {
        updateGuestQty(productId, qty);
        setRows((prev) =>
          prev.map((r) => (r.productId === productId ? { ...r, quantity: qty } : r)),
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t('cart.qtyError'));
    } finally {
      setBusyRow(null);
    }
  }

  async function removeItem(productId: string) {
    setBusyRow(productId);
    try {
      if (user) {
        await cartApi.remove(productId);
        window.dispatchEvent(new Event(SERVER_CART_CHANGED_EVENT));
        await load();
      } else {
        removeGuestItem(productId);
        setRows((prev) => prev.filter((r) => r.productId !== productId));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t('cart.removeError'));
    } finally {
      setBusyRow(null);
    }
  }

  if (loading) {
    return (
      <div>
        <h1>{t('cart.title')}</h1>
        <RowsSkeleton rows={3} />
      </div>
    );
  }

  const subtotal = rows.reduce(
    (sum, r) => sum + toNumber(r.product.price) * r.quantity,
    0,
  );

  return (
    <div>
      <h1>{t('cart.title')}</h1>
      {error && <div className="error">{error}</div>}
      {!user && rows.length > 0 && (
        <p className="muted">{t('cart.guestNote')}</p>
      )}

      {rows.length === 0 ? (
        <>
          <div className="empty-state">
            <p>{t('cart.empty')}</p>
            <Link to="/shop" className="btn btn-primary">
              {t('cart.goShopping')}
            </Link>
          </div>
          {suggested.length > 0 && (
            <>
              <h2 className="suggested-title">{t('cart.suggested')}</h2>
              <div className="grid">
                {suggested.map((p) => (
                  <article key={p.id} className="card product-card">
                    {p.imageUrl && (
                      <Link
                        to={`/products/${p.id}`}
                        className="product-img-link"
                      >
                        <img src={p.imageUrl} alt={displayName(p, lang)} />
                      </Link>
                    )}
                    <h3>
                      <Link to={`/products/${p.id}`}>
                        {displayName(p, lang)}
                      </Link>
                    </h3>
                    <div className="row space-between">
                      <span className="price">${toNumber(p.price)}</span>
                      {p.reviewCount > 0 ? (
                        <span>
                          <StarIcon /> {p.rating} ({p.reviewCount})
                        </span>
                      ) : (
                        <span className="muted">{t('product.noReviews')}</span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <table className="table cart-table">
            <thead>
              <tr>
                <th>{t('cart.colProduct')}</th>
                <th>{t('cart.colPrice')}</th>
                <th>{t('cart.colQty')}</th>
                <th>{t('cart.colTotal')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.productId}>
                  <td>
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
                      </Link>
                    </span>
                  </td>
                  <td>${toNumber(row.product.price)}</td>
                  <td>
                    <button
                      className="qty-btn"
                      disabled={busyRow === row.productId}
                      onClick={() => changeQty(row.productId, row.quantity - 1)}
                    >
                      −
                    </button>{' '}
                    {busyRow === row.productId ? (
                      <span className="spinner" aria-label="loading" />
                    ) : (
                      row.quantity
                    )}{' '}
                    <button
                      className="qty-btn"
                      disabled={busyRow === row.productId}
                      onClick={() => changeQty(row.productId, row.quantity + 1)}
                    >
                      +
                    </button>
                  </td>
                  <td>
                    ${toNumber(row.product.price) * row.quantity}
                  </td>
                  <td>
                    <button
                      className="btn btn-danger"
                      disabled={busyRow === row.productId}
                      onClick={() => removeItem(row.productId)}
                    >
                      {t('common.delete')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* بطاقات السلة للموبايل — نفس الصفوف ونفس الأزرار، بس مكدّسة
              فوق بعض عشان زرار الحذف يبقى باين من غير تمرير بالعرض.
              بتظهر على الشاشات الصغيرة بس (CSS)، والجدول بيختفي. */}
          <div className="cart-cards">
            {rows.map((row) => (
              <article key={row.productId} className="card cart-card-item">
                <div className="cart-card-top">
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
                  <div className="cart-card-info">
                    <Link to={`/products/${row.productId}`}>
                      {displayName(row.product, lang)}
                    </Link>
                    <span className="muted">
                      ${toNumber(row.product.price)}
                    </span>
                  </div>
                </div>
                <div className="cart-card-bottom">
                  <span className="cart-card-qty">
                    <button
                      className="qty-btn"
                      disabled={busyRow === row.productId}
                      onClick={() => changeQty(row.productId, row.quantity - 1)}
                    >
                      −
                    </button>
                    {busyRow === row.productId ? (
                      <span className="spinner" aria-label="loading" />
                    ) : (
                      row.quantity
                    )}
                    <button
                      className="qty-btn"
                      disabled={busyRow === row.productId}
                      onClick={() => changeQty(row.productId, row.quantity + 1)}
                    >
                      +
                    </button>
                  </span>
                  <span>${toNumber(row.product.price) * row.quantity}</span>
                  <button
                    className="btn btn-danger"
                    disabled={busyRow === row.productId}
                    onClick={() => removeItem(row.productId)}
                  >
                    {t('common.delete')}
                  </button>
                </div>
              </article>
            ))}
          </div>

          <div className="summary card" style={{ marginTop: 16 }}>
            <div className="row space-between">
              <span>{t('cart.subtotal')}</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>
            <div className="row space-between">
              <span>{t('cart.shipping')}</span>
              <span>{t('cart.shippingFree')}</span>
            </div>
            <div className="row space-between">
              <span>{t('cart.tax')}</span>
              <span>$0.00</span>
            </div>
            <div className="row space-between">
              <h2 style={{ margin: 0 }}>{t('cart.total', { total: subtotal.toFixed(2) })}</h2>
              <button
                className="btn btn-primary"
                onClick={() => navigate('/checkout')}
              >
                {t('cart.proceedToCheckout')}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
