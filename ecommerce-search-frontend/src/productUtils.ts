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

// صورة تمثيلية لكل قسم (Unsplash) — بتظهر في كروت الأقسام على الرئيسية.
// لو قسم جديد مش في القايمة بيرجع undefined والكارت يظهر من غير صورة.
const CATEGORY_IMAGES: Record<string, string> = {
  electronics:
    'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=600&q=80',
  clothing:
    'https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=600&q=80',
  'home-kitchen':
    'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=600&q=80',
  sports:
    'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=600&q=80',
  beauty:
    'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=600&q=80',
  books:
    'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80',
};

/** صورة القسم حسب الـ slug — أو undefined لو القسم مش معروف. */
export function categoryImage(slug: string | undefined): string | undefined {
  if (!slug) return undefined;
  return CATEGORY_IMAGES[slug];
}

/** اسم القسم باللغة الحالية — من الـ slug، أو الاسم الأصلي لو مش معروف. */
export function categoryLabel(
  slug: string | undefined,
  fallbackName: string | undefined,
  lang: Lang,
): string {
  if (slug && CATEGORY_LABELS[slug]) return CATEGORY_LABELS[slug][lang];
  return fallbackName ?? slug ?? '—';
}
