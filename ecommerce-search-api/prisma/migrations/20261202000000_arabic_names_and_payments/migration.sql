-- Migration: Arabic product names/descriptions + mock-payment fields.
-- Safe to re-run: every statement is guarded (IF NOT EXISTS, or UPDATEs
-- matched by exact English product name, or a recompute from the Review
-- table). Nothing is deleted or wiped.
-- Applied automatically on the next deploy by `prisma migrate deploy`.

-- 1. Arabic name/description on Product (nullable — old rows keep working,
-- the frontend falls back to the English name/description when empty).
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "nameAr" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "descriptionAr" TEXT;

-- 2. Mock-payment fields on Order (TEST MODE — no real gateway).
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "paymentMethod" TEXT NOT NULL DEFAULT 'COD';
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING';
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "transactionId" TEXT;

-- 3. Trigram indexes so Arabic ILIKE/similarity() searches stay fast.
CREATE INDEX IF NOT EXISTS "Product_nameAr_trgm_idx"
  ON "Product" USING GIN ("nameAr" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Product_descriptionAr_trgm_idx"
  ON "Product" USING GIN ("descriptionAr" gin_trgm_ops);

-- 4. Fill Arabic names/descriptions for the 30 seeded products, matched
-- by exact English name (same values as prisma/seed.ts).

-- Electronics
UPDATE "Product" SET "nameAr" = 'سماعات لاسلكية بعزل الضوضاء', "descriptionAr" = 'سماعات بلوتوث فوق الأذن بعزل ضوضاء نشط وبطارية تدوم 30 ساعة.' WHERE name = 'Wireless Noise-Cancelling Headphones';
UPDATE "Product" SET "nameAr" = 'تلفزيون ذكي 4K مقاس 55 بوصة', "descriptionAr" = 'تلفزيون ذكي 55 بوصة بدقة 4K وHDR مع تطبيقات بث مدمجة وريموت صوتي.' WHERE name = '4K Smart TV 55 inch';
UPDATE "Product" SET "nameAr" = 'لوحة مفاتيح ميكانيكية للألعاب', "descriptionAr" = 'لوحة مفاتيح ميكانيكية بإضاءة RGB ومفاتيح قابلة للتبديل وكابل قابل للفصل.' WHERE name = 'Mechanical Gaming Keyboard';
UPDATE "Product" SET "nameAr" = 'ساعة ذكية Series 8', "descriptionAr" = 'ساعة ذكية للياقة البدنية مع قياس نبض القلب وGPS وتتبع النوم.' WHERE name = 'Smartwatch Series 8';
UPDATE "Product" SET "nameAr" = 'قرص SSD خارجي 1 تيرابايت', "descriptionAr" = 'قرص NVMe محمول بمنفذ USB-C وسرعة نقل حتى 1050 ميجابايت/ثانية.' WHERE name = 'External SSD 1TB';

-- Clothing
UPDATE "Product" SET "nameAr" = 'تيشيرت قطن كلاسيك', "descriptionAr" = 'تيشيرت قطن 100% ناعم بياقة دائرية، متوفر بخمسة ألوان.' WHERE name = 'Classic Cotton T-Shirt';
UPDATE "Product" SET "nameAr" = 'بنطلون جينز سليم فيت', "descriptionAr" = 'بنطلون جينز سترتش بقصّة سليم ورجل ضيقة عصرية.' WHERE name = 'Slim Fit Jeans';
UPDATE "Product" SET "nameAr" = 'هودي بغطاء رأس', "descriptionAr" = 'هودي فليس ثقيل بجيب كنغر وغطاء رأس برباط.' WHERE name = 'Hooded Sweatshirt';
UPDATE "Product" SET "nameAr" = 'حذاء جري Air Flex', "descriptionAr" = 'حذاء جري خفيف بنعل مبطن وشبكة تسمح بمرور الهواء.' WHERE name = 'Running Shoes Air Flex';
UPDATE "Product" SET "nameAr" = 'جاكيت جلد بايكر', "descriptionAr" = 'جاكيت جلد طبيعي بتصميم بايكر مع جيوب بسحّاب وأكتاف مبطنة.' WHERE name = 'Leather Jacket Biker';

-- Home & Kitchen
UPDATE "Product" SET "nameAr" = 'طقم أواني طهي ستانلس ستيل', "descriptionAr" = 'طقم أواني من الستانلس ستيل من 10 قطع مع أغطية زجاجية.' WHERE name = 'Stainless Steel Cookware Set';
UPDATE "Product" SET "nameAr" = 'قلاية هوائية 5 لتر', "descriptionAr" = 'قلاية هوائية بدون زيت بشاشة لمس رقمية و8 برامج جاهزة.' WHERE name = 'Air Fryer 5L';
UPDATE "Product" SET "nameAr" = 'ماكينة قهوة بالتنقيط', "descriptionAr" = 'ماكينة قهوة 12 كوب قابلة للبرمجة مع فلتر قابل لإعادة الاستخدام.' WHERE name = 'Coffee Maker Drip';
UPDATE "Product" SET "nameAr" = 'مكنسة روبوت', "descriptionAr" = 'مكنسة روبوت ذكية برسم خرائط للمنزل والتحكم من التطبيق.' WHERE name = 'Vacuum Cleaner Robot';
UPDATE "Product" SET "nameAr" = 'مخدة ميموري فوم', "descriptionAr" = 'مخدة ميموري فوم مريحة لدعم الرقبة.' WHERE name = 'Memory Foam Pillow';

-- Sports
UPDATE "Product" SET "nameAr" = 'سجادة يوغا مانعة للانزلاق', "descriptionAr" = 'سجادة يوغا بسماكة 6 مم مانعة للانزلاق مع حزام حمل.' WHERE name = 'Yoga Mat Non-Slip';
UPDATE "Product" SET "nameAr" = 'طقم دمبل قابل للتعديل', "descriptionAr" = 'زوج دمبل قابل للتعديل من 2.5 إلى 24 كجم لكل واحد.' WHERE name = 'Adjustable Dumbbell Set';
UPDATE "Product" SET "nameAr" = 'خيمة تخييم 4 أفراد', "descriptionAr" = 'خيمة مقاومة للماء لأربعة أفراد، تُنصب في 10 دقائق.' WHERE name = 'Camping Tent 4 Person';
UPDATE "Product" SET "nameAr" = 'حقيبة ظهر للمشي 40 لتر', "descriptionAr" = 'حقيبة ظهر مقاومة للماء مع غطاء للمطر.' WHERE name = 'Hiking Backpack 40L';
UPDATE "Product" SET "nameAr" = 'كرة قدم مقاس 5', "descriptionAr" = 'كرة قدم متينة للتدريب بمثانة بوتيل.' WHERE name = 'Football Size 5';

-- Beauty
UPDATE "Product" SET "nameAr" = 'سيروم فيتامين سي للوجه', "descriptionAr" = 'سيروم مفتّح للبشرة بفيتامين سي 15% وحمض الهيالورونيك.' WHERE name = 'Vitamin C Face Serum';
UPDATE "Product" SET "nameAr" = 'كريم نهاري مرطب SPF30', "descriptionAr" = 'كريم نهاري خفيف بحماية من الشمس وترطيب يدوم 24 ساعة.' WHERE name = 'Moisturising Day Cream SPF30';
UPDATE "Product" SET "nameAr" = 'مجفف شعر أيوني 2200 واط', "descriptionAr" = 'مجفف شعر أيوني بثلاث درجات حرارة وزر هواء بارد.' WHERE name = 'Hair Dryer Ionic 2200W';
UPDATE "Product" SET "nameAr" = 'لوشن واقي من الشمس SPF50', "descriptionAr" = 'لوشن واقي من الشمس مقاوم للماء للوجه والجسم.' WHERE name = 'Sunscreen Lotion SPF50';
UPDATE "Product" SET "nameAr" = 'عطر أو دو برفان 100 مل', "descriptionAr" = 'عطر أو دو برفان يدوم طويلًا برائحة خشبية، مناسب للجنسين.' WHERE name = 'Perfume Eau de Parfum 100ml';

-- Books
UPDATE "Product" SET "nameAr" = 'المبرمج العملي', "descriptionAr" = 'كتاب كلاسيكي عن حرفية البرمجة وأفضل الممارسات.' WHERE name = 'The Pragmatic Programmer';
UPDATE "Product" SET "nameAr" = 'كود نظيف', "descriptionAr" = 'روبرت سي. مارتن عن كتابة كود مقروء وسهل الصيانة.' WHERE name = 'Clean Code';
UPDATE "Product" SET "nameAr" = 'العادات الذرية', "descriptionAr" = 'دليل عملي لبناء عادات جيدة وكسر العادات السيئة.' WHERE name = 'Atomic Habits';
UPDATE "Product" SET "nameAr" = 'كثيب', "descriptionAr" = 'ملحمة فرانك هربرت في الخيال العلمي على كوكب أراكيس الصحراوي.' WHERE name = 'Dune';
UPDATE "Product" SET "nameAr" = 'العاقل', "descriptionAr" = 'تاريخ موجز للبشرية بقلم يوفال نوح هراري.' WHERE name = 'Sapiens';

-- 5. Fix the fake seeded ratings: the seed used to set rating + reviewCount
-- from a formula (e.g. 4.8 (33)) with zero real reviews. Recompute both
-- from the Review table — the same rule ReviewsService.recomputeRating
-- uses (average rounded to 1 decimal, 0 when there are no reviews).
UPDATE "Product" p
SET "rating" = COALESCE(sub.avg_rating, 0),
    "reviewCount" = COALESCE(sub.cnt, 0)
FROM (
  SELECT "productId", ROUND(AVG(rating), 1) AS avg_rating, COUNT(*) AS cnt
  FROM "Review"
  GROUP BY "productId"
) sub
WHERE p.id = sub."productId";

UPDATE "Product"
SET "rating" = 0, "reviewCount" = 0
WHERE id NOT IN (SELECT DISTINCT "productId" FROM "Review");
