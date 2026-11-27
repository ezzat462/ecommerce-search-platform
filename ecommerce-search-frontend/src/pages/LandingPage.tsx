// الصفحة الرئيسية للمتجر — واجهة بسيطة: ترحيب + أقسام + منتجات مميزة
// زر "تسوّق الآن" بيودّي لصفحة المتجر (/shop) اللي فيها البحث والفلاتر.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  productsApi,
  toNumber,
  type Category,
  type Product,
} from '../api';
import { useLanguage } from '../language';

export default function LandingPage() {
  const { t } = useLanguage();
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    productsApi
      .categories()
      .then(setCategories)
      .catch(() => {});
    // أعلى المنتجات تقييما — من نفس البحث بتاع المتجر
    productsApi
      .search({ sort: 'rating', page: 1, limit: 6 })
      .then((res) => setFeatured(res.items))
      .catch((e) =>
        setError(e instanceof Error ? e.message : t('landing.loadError')),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <section className="hero card">
        <h1>{t('landing.heroTitle')}</h1>
        <p>{t('landing.tagline')}</p>
        <Link to="/shop" className="btn btn-primary">
          {t('landing.shopNow')}
        </Link>
      </section>

      {error && <div className="error">{error}</div>}

      <h2>{t('landing.categories')}</h2>
      <div className="grid">
        {categories.map((c) => (
          <Link key={c.id} to="/shop" className="card category-card">
            <h3>{c.name}</h3>
            <span className="muted">{t('landing.browse')}</span>
          </Link>
        ))}
      </div>

      <h2>{t('landing.featured')}</h2>
      <div className="grid">
        {featured.map((p) => (
          <article key={p.id} className="card product-card">
            {p.imageUrl && <img src={p.imageUrl} alt={p.name} />}
            <span className="badge">{p.categoryName ?? '—'}</span>
            <h3>
              <Link to={`/products/${p.id}`}>{p.name}</Link>
            </h3>
            <div className="row space-between">
              <span className="price">${toNumber(p.price)}</span>
              <span>⭐ {p.rating} ({p.reviewCount})</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
