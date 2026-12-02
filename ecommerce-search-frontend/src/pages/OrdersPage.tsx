// صفحة طلباتي — GET /orders
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ordersApi, toNumber, type Order } from '../api';
import { useAuth } from '../auth';
import { useLanguage } from '../language';
import { displayName } from '../productUtils';
import { RowsSkeleton } from '../components/Skeleton';

export default function OrdersPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const newOrderId = (location.state as { newOrderId?: string } | null)?.newOrderId;

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    ordersApi
      .list()
      .then(setOrders)
      .catch((e) => setError(e instanceof Error ? e.message : t('orders.loadError')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  if (!user) return null;
  if (loading) {
    return (
      <div>
        <h1>{t('orders.title')}</h1>
        <RowsSkeleton rows={3} />
      </div>
    );
  }

  return (
    <div>
      <h1>{t('orders.title')}</h1>
      {newOrderId && (
        <div className="success">{t('orders.created', { id: newOrderId })}</div>
      )}
      {error && <div className="error">{error}</div>}
      {orders.length === 0 && <p>{t('orders.empty')}</p>}

      {orders.map((o) => (
        <div key={o.id} className="card" style={{ marginBottom: 12 }}>
          <div className="row space-between">
            <strong>{t('orders.order')}{o.id.slice(0, 8)}</strong>
            <span className="badge">{t(`status.${o.status}`)}</span>
            <span className="price">${toNumber(o.total)}</span>
          </div>
          <p className="muted">
            {new Date(o.createdAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}
          </p>
          <p className="muted">
            {t('orders.paymentMethod')}:{' '}
            {o.paymentMethod ? t(`payment.${o.paymentMethod}`) : t('payment.COD')} —{' '}
            {t('orders.paymentStatus')}:{' '}
            {o.paymentStatus ? t(`paymentStatus.${o.paymentStatus}`) : '—'}
            {o.transactionId ? (
              <> — {t('orders.transactionId')}: {o.transactionId}</>
            ) : null}
          </p>
          <ul>
            {o.items.map((item) => (
              <li key={item.id}>
                <Link to={`/products/${item.productId}`}>
                  {item.product ? displayName(item.product, lang) : item.productId}
                </Link>{' '}
                × {item.quantity} — {t('orders.perUnit', { price: `$${toNumber(item.price)}` })}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
