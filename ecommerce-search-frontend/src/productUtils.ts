// ============================================================
// productUtils.ts — عرض المنتجات حسب اللغة
// أسماء المنتجات وأوصافها بتيجي من الـ API بالإنجليزي + العربي
// (nameAr / descriptionAr). لما اللغة عربي واسم عربي موجود بنعرضه،
// ولو مش موجود بنرجع للإنجليزي. أقسام المتجر الستة بنترجمها من
// الـ slug بتاعها، ولو قسم جديد مش في القايمة بنعرض اسمه زي ما هو.
// ============================================================

import type { Lang } from './i18n';
import type { Product } from './api';

/** اسم المنتج باللغة الحالية (عربي لو موجود، وإلا إنجليزي). */
export function displayName(product: Product, lang: Lang): string {
  if (lang === 'ar' && product.nameAr?.trim()) return product.nameAr;
  return product.name;
}

/** وصف المنتج باللغة الحالية (عربي لو موجود، وإلا إنجليزي). */
export function displayDescription(product: Product, lang: Lang): string {
  if (lang === 'ar' && product.descriptionAr?.trim()) return product.descriptionAr;
  return product.description;
}

// ترجمة الأقسام حسب الـ slug — نفس الـ slugs اللي الـ seed بينشئها.
const CATEGORY_LABELS: Record<string, { en: string; ar: string }> = {
  electronics: { en: 'Electronics', ar: 'إلكترونيات' },
  clothing: { en: 'Clothing', ar: 'ملابس' },
  'home-kitchen': { en: 'Home & Kitchen', ar: 'المنزل والمطبخ' },
  sports: { en: 'Sports', ar: 'رياضة' },
  beauty: { en: 'Beauty', ar: 'تجميل' },
  books: { en: 'Books', ar: 'كتب' },
};

/** اسم القسم باللغة الحالية — من الـ slug، أو الاسم الأصلي لو مش معروف. */
export function categoryLabel(
  slug: string | undefined,
  fallbackName: string | undefined,
  lang: Lang,
): string {
  if (slug && CATEGORY_LABELS[slug]) return CATEGORY_LABELS[slug][lang];
  return fallbackName ?? slug ?? '—';
}
