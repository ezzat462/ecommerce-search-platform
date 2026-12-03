# E-commerce Search API — متجر إلكتروني ببحث قوي

مشروع بورتفوليو مبني بـ **NestJS + TypeScript + PostgreSQL (Prisma) + JWT + Redis**، هدفه إنك تتعلم الباك إند الحقيقي اللي السوق طالبه، وتقدر تشرحه في أي إنترفيو.

> **English summary:** A NestJS + TypeScript e-commerce API with PostgreSQL full-text search (tsvector + pg_trgm), JWT auth with RBAC, cart, transactional orders, reviews, Redis caching, Jest tests, Swagger docs, Docker and GitHub Actions CI. See "How to run" below.

---

## تشغيل المشروع (How to run)

### الطريقة السريعة — Docker (الأسهل)

```bash
cp .env.example .env
docker compose up --build
# في ترمينال تاني:
docker compose exec api npx prisma migrate dev
docker compose exec api npm run seed
```

### الطريقة اليدوية — على جهازك

```bash
# 1. شغّل Postgres و Redis (أو Postgres بس — الريديس اختياري)
docker compose up postgres redis -d

# 2. ثبّت الحزم وولّد عميل Prisma
npm install
npx prisma generate

# 3. اعمل الـ migration والـ seed (30 منتجا في 6 أقسام)
npm run prisma:migrate
npm run seed

# 4. شغّل السيرفر
npm run start:dev
```

- الـ API على: `http://localhost:3000`
- توثيق Swagger على: `http://localhost:3000/api/docs`
- حسابات الـ seed:
  - الأدمن والعميل التجريبي بيتعملوا من الـ seed. حدد بيانات الأدمن بـ `SEED_ADMIN_EMAIL` و`SEED_ADMIN_PASSWORD`، وغيّر كل كلمات السر على أي بيئة منشورة.

### الاختبارات

```bash
npm test          # كل الاختبارات (Mocked Prisma — مش محتاجة داتابيز)
npm run build     # تأكد إن الكود بيتبني من غير أخطاء
```

---

## الـ Endpoints

| Method | Endpoint | Auth | الوصف |
|---|---|---|---|
| POST | `/auth/register` | — | تسجيل حساب جديد (يرجع JWT) |
| POST | `/auth/login` | — | تسجيل دخول (يرجع JWT) |
| GET | `/products` | — | كل المنتجات (pagination) |
| GET | `/products/categories` | — | كل الأقسام |
| GET | `/products/:id` | — | منتج واحد + آخر 5 تقييمات |
| POST | `/products` | Admin | إضافة منتج |
| PATCH | `/products/:id` | Admin | تعديل منتج |
| DELETE | `/products/:id` | Admin | حذف منتج |
| **GET** | **`/products/search?q=&category=&minPrice=&maxPrice=&sort=&page=&limit=`** | — | **البحث — قلب المشروع** |
| GET | `/cart` | User | السلة + الإجمالي |
| POST | `/cart/items` | User | إضافة منتج للسلة |
| PATCH | `/cart/items/:productId` | User | تغيير الكمية |
| DELETE | `/cart/items/:productId` | User | حذف منتج من السلة |
| DELETE | `/cart` | User | تفريغ السلة |
| POST | `/orders` | User | إنشاء طلب من السلة (Transaction) |
| GET | `/orders` | User | طلباتي |
| GET | `/orders/admin/all?status=` | Admin | كل الطلبات (كل المستخدمين) + بيانات المشتري |
| GET | `/orders/:id` | User | طلب واحد |
| PATCH | `/orders/:id/status` | Admin | تغيير حالة الطلب |
| GET | `/products/:productId/reviews` | — | تقييمات منتج |
| POST | `/products/:productId/reviews` | User | إضافة/تحديث تقييم (1-5) |

مثال بحث:

```bash
curl "http://localhost:3000/products/search?q=wireless%20headphones&minPrice=20&maxPrice=150&sort=relevance&page=1&limit=10"
```

---

## البنية (Architecture)

```
src/
├── main.ts                 # Bootstrap + ValidationPipe + Swagger
├── app.module.ts           # تجميع الموديولات (Search قبل Products عشان /search)
├── prisma/                 # PrismaService (اتصال الداتابيز)
├── cache/                  # CacheService (Redis لو موجود، وإلا ذاكرة)
├── common/
│   ├── guards/             # JwtAuthGuard + RolesGuard
│   └── decorators/         # @Roles() + @CurrentUser()
├── auth/                   # تسجيل/دخول، bcrypt، JWT، أدوار
├── products/               # CRUD المنتجات والأقسام (أدمن)
├── search/                 # البحث: full-text + trigram + ترتيب + كاش
├── cart/                   # السلة لكل مستخدم
├── orders/                 # الطلبات — Transaction + خصم المخزون
└── reviews/                # التقييمات + تحديث متوسط تقييم المنتج

prisma/
├── schema.prisma           # الجداول والعلاقات
├── seed.ts                 # 30 منتجا في 6 أقسام + مستخدمين تجريبيين
└── migrations/             # SQL: tsvector + GIN indexes + trigger
```

```
Client → NestJS Controllers → Services → Prisma → PostgreSQL
                              ↘ CacheService → Redis (اختياري) / ذاكرة
```

---

## البحث — إزاي بيشتغل؟ (Search explained)

البحث هو قلب المشروع، وبيشتغل على 3 مستويات:

### 1. Full-Text Search (الأساس)
كل منتج عنده عمود `searchVector` من نوع `tsvector`، فيه اسم المنتج بوزن A ووصفه بوزن B. الـ trigger في الـ migration بيحدّث العمود ده أوتوماتيك مع كل insert/update. الاستعلام بيستخدم `plainto_tsquery` و `ts_rank` عشان يرتّب النتائج حسب الصلة.

### 2. Trigram Similarity (للأخطاء الإملائية)
امتداد `pg_trgm` بيحسب `similarity(name, query)`، فلو المستخدم كتب `headphon` من غير `e`، المنتج لسه هيطلع. أي منتج بتشابه أكبر من `0.2` بيتقبل كنتيجة.

### 3. الترتيب النهائي
```
relevance = ts_rank(searchVector, query) + similarity(name, query)
```
الترتيب الافتراضي حسب `relevance`، وممكن تطلب `price_asc` أو `price_desc` أو `rating` أو `newest`. النتائج بتتكاش 60 ثانية (Redis لو شغال، وإلا ذاكرة) لأن البحث أكتر استعلام بيتكرر في أي متجر.

### قياس زمن البحث قبل وبعد الـ Index (تجربة عملية)

```sql
-- 1. شوف الوقت من غير الـ index (احذف الـ GIN index مؤقتا أو استخدم seqscan):
EXPLAIN ANALYZE
SELECT id, name, ts_rank("searchVector", plainto_tsquery('english','wireless headphones'))
FROM "Product" WHERE "searchVector" @@ plainto_tsquery('english','wireless headphones');

-- 2. أنشئ الـ index (موجود في ملف الـ migration):
CREATE INDEX "Product_searchVector_idx" ON "Product" USING GIN ("searchVector");

-- 3. نفّذ نفس الاستعلام تاني وقارن "Execution Time".
-- في الـ API نفسه، كل رد بحث فيه حقل tookMs بيقيس الزمن بالمللي ثانية.
```

**النتيجة المتوقعة:** مع 30 منتجا الفرق صغير، ومع آلاف المنتجات الفرق بيبقى واضح (Seq Scan بيفحص كل الصفوف، والـ GIN index بيروح للنتائج على طول). دي النقطة اللي تشرحها في الإنترفيو: الـ index مش سحر، هو طريقة وصول أسرع.

---

## ملاحظات مذاكرة لكل موديول (Study notes)

| الموديول | تذاكر فيه إيه؟ |
|---|---|
| **Auth** | bcrypt (ليه منخزّنش باسورد صريح؟)، JWT (توقيع + انتهاء)، Guards في NestJS، الفرق بين Authentication و Authorization |
| **Products** | DTOs + ValidationPipe، علاقة Product ↔ Category، الـ CRUD وإمتى نرجع 404 |
| **Search** | tsvector و ts_rank و GIN index، pg_trgm و similarity، الفرق بين ILIKE و Full-Text Search، الـ caching وإمتى يضر |
| **Cart** | علاقة many-to-many مع كمية (جدول وسيط)، upsert، وحساب الإجمالي من السعر × الكمية |
| **Orders** | **Transactions**: ليه إنشاء الطلب وخصم المخزون لازم يكونوا في transaction واحدة؟ إيه اللي يحصل لو الطلب اتعمل والمخزون متخصمش؟ Price snapshot (ليه بنحفظ سعر الطلب؟) |
| **Reviews** | Denormalisation: ليه بنحفظ متوسط التقييم على المنتج بدل ما نحسبه كل مرة؟ |
| **Prisma** | Migrations، العلاقات، `$queryRawUnsafe` وإمتى نستخدمه وإزاي نحميه (bound parameters) |
| **Docker / CI** | docker-compose (خدمات + healthcheck)، GitHub Actions (install → build → test) |

---

## اللي تقدر تقوله في الإنترفيو عن المشروع

- "بنيت API متجر بـ NestJS و PostgreSQL، والبحث فيه full-text search مع trigram fallback للأخطاء الإملائية."
- "قست زمن البحث قبل وبعد الـ GIN index، والنتائج بتتكاش في Redis."
- "الطلبات بتتعمل في transaction واحدة: لو المخزون مش كافي، الطلب كله بيتلغي ومفيش خصم بيحصل."
- "فيه tests على منطق الترتيب وعلى الـ transaction والمخزون."

---

## ملفات المشروع

- `docker-compose.yml` — Postgres + Redis + API
- `.env.example` — كل المتغيرات المطلوبة (من غير أسرار حقيقية)
- `prisma/seed.ts` — 30 منتجا في 6 أقسام
- `.github/workflows/ci.yml` — CI: install → generate → build → test
