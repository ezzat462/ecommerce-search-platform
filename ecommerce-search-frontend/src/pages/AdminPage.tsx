// لوحة الأدمن — POST /products لإضافة منتج + حذف منتج
// الصفحة دي للأدمن بس: لو المستخدم مش أدمن بنعرض رسالة.
import { useEffect, useState, type FormEvent } from 'react';
import {
  ordersApi,
  productsApi,
  toNumber,
  type Category,
  type Order,
  type Product,
} from '../api';
import { useAuth } from '../auth';
import { useLanguage } from '../language';
import { displayName } from '../productUtils';

export default function AdminPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  async function loadProducts() {
    const res = await productsApi.list(1, 20);
    setProducts(res.items);
  }

  // كل طلبات العملاء — من GET /orders/admin/all (أدمن بس)
  async function loadOrders() {
    const res = await ordersApi.listAll();
    setOrders(res);
  }

  // قبول الطلب (PAID) أو رفضه (CANCELLED) — وبعدها نحدّث القائمة
  async function changeOrderStatus(orderId: string, status: 'PAID' | 'CANCELLED') {
    setError('');
    try {
      await ordersApi.updateStatus(orderId, status);
      setMsg(status === 'PAID' ? t('admin.accepted') : t('admin.rejected'));
      await loadOrders();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('admin.statusError'));
    }
  }

  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    productsApi.categories().then((c) => {
      setCategories(c);
      if (c.length > 0) setCategoryId(c[0].id);
    });
    loadProducts().catch(() => {});
    loadOrders().catch(() => {});
  }, [user]);

  if (!user) return <p>{t('admin.loginFirst')}</p>;
  if (user.role !== 'ADMIN') {
    return <p>{t('admin.only')}</p>;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMsg('');
    setBusy(true);
    try {
      await productsApi.create({
        name,
        description,
        price: Number(price),
        stock: Number(stock),
        categoryId,
        imageUrl: imageUrl || undefined,
      });
      setMsg(t('admin.added'));
      setName('');
      setDescription('');
      setPrice('');
      setStock('');
      setImageUrl('');
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('admin.addError'));
    } finally {
      setBusy(false);
    }
  }

  async function removeProduct(id: string) {
    if (!confirm(t('admin.deleteConfirm'))) return;
    try {
      await productsApi.remove(id);
      await loadProducts();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('admin.deleteError'));
    }
  }

  return (
    <div>
      <h1>{t('admin.title')}</h1>
      {error && <div className="error">{error}</div>}
      {msg && <div className="success">{msg}</div>}

      <h2>{t('admin.addProduct')}</h2>
      <form className="form card" onSubmit={onSubmit}>
        <label>
          {t('admin.name')}
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label>
          {t('admin.description')}
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            required
          />
        </label>
        <label>
          {t('admin.price')}
          <input
            type="number"
            min={0}
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
        </label>
        <label>
          {t('admin.stock')}
          <input
            type="number"
            min={0}
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            required
          />
        </label>
        <label>
          {t('admin.category')}
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('admin.imageUrl')}
          <input
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://..."
          />
        </label>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? t('admin.saving') : t('admin.addBtn')}
        </button>
      </form>

      <h2>{t('admin.latest')}</h2>
      {products.map((p) => (
        <div key={p.id} className="card row space-between" style={{ marginBottom: 8 }}>
          <span>
            {displayName(p, lang)} — ${toNumber(p.price)} ({t('admin.stockLabel', { stock: p.stock })})
          </span>
          <button className="btn btn-danger" onClick={() => removeProduct(p.id)}>
            {t('common.delete')}
          </button>
        </div>
      ))}

      <h2>{t('admin.ordersTitle')}</h2>
      {orders.length === 0 && <p>{t('admin.noOrders')}</p>}
      {orders.map((o) => (
        <div key={o.id} className="card" style={{ marginBottom: 12 }}>
          <div className="row space-between">
            <strong>{t('orders.order')}{o.id.slice(0, 8)}</strong>
            <span className="badge">{t(`status.${o.status}`)}</span>
            <span className="price">${toNumber(o.total)}</span>
          </div>
          <p className="muted">
            {o.user ? `${o.user.name} (${o.user.email})` : t('admin.customerFallback')} —{' '}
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
                {item.product ? displayName(item.product, lang) : item.productId} × {item.quantity} —{' '}
                {t('orders.perUnit', { price: `$${toNumber(item.price)}` })}
              </li>
            ))}
          </ul>
          {o.status === 'PENDING' && (
            <div className="row">
              <button
                className="btn btn-primary"
                onClick={() => changeOrderStatus(o.id, 'PAID')}
              >
                {t('admin.accept')}
              </button>
              <button
                className="btn btn-danger"
                onClick={() => changeOrderStatus(o.id, 'CANCELLED')}
              >
                {t('admin.reject')}
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
