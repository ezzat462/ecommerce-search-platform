// الصفحة الرئيسية — البحث القوي + قائمة المنتجات
// كل الفلاتر دي بتتبعت للـ API في GET /products/search
// والترتيب والبحث بيحصلوا على السيرفر (PostgreSQL)، مش في المتصفح.
// الفلاتر ممكن تيجي من الـ URL (?q=...&category=...) — زي لما حد
// يدوس على قسم في الرئيسية أو يبحث من صندوق البحث اللي هناك.
// الضيف (من غير تسجيل دخول) بيضيف للسلة عادي — سلة الضيف بتتحفظ
// في localStorage وبتتنقل لحسابه أول ما يسجّل دخول.
import { StarIcon } from '../components/Stars';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
import {
  addGuestItem,
  SERVER_CART_CHANGED_EVENT,
} from '../guestCart';
import {
  categoryLabel,
  displayDescription,
  displayName,
} from '../productUtils';
import { ProductGridSkeleton } from '../components/Skeleton';

const SORT_VALUES: Array<SearchParams['sort']> = [
  'relevance',
  'price_asc',
  'price_desc',
  'rating',
  'newest',
];

interface Filters {
  q: string;
  category: string;
  minPrice: string;
  maxPrice: string;
  sort: SearchParams['sort'];
}

const EMPTY_FILTERS: Filters = {
  q: '',
  category: '',
  minPrice: '',
  maxPrice: '',
  sort: 'relevance',
};

export default function HomePage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const [searchParams] = useSearchParams();

  // قيم الفلاتر اللي المستخدم كتبها — بتبدأ من الـ URL لو فيه
  const [q, setQ] = useState(searchParams.get('q') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? '');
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
  async function runSearch(
    p: number,
    f: Filters = { q, category, minPrice, maxPrice, sort },
  ) {
    setLoading(true);
    setError('');
    try {
      const res = await productsApi.search({
        q: f.q.trim() || undefined,
        category: f.category || undefined,
        minPrice: f.minPrice ? Number(f.minPrice) : undefined,
        maxPrice: f.maxPrice ? Number(f.maxPrice) : undefined,
        sort: f.sort,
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

  // مسح كل الفلاتر والرجوع لقايمة المنتجات كلها
  function clearFilters() {
    setQ('');
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setSort('relevance');
    runSearch(1, EMPTY_FILTERS);
  }

  const filtersActive =
    q.trim() !== '' || category !== '' || minPrice !== '' || maxPrice !== '';

  async function addToCart(product: Product) {
    const name = displayName(product, lang);
    // الضيف بيضيف لسلة الضيف (localStorage) — من غير تحويل للدخول.
    if (!user) {
      addGuestItem(product.id, 1);
      setAddedMsg(t('shop.added', { name }));
      setTimeout(() => setAddedMsg(''), 2500);
      return;
    }
    try {
      await cartApi.add(product.id, 1);
      window.dispatchEvent(new Event(SERVER_CART_CHANGED_EVENT));
      setAddedMsg(t('shop.added', { name }));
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
                {categoryLabel(c.slug, c.name, lang)}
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
        {filtersActive && (
          <button className="btn" type="button" onClick={clearFilters}>
            {t('shop.clearFilters')}
          </button>
        )}
      </form>

      {error && <div className="error">{error}</div>}
      {addedMsg && <div className="success">{addedMsg}</div>}

      <p className="muted">
        {total === 1
          ? t('shop.resultsOne', { tookMs })
          : t('shop.results', { total, tookMs })}
      </p>

      {loading && items.length === 0 ? (
        <ProductGridSkeleton count={6} />
      ) : (
        <>
          {items.length === 0 && !loading && <p>{t('shop.noResults')}</p>}

          <div className="grid">
            {items.map((p) => (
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
                <p className="muted">
                  {displayDescription(p, lang).slice(0, 80)}…
                </p>
                <div className="row space-between">
                  <span className="price">${toNumber(p.price)}</span>
                  {p.reviewCount > 0 ? (
                    <span><StarIcon /> {p.rating} ({p.reviewCount})</span>
                  ) : (
                    <span className="muted">{t('product.noReviews')}</span>
                  )}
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
        </>
      )}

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
