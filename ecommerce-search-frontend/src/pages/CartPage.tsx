// صفحة السلة — كل حاجة هنا بتتكلم مع الـ API، مش state محلي بس:
// GET /cart للعرض، PATCH /cart/items/:id لتغيير الكمية،
// DELETE /cart/items/:id للحذف، POST /orders لإتمام الطلب.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { cartApi, ordersApi, toNumber, type CartResponse } from '../api';
import { useAuth } from '../auth';
import { useLanguage } from '../language';

export default function CartPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [cart, setCart] = useState<CartResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setCart(await cartApi.get());
    } catch (e) {
      setError(e instanceof Error ? e.message : t('cart.loadError'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function changeQty(productId: string, qty: number) {
    if (qty < 1) return;
    setBusy(true);
    try {
      await cartApi.update(productId, qty);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('cart.qtyError'));
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(productId: string) {
    setBusy(true);
    try {
      await cartApi.remove(productId);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('cart.removeError'));
    } finally {
      setBusy(false);
    }
  }

  // إتمام الطلب: POST /orders — السيرفر بيحوّل السلة لطلب في transaction
  // واحدة، وبيخصم المخزون، وبعدين بيفضّي السلة.
  async function checkout() {
    setBusy(true);
    setError('');
    try {
      const order = await ordersApi.create();
      navigate('/orders', { state: { newOrderId: order.id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('cart.checkoutError'));
    } finally {
      setBusy(false);
    }
  }

  if (!user) return null;
  if (loading) return <p>{t('common.loading')}</p>;

  const items = cart?.items ?? [];
  const total = toNumber(cart?.total);

  return (
    <div>
      <h1>{t('cart.title')}</h1>
      {error && <div className="error">{error}</div>}

      {items.length === 0 ? (
        <p>
          {t('cart.empty')} <Link to="/">{t('cart.goShopping')}</Link>
        </p>
      ) : (
        <>
          <table className="table">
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
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <Link to={`/products/${item.productId}`}>
                      {item.product.name}
                    </Link>
                  </td>
                  <td>${toNumber(item.product.price)}</td>
                  <td>
                    <button
                      className="qty-btn"
                      disabled={busy}
                      onClick={() => changeQty(item.productId, item.quantity - 1)}
                    >
                      −
                    </button>{' '}
                    {item.quantity}{' '}
                    <button
                      className="qty-btn"
                      disabled={busy}
                      onClick={() => changeQty(item.productId, item.quantity + 1)}
                    >
                      +
                    </button>
                  </td>
                  <td>
                    ${toNumber(item.product.price) * item.quantity}
                  </td>
                  <td>
                    <button
                      className="btn btn-danger"
                      disabled={busy}
                      onClick={() => removeItem(item.productId)}
                    >
                      {t('common.delete')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="row space-between" style={{ marginTop: 16 }}>
            <h2>{t('cart.total', { total })}</h2>
            <button
              className="btn btn-primary"
              onClick={checkout}
              disabled={busy}
            >
              {busy ? t('cart.checkingOut') : t('cart.checkout')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
