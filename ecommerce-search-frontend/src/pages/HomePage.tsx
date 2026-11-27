// الصفحة الرئيسية — البحث القوي + قائمة المنتجات
// كل الفلاتر دي بتتبعت للـ API في GET /products/search
// والترتيب والبحث بيحصلوا على السيرفر (PostgreSQL)، مش في المتصفح.
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  cartApi,
  productsApi,
  toNumber,
  type Category,
  type Product,
  type SearchParams,
} from '../api';
import { useAuth } from '../auth';
import { useLanguage } from '../language';

const SORT_VALUES: Array<SearchParams['sort']> = [
  'relevance',
  'price_asc',
  'price_desc',
  'rating',
  'newest',
];

export default function HomePage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  // قيم الفلاتر اللي المستخدم كتبها
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState<SearchParams['sort']>('relevance');
  const [page, setPage] = useState(1);

  // النتائج اللي راجعة من الـ API
  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [tookMs, setTookMs] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [addedMsg, setAddedMsg] = useState('');

  // الأقسام بنجيبها مرة واحدة أول ما الصفحة تفتح
  useEffect(() => {
    productsApi.categories().then(setCategories).catch(() => {});
  }, []);

  // دالة البحث — بتنده الـ API كل ما الفلاتر أو الصفحة تتغير
  async function runSearch(p: number) {
    setLoading(true);
    setError('');
    try {
      const res = await productsApi.search({
        q: q.trim() || undefined,
        category: category || undefined,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        sort,
        page: p,
        limit: 12,
      });
      setItems(res.items);
      setTotal(res.total);
      setPages(res.pages);
      setTookMs(res.tookMs);
      setPage(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('shop.searchError'));
    } finally {
      setLoading(false);
    }
  }

  // أول بحث أوتوماتيك أول ما الصفحة تفتح
  useEffect(() => {
    runSearch(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    runSearch(1);
  }

  async function addToCart(product: Product) {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      await cartApi.add(product.id, 1);
      setAddedMsg(t('shop.added', { name: product.name }));
      setTimeout(() => setAddedMsg(''), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('shop.addError'));
    }
  }

  return (
    <div>
      <h1>{t('shop.title')}</h1>

      <form className="search-box card" onSubmit={onSubmit}>
        <label className="field grow">
          {t('shop.searchWord')}
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('shop.searchPlaceholder')}
          />
        </label>
        <label className="field">
          {t('shop.category')}
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">{t('shop.allCategories')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {t('shop.minPrice')}
          <input
            type="number"
            min={0}
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
          />
        </label>
        <label className="field">
          {t('shop.maxPrice')}
          <input
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
        </label>
        <label className="field">
          {t('shop.sort')}
          <select
            value={sort}
            onChange={(e) =>
              setSort(e.target.value as SearchParams['sort'])
            }
          >
            {SORT_VALUES.map((value) => (
              <option key={value} value={value}>
                {t(`shop.sort_${value}`)}
              </option>
            ))}
          </select>
        </label>
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? t('shop.searching') : t('shop.search')}
        </button>
      </form>

      {error && <div className="error">{error}</div>}
      {addedMsg && <div className="success">{addedMsg}</div>}

      <p className="muted">
        {t('shop.results', { total, tookMs })}
      </p>

      {items.length === 0 && !loading && (
        <p>{t('shop.noResults')}</p>
      )}

      <div className="grid">
        {items.map((p) => (
          <article key={p.id} className="card product-card">
            {p.imageUrl && <img src={p.imageUrl} alt={p.name} />}
            <span className="badge">{p.categoryName ?? '—'}</span>
            <h3>
              <Link to={`/products/${p.id}`}>{p.name}</Link>
            </h3>
            <p className="muted">{p.description.slice(0, 80)}…</p>
            <div className="row space-between">
              <span className="price">${toNumber(p.price)}</span>
              <span>⭐ {p.rating} ({p.reviewCount})</span>
            </div>
            <div className="row space-between">
              {p.stock > 0 ? (
                <span>{t('common.inStock', { stock: p.stock })}</span>
              ) : (
                <span className="stock-out">{t('common.outOfStock')}</span>
              )}
              <button
                className="btn btn-primary"
                onClick={() => addToCart(p)}
                disabled={p.stock <= 0}
              >
                {t('common.addToCart')}
              </button>
            </div>
          </article>
        ))}
      </div>

      {pages > 1 && (
        <div className="pagination">
          <button
            className="btn"
            disabled={page <= 1}
            onClick={() => runSearch(page - 1)}
          >
            {t('shop.prev')}
          </button>
          <span>
            {t('shop.pageOf', { page, pages })}
          </span>
          <button
            className="btn"
            disabled={page >= pages}
            onClick={() => runSearch(page + 1)}
          >
            {t('shop.next')}
          </button>
        </div>
      )}
    </div>
  );
}
