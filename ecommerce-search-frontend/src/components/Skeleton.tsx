// ============================================================
// Skeleton.tsx — حالات تحميل (skeleton) بدل كلمة "Loading..."
// الفكرة: لما البيانات لسه جاية من السيرفر، بنعرض مستطيلات رمادية
// متحركة بنفس شكل المحتوى اللي جاي، فالمستخدم يعرف إن الصفحة
// شغالة وبتحمّل، مش واقفة. فيه شكلين: بطاقات منتجات وصفوف نص.
// ============================================================

/** بطاقة منتج هيكلية واحدة (صورة + سطرين). */
function ProductSkeletonCard() {
  return (
    <article className="card product-card" aria-hidden="true">
      <div className="skeleton skeleton-img" />
      <div className="skeleton skeleton-line short" />
      <div className="skeleton skeleton-line" />
      <div className="skeleton skeleton-line medium" />
    </article>
  );
}

/** شبكة بطاقات منتجات هيكلية — للرئيسية وصفحة المتجر. */
export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid" aria-label="loading">
      {Array.from({ length: count }).map((_, i) => (
        <ProductSkeletonCard key={i} />
      ))}
    </div>
  );
}

/** تفاصيل منتج هيكلية — لصفحة المنتج. */
export function ProductDetailSkeleton() {
  return (
    <div className="card" aria-label="loading">
      <div className="skeleton skeleton-line title" />
      <div className="skeleton skeleton-hero-img" />
      <div className="skeleton skeleton-line" />
      <div className="skeleton skeleton-line medium" />
      <div className="skeleton skeleton-line short" />
    </div>
  );
}

/** صفوف جدول هيكلية — لصفحة السلة والطلبات. */
export function RowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-label="loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton skeleton-row" />
      ))}
    </div>
  );
}
