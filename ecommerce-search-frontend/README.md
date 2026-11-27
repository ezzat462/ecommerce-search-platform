# واجهة المتجر الإلكتروني — React Frontend

واجهة بسيطة بـ **React + TypeScript + Vite** للـ API بتاع NestJS
(المشروع اللي في `../ecommerce-search-api/`). كل البيانات حقيقية
وبتيجي من الـ API — مفيش بيانات وهمية.

> **English summary:** A simple React + TypeScript + Vite frontend for the
> NestJS e-commerce API. Real data only — every page calls the live API.
> Run with `npm install` then `npm run dev` (port 5173). The API URL is
> set via `VITE_API_URL` (default `http://localhost:3000`).

---

## التشغيل

### 1. شغّل الـ API الأول (من مجلد الـ API)

```bash
cd ../ecommerce-search-api
docker compose up --build
# في ترمينال تاني:
docker compose exec api npx prisma migrate dev
docker compose exec api npm run seed
npm run start:dev
# الـ API على http://localhost:3000
```

### 2. شغّل الواجهة (من هنا)

```bash
cp .env.example .env   # اختياري — الافتراضي http://localhost:3000
npm install
npm run dev            # الواجهة على http://localhost:5173
```

لو الـ API شغال على عنوان تاني، غيّر `VITE_API_URL` في ملف `.env`:

```bash
VITE_API_URL=http://localhost:3000
```

ملحوظة: الـ API من غير prefix — الروابط بتبدأ على طول بـ `/products` و
`/auth` (الـ `/api/docs` دي صفحة التوثيق بس).

### حسابات تجريبية (من الـ seed بتاع الـ API)

- أدمن: `admin@shop.local` / `Admin123!`
- عميل: `customer@shop.local` / `Customer123!`

---

## الصفحات

| الصفحة | الرابط | بتعمل إيه |
|---|---|---|
| الرئيسية / البحث | `/` | بحث + فلاتر (قسم، سعر، ترتيب) + pagination + إضافة للسلة |
| تفاصيل منتج | `/products/:id` | التفاصيل + التقييمات + إضافة تقييم + إضافة للسلة |
| تسجيل الدخول | `/login` | `POST /auth/login` — بيحفظ الـ JWT |
| حساب جديد | `/register` | `POST /auth/register` — كلمة السر 8 حروف على الأقل |
| السلة | `/cart` | عرض السلة + تغيير الكمية + حذف + إتمام الطلب |
| طلباتي | `/orders` | قائمة الطلبات وحالاتها |
| لوحة الأدمن | `/admin` | إضافة منتج + حذف منتج (أدمن بس) |

---

## ملفات الكود

```
src/
├── main.tsx        # نقطة البداية: Router + AuthProvider
├── App.tsx         # الشريط العلوي + تعريف الصفحات (Routes)
├── index.css       # كل التنسيقات في ملف واحد بسيط
├── api.ts          # كل الكلام مع الـ API (fetch + الأنواع)
├── auth.tsx        # تسجيل الدخول والتوكن (Context + localStorage)
└── pages/
    ├── HomePage.tsx     # البحث والفلاتر
    ├── ProductPage.tsx  # تفاصيل + تقييمات
    ├── LoginPage.tsx
    ├── RegisterPage.tsx
    ├── CartPage.tsx     # السلة + إتمام الطلب
    ├── OrdersPage.tsx   # طلباتي
    └── AdminPage.tsx    # إضافة/حذف منتج (أدمن)
```

---

## ملاحظات مذاكرة

- **React بتكلم الـ API إزاي؟** كل الطلبات في `src/api.ts` بدالة واحدة
  `apiFetch()` — بتبني الرابط من `VITE_API_URL`، وبتحط التوكن في
  `Authorization: Bearer <token>` للطلبات المحمية، وبتحوّل خطأ
  السيرفر لرسالة واضحة.
- **التوكن بيتخزّن فين؟** في `localStorage` (مفتاح `shop_token`)،
  والمستخدم في `shop_user`. `src/auth.tsx` بيديرهم عن طريق React
  Context، فأي صفحة تقدر تعرف المستخدم الحالي بـ `useAuth()`.
  ده بسيط ومناسب لمشروع تعليمي؛ في مشروع حقيقي يفضّل httpOnly cookie.
- **البحث من ناحية الواجهة:** الواجهة بتبعت الفلاتر بس
  (`q`, `category`, `minPrice`, `maxPrice`, `sort`, `page`) لـ
  `GET /products/search`، والترتيب والبحث بيحصلوا على السيرفر.
  الرد فيه `tookMs` — زمن البحث بالمللي ثانية — وبنعرضه تحت البحث.
- **السلة مش state محلي:** كل تغيير في السلة (إضافة، كمية، حذف)
  بيروح للـ API فورا (`POST/PATCH/DELETE /cart/items`)، وبعدين
  بنعيد تحميل السلة من السيرفر — فالسلة محفوظة في الداتابيز مش
  في المتصفح.
- **إتمام الطلب:** `POST /orders` من غير body — السيرفر بيحوّل
  السلة لطلب في transaction واحدة وبيخصم المخزون.
- **السعر ممكن ييجي نص:** الـ API بيرجع `price` من نوع Decimal،
  فممكن يوصل رقم أو نص — دالة `toNumber()` في `api.ts` بتوحّده رقم.
- **الحماية:** صفحات السلة والطلبات والأدمن محتاجة تسجيل دخول،
  ولو مش مسجل هتتحول لصفحة الدخول. الأدمن بيتأكد منه مرتين:
  في الواجهة (إخفاء اللينك والصفحة) وفي الـ API (RolesGuard).
