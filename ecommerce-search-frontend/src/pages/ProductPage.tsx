// صفحة منتج واحد: التفاصيل + التقييمات + إضافة تقييم + إضافة للسلة
// + منتجات مشابهة من نفس القسم. الضيف بيضيف للسلة عادي (سلة الضيف).
import { Stars, StarIcon } from '../components/Stars';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  cartApi,
  productsApi,
  reviewsApi,
  toNumber,
  type Product,
  type Review,
} from '../api';
import { useAuth } from '../auth';
import { useLanguage } from '../language';
import {
  addGuestItem,
  SERVER_CART_CHANGED_EVENT,
} from '../guestCart';
import {
  categoryLabel,
  displayDescription,
  displayName,
} from '../productUtils';
import { ProductDetailSkeleton } from '../components/Skeleton';

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { lang, t } = useLanguage();

  const [product, setProduct] = useState<(Product & { reviews?: Review[] }) | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [qty, setQty] = useState(1);

  // التقييم الجديد
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setQty(1);
    Promise.all([
      productsApi.getById(id), // المنتج + آخر 5 تقييمات
      reviewsApi.list(id), // كل التقييمات
    ])
      .then(([p, r]) => {
        setProduct(p);
        setReviews(r);
        // منتجات مشابهة: نفس القسم، من غير المنتج نفسه، لحد 4
        const slug = p.category?.slug;
        if (slug) {
          productsApi
            .search({ category: slug, page: 1, limit: 5 })
            .then((res) =>
              setRelated(res.items.filter((it) => it.id !== p.id).slice(0, 4)),
            )
            .catch(() => {});
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : t('product.loadError')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function addToCart() {
    if (!id || !product) return;
    const quantity = Math.max(1, qty);
    // الضيف بيضيف لسلة الضيف (localStorage) — من غير تحويل للدخول.
    if (!user) {
      addGuestItem(id, quantity);
      setMsg(t('product.added'));
      return;
    }
    try {
      await cartApi.add(id, quantity);
      window.dispatchEvent(new Event(SERVER_CART_CHANGED_EVENT));
      setMsg(t('product.added'));
    } catch (e) {
      setError(e instanceof Error ? e.message : t('product.addError'));
    }
  }

  async function submitReview(e: FormEvent) {
    e.preventDefault();
    if (!id) return;
    try {
      await reviewsApi.add(id, { rating, comment: comment || undefined });
      setMsg(t('product.reviewSaved'));
      setComment('');
      const r = await reviewsApi.list(id);
      setReviews(r);
      // التقييم الجديد بيغيّر متوسط المنتج — نحدّث الرقم المعروض
      const p = await productsApi.getById(id);
      setProduct(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('product.reviewError'));
    }
  }

  if (loading) return <ProductDetailSkeleton />;
  if (error && !product) return <div className="error">{error}</div>;
  if (!product) return <p>{t('product.notFound')}</p>;

  return (
    <div>
      {error && <div className="error">{error}</div>}
      {msg && <div className="success">{msg}</div>}

      <div className="card">
        <div className="row space-between">
          <h1>{displayName(product, lang)}</h1>
          <span className="badge">
            {categoryLabel(product.category?.slug, product.category?.name, lang)}
          </span>
        </div>
        {product.imageUrl && (
          <Link to={`/products/${product.id}`} className="product-img-link">
            <img
              src={product.imageUrl}
              alt={displayName(product, lang)}
              className="product-detail-img"
            />
          </Link>
        )}
        <p>{displayDescription(product, lang)}</p>
        <div className="row">
          <span className="price">${toNumber(product.price)}</span>
          {product.reviewCount > 0 ? (
            <span><StarIcon /> {product.rating} ({t('product.reviewsCount', { count: product.reviewCount })})</span>
          ) : (
            <span className="muted">{t('product.noReviews')}</span>
          )}
          {product.stock > 0 ? (
            <span>{t('common.inStock', { stock: product.stock })}</span>
          ) : (
            <span className="stock-out">{t('common.outOfStock')}</span>
          )}
        </div>
        <br />
        <div className="row">
          <label className="qty-picker">
            {t('product.quantity')}
            <span className="qty-controls">
              <button
                type="button"
                className="qty-btn"
                disabled={qty <= 1}
                onClick={() => setQty((v) => Math.max(1, v - 1))}
              >
                −
              </button>
              <span>{qty}</span>
              <button
                type="button"
                className="qty-btn"
                disabled={qty >= product.stock}
                onClick={() => setQty((v) => Math.min(product.stock, v + 1))}
              >
                +
              </button>
            </span>
          </label>
          <button
            className="btn btn-primary"
            onClick={addToCart}
            disabled={product.stock <= 0}
          >
            {t('common.addToCart')}
          </button>
        </div>
      </div>

      {related.length > 0 && (
        <>
          <h2>{t('product.relatedTitle')}</h2>
          <div className="grid">
            {related.map((p) => (
              <article key={p.id} className="card product-card">
                {p.imageUrl && (
                  <Link to={`/products/${p.id}`} className="product-img-link">
                    <img src={p.imageUrl} alt={displayName(p, lang)} />
                  </Link>
                )}
                <h3>
                  <Link to={`/products/${p.id}`}>{displayName(p, lang)}</Link>
                </h3>
                <div className="row space-between">
                  <span className="price">${toNumber(p.price)}</span>
                  {p.reviewCount > 0 ? (
                    <span><StarIcon /> {p.rating} ({p.reviewCount})</span>
                  ) : (
                    <span className="muted">{t('product.noReviews')}</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <h2>{t('product.reviewsTitle')}</h2>
      {reviews.length === 0 && <p className="muted">{t('product.noReviews')}</p>}
      {reviews.map((r) => (
        <div key={r.id} className="review">
          <strong>{r.user?.name ?? t('product.userFallback')}</strong> — <Stars value={r.rating} />
          {r.comment && <p>{r.comment}</p>}
        </div>
      ))}

      {user ? (
        <form className="form card" onSubmit={submitReview} style={{ marginTop: 16 }}>
          <h3 style={{ margin: 0 }}>{t('product.reviewFormTitle')}</h3>
          <label>
            {t('product.ratingLabel')}
            <select
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('product.commentLabel')}
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
            />
          </label>
          <button className="btn btn-primary" type="submit">
            {t('product.saveReview')}
          </button>
        </form>
      ) : (
        <p className="muted">
          {t('product.loginToReview')}{' '}
          <a href="/login">{t('product.loginLink')}</a>
        </p>
      )}
    </div>
  );
}
