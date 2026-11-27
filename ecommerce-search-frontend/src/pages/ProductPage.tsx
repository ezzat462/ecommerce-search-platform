// صفحة منتج واحد: التفاصيل + التقييمات + إضافة تقييم + إضافة للسلة
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [product, setProduct] = useState<(Product & { reviews?: Review[] }) | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  // التقييم الجديد
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      productsApi.getById(id), // المنتج + آخر 5 تقييمات
      reviewsApi.list(id), // كل التقييمات
    ])
      .then(([p, r]) => {
        setProduct(p);
        setReviews(r);
      })
      .catch((e) => setError(e instanceof Error ? e.message : t('product.loadError')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function addToCart() {
    if (!user) {
      navigate('/login');
      return;
    }
    if (!id) return;
    try {
      await cartApi.add(id, 1);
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
    } catch (e) {
      setError(e instanceof Error ? e.message : t('product.reviewError'));
    }
  }

  if (loading) return <p>{t('common.loading')}</p>;
  if (error && !product) return <div className="error">{error}</div>;
  if (!product) return <p>{t('product.notFound')}</p>;

  return (
    <div>
      {error && <div className="error">{error}</div>}
      {msg && <div className="success">{msg}</div>}

      <div className="card">
        <div className="row space-between">
          <h1>{product.name}</h1>
          <span className="badge">{product.category?.name ?? ''}</span>
        </div>
        {product.imageUrl && (
          <img
            src={product.imageUrl}
            alt={product.name}
            style={{ width: '100%', maxHeight: 320, objectFit: 'cover', borderRadius: 8 }}
          />
        )}
        <p>{product.description}</p>
        <div className="row">
          <span className="price">${toNumber(product.price)}</span>
          <span>⭐ {product.rating} ({t('product.reviewsCount', { count: product.reviewCount })})</span>
          {product.stock > 0 ? (
            <span>{t('common.inStock', { stock: product.stock })}</span>
          ) : (
            <span className="stock-out">{t('common.outOfStock')}</span>
          )}
        </div>
        <br />
        <button
          className="btn btn-primary"
          onClick={addToCart}
          disabled={product.stock <= 0}
        >
          {t('common.addToCart')}
        </button>
      </div>

      <h2>{t('product.reviewsTitle')}</h2>
      {reviews.length === 0 && <p className="muted">{t('product.noReviews')}</p>}
      {reviews.map((r) => (
        <div key={r.id} className="review">
          <strong>{r.user?.name ?? t('product.userFallback')}</strong> — {'⭐'.repeat(r.rating)}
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
                  {n} ⭐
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
