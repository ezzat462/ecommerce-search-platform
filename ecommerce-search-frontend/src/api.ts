// ============================================================
// api.ts — كل الكلام مع الـ API بيعدّي من هنا
// الفكرة: بدل ما كل صفحة تكتب fetch بنفسها، عندنا دالة واحدة
// apiFetch() بتعرف عنوان الـ API، وبتحط التوكن في الـ Header،
// وبتحوّل أي خطأ من السيرفر لرسالة عربي واضحة.
// ============================================================

// عنوان الـ API من ملف .env (VITE_API_URL)، ولو مش موجود نستخدم الافتراضي.
// ملحوظة: الـ API شغال على http://localhost:3000 ومن غير أي prefix زي /api
// (الـ /api/docs دي صفحة التوثيق بس، مش بداية الروابط).
export const API_URL =
  import.meta.env.VITE_API_URL?.replace(/\/$/, '') || 'http://localhost:3000';

// ---------- الأنواع (مطابقة للي الـ API بيرجّعه فعلا) ----------

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'CUSTOMER' | 'ADMIN';
  createdAt?: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Product {
  id: string;
  name: string;
  // Arabic name/description — shown when the UI language is Arabic
  // (null/empty falls back to the English name/description).
  nameAr?: string | null;
  description: string;
  descriptionAr?: string | null;
  // السعر ممكن ييجي رقم أو نص (Prisma Decimal) — بنحوّله بـ toNumber()
  price: number | string;
  stock: number;
  rating: number;
  reviewCount: number;
  imageUrl?: string | null;
  categoryId: string;
  category?: Category;
  // دي الحقول اللي بيرجعها البحث بس:
  categoryName?: string;
  categorySlug?: string;
  relevance?: number;
  createdAt?: string;
}

// السعر دايما نتعامل معاه كرقم
export function toNumber(value: number | string | undefined): number {
  return Number(value ?? 0);
}

export interface SearchResponse {
  items: Product[];
  total: number;
  page: number;
  limit: number;
  pages: number;
  tookMs: number;
}

export interface Review {
  id: string;
  rating: number;
  comment?: string | null;
  userId: string;
  productId: string;
  user?: { id: string; name: string };
  createdAt: string;
}

export interface CartItem {
  id: string;
  userId: string;
  productId: string;
  quantity: number;
  product: Product;
}

export interface CartResponse {
  items: CartItem[];
  total: number | string;
}

export type OrderStatus = 'PENDING' | 'PAID' | 'SHIPPED' | 'CANCELLED';

export interface OrderItem {
  id: string;
  productId: string;
  quantity: number;
  price: number | string;
  product?: Product;
}

export interface Order {
  id: string;
  userId: string;
  total: number | string;
  status: OrderStatus;
  // Mock payment (TEST MODE): 'MOCK_CARD' = test card, 'COD' = cash on
  // delivery. paymentStatus: 'PAID' (mock card) or 'PENDING' (COD).
  // transactionId is the fake id from the mock payment (null for COD).
  paymentMethod?: 'MOCK_CARD' | 'COD' | string;
  paymentStatus?: 'PAID' | 'PENDING' | string;
  transactionId?: string | null;
  shippingAddress?: string | null;
  shippingCity?: string | null;
  shippingPhone?: string | null;
  items: OrderItem[];
  createdAt: string;
  // بيرجعها GET /orders/admin/all بس — بيانات المشتري
  user?: { id: string; name: string; email: string };
}

// ---------- دالة الاتصال بالـ API ----------

// المصادقة دلوقتي عن طريق HttpOnly cookie (اسمها shop_token) السيرفر
// بيحطها في الرد بتاع login/register، والمتصفح بيبعتها لوحده مع كل
// طلب — عشان كده مفيش هنا لا قراية توكن من localStorage ولا
// Authorization header. credentials: 'include' ضرورية عشان الكوكي
// تتبعت للـ API وهو على دومين تاني (Railway) غير الفرونت (Vercel).
// خيار auth: true بقى مجرد علامة إن الطلب محتاج تسجيل دخول (للقراءة
// بس) — الكوكي بتتبعت في كل الحالات.
export async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const res = await fetch(`${API_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    credentials: 'include',
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  // لو الرد مش JSON (نادرا)، نرجّع رسالة عامة
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    // رسائل NestJS بتيجي في حقل message (ممكن تكون نص أو مصفوفة)
    // رسالة الخطأ الاحتياطية بلغة الواجهة الحالية (من localStorage — نفس
    // المفتاح اللي بيستخدمه مزوّد اللغة في i18n.tsx).
    const isAr =
      typeof localStorage !== 'undefined' &&
      localStorage.getItem('shop_lang') === 'ar';
    const msg = data?.message;
    const text = Array.isArray(msg)
      ? msg.join(isAr ? '، ' : ', ')
      : msg || (isAr ? `خطأ ${res.status}` : `Error ${res.status}`);
    throw new Error(text);
  }
  return data as T;
}

// ---------- دوال جاهزة لكل مجموعة endpoints ----------

export const authApi = {
  // POST /auth/register — { email, password, name } -> { user, accessToken }
  // السيرفر بيحط التوكن في HttpOnly cookie؛ accessToken اللي في الرد
  // مش بيتخزّن (متساب للتوافق مع نسخ قديمة بس).
  register: (body: { email: string; password: string; name: string }) =>
    apiFetch<AuthResponse>('/auth/register', { method: 'POST', body }),
  // POST /auth/login — { email, password } -> { user, accessToken }
  login: (body: { email: string; password: string }) =>
    apiFetch<AuthResponse>('/auth/login', { method: 'POST', body }),
  // GET /auth/me — المستخدم الحالي من الكوكي (لاستعادة الجلسة)
  me: () => apiFetch<User>('/auth/me', { auth: true }),
  // POST /auth/logout — بيمسح الكوكي من السيرفر
  logout: () => apiFetch<{ ok: boolean }>('/auth/logout', { method: 'POST', auth: true }),
};

export interface SearchParams {
  q?: string;
  category?: string; // slug بتاع القسم، زي "electronics"
  minPrice?: number;
  maxPrice?: number;
  sort?: 'relevance' | 'price_asc' | 'price_desc' | 'rating' | 'newest';
  page?: number;
  limit?: number;
}

export const productsApi = {
  // GET /products/search?q=&category=&minPrice=&maxPrice=&sort=&page=&limit=
  search: (p: SearchParams) => {
    const qs = new URLSearchParams();
    if (p.q) qs.set('q', p.q);
    if (p.category) qs.set('category', p.category);
    if (p.minPrice !== undefined) qs.set('minPrice', String(p.minPrice));
    if (p.maxPrice !== undefined) qs.set('maxPrice', String(p.maxPrice));
    if (p.sort) qs.set('sort', p.sort);
    qs.set('page', String(p.page ?? 1));
    qs.set('limit', String(p.limit ?? 12));
    return apiFetch<SearchResponse>(`/products/search?${qs.toString()}`);
  },
  // GET /products/categories
  categories: () => apiFetch<Category[]>('/products/categories'),
  // GET /products/:id — بيرجع المنتج + آخر 5 تقييمات
  getById: (id: string) =>
    apiFetch<Product & { reviews?: Review[] }>(`/products/${id}`),
  // POST /products — أدمن بس
  create: (body: {
    name: string;
    nameAr?: string;
    description: string;
    descriptionAr?: string;
    price: number;
    stock: number;
    categoryId: string;
    imageUrl?: string;
  }) => apiFetch<Product>('/products', { method: 'POST', body, auth: true }),
  // DELETE /products/:id — أدمن بس
  remove: (id: string) =>
    apiFetch(`/products/${id}`, { method: 'DELETE', auth: true }),
  // GET /products?page=&limit=
  list: (page = 1, limit = 20) =>
    apiFetch<{ items: Product[]; total: number; pages: number }>(
      `/products?page=${page}&limit=${limit}`,
    ),
};

export const cartApi = {
  // GET /cart -> { items: [{ product, quantity }], total }
  get: () => apiFetch<CartResponse>('/cart', { auth: true }),
  // POST /cart/items { productId, quantity }
  add: (productId: string, quantity = 1) =>
    apiFetch('/cart/items', {
      method: 'POST',
      body: { productId, quantity },
      auth: true,
    }),
  // PATCH /cart/items/:productId { quantity }
  update: (productId: string, quantity: number) =>
    apiFetch(`/cart/items/${productId}`, {
      method: 'PATCH',
      body: { quantity },
      auth: true,
    }),
  // DELETE /cart/items/:productId
  remove: (productId: string) =>
    apiFetch(`/cart/items/${productId}`, { method: 'DELETE', auth: true }),
  // DELETE /cart — تفريغ السلة
  clear: () => apiFetch('/cart', { method: 'DELETE', auth: true }),
};

export const ordersApi = {
  // POST /orders — بينشئ طلب من السلة. body اختياري: { paymentMethod:
  // 'MOCK_CARD' | 'COD', cardLast4? } — من غير body يبقى COD.
  create: (body?: {
    paymentMethod?: 'MOCK_CARD' | 'COD'; cardLast4?: string;
    shippingAddress?: string;
    shippingCity?: string;
    shippingPhone?: string;
  }) =>
    apiFetch<Order>('/orders', { method: 'POST', body, auth: true }),
  // GET /orders — طلباتي
  list: () => apiFetch<Order[]>('/orders', { auth: true }),
  // GET /orders/admin/all — كل الطلبات (أدمن بس)، اختياري: ?status=
  listAll: (status?: OrderStatus) =>
    apiFetch<Order[]>(
      `/orders/admin/all${status ? `?status=${status}` : ''}`,
      { auth: true },
    ),
  // PATCH /orders/:id/status — قبول (PAID) أو رفض (CANCELLED) — أدمن بس
  updateStatus: (id: string, status: OrderStatus) =>
    apiFetch<Order>(`/orders/${id}/status`, {
      method: 'PATCH',
      body: { status },
      auth: true,
    }),
};

export const reviewsApi = {
  // GET /products/:productId/reviews
  list: (productId: string) =>
    apiFetch<Review[]>(`/products/${productId}/reviews`),
  // POST /products/:productId/reviews { rating 1-5, comment? }
  add: (productId: string, body: { rating: number; comment?: string }) =>
    apiFetch<Review>(`/products/${productId}/reviews`, {
      method: 'POST',
      body,
      auth: true,
    }),
};
