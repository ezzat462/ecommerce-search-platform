// الصفحة الرئيسية للمتجر — واجهة بسيطة: ترحيب + بحث + أقسام + منتجات مميزة
// زر "تسوّق الآن" بيودّي لصفحة المتجر (/shop) اللي فيها البحث والفلاتر.
// صندوق البحث هنا بيودّي لـ /shop?q=... بنفس كلمة البحث.
// لما البيانات لسه بتحمّل بنعرض skeleton بدل الفراغ.
import { StarIcon } from '../components/Stars';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  productsApi,
  toNumber,
  type Category,
  type Product,
} from '../api';
import { useLanguage } from '../language';
import {
  categoryImage,
  categoryLabel,
  displayName,
} from '../productUtils';
import { ProductGridSkeleton } from '../components/Skeleton';

// صورة الواجهة الرئيسية (Unsplash — أكياس تسوق ملونة).
const HERO_IMAGE =
  'https://images.unsplash.com/photo-1760565030307-f05068b2585d?auto=format&fit=crop&w=1200&q=80';

export default function LandingPage() {
  const { lang, t } = useLanguage();
  const navigate = useNavigate();
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [heroQ, setHeroQ] = useState('');

  useEffect(() => {
    setLoading(true);
    Promise.all([
      productsApi.categories(),
      // أعلى المنتجات تقييما — من نفس البحث بتاع المتجر
      productsApi.search({ sort: 'rating', page: 1, limit: 6 }),
    ])
      .then(([cats, res]) => {
        setCategories(cats);
        setFeatured(res.items);
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : t('landing.loadError')),
      )
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onHeroSearch(e: FormEvent) {
    e.preventDefault();
    const q = heroQ.trim();
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  }

  return (
    <div>
      <section className="hero card">
        <div className="hero-text">
          <h1>{t('landing.heroTitle')}</h1>
          <p>{t('landing.tagline')}</p>
          <form className="hero-search" onSubmit={onHeroSearch}>
            <input
              value={heroQ}
              onChange={(e) => setHeroQ(e.target.value)}
              placeholder={t('landing.searchPlaceholder')}
              aria-label={t('landing.searchPlaceholder')}
            />
            <button className="btn btn-primary" type="submit">
              {t('landing.searchBtn')}
            </button>
          </form>
          <Link to="/shop" className="btn btn-primary">
            {t('landing.shopNow')}
          </Link>
        </div>
        <img
          className="hero-img"
          src={HERO_IMAGE}
          alt={t('landing.heroTitle')}
        />
      </section>

      {error && <div className="error">{error}</div>}

      <h2>{t('landing.categories')}</h2>
      {loading ? (
        <ProductGridSkeleton count={6} />
      ) : (
        <div className="grid">
          {categories.map((c) => (
            <Link
              key={c.id}
              to={`/shop?category=${encodeURIComponent(c.slug)}`}
              className="card category-card"
            >
              {categoryImage(c.slug) && (
                <img src={categoryImage(c.slug)} alt="" aria-hidden="true" />
              )}
              <h3>{categoryLabel(c.slug, c.name, lang)}</h3>
              <span className="muted">{t('landing.browse')}</span>
            </Link>
          ))}
        </div>
      )}

      <h2>{t('landing.featured')}</h2>
      {loading ? (
        <ProductGridSkeleton count={6} />
      ) : (
        <div className="grid">
          {featured.map((p) => (
            <article key={p.id} className="card product-card">
              {p.imageUrl && (
                <Link to={`/products/${p.id}`} className="product-img-link">
                  <img src={p.imageUrl} alt={displayName(p, lang)} />
                </Link>
              )}
              <span className="badge">
                {categoryLabel(p.categorySlug, p.categoryName, lang)}
              </span>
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
      )}
    </div>
  );
}
