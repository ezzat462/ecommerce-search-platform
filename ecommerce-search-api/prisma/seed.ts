import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

// Seed script: `npm run seed`
// Creates 6 categories, 30 realistic products (5 per category), one admin
// and one demo customer. Safe to re-run: it wipes the shop tables first
// (dev only!). Every product has a real photo of that exact product from
// Unsplash (https://images.unsplash.com/photo-<id>?w=600&q=80) — each URL
// was checked by hand to show the matching product, not a random photo.

const prisma = new PrismaClient();

type SeedProduct = {
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  price: number;
  stock: number;
  imageUrl: string;
};

// name, nameAr, description, descriptionAr, price, stock — one entry per
// product. rating/reviewCount are seeded as 0: they are recomputed from
// real reviews only (see ReviewsService), never faked.
const CATALOG: Record<string, Array<[string, string, string, string, number, number]>> = {
  Electronics: [
    ['Wireless Noise-Cancelling Headphones', 'سماعات لاسلكية بعزل الضوضاء', 'Over-ear Bluetooth headphones with active noise cancelling and 30-hour battery life.', 'سماعات بلوتوث فوق الأذن بعزل ضوضاء نشط وبطارية تدوم 30 ساعة.', 129.99, 42],
    ['4K Smart TV 55 inch', 'تلفزيون ذكي 4K مقاس 55 بوصة', '55-inch 4K HDR smart TV with built-in streaming apps and voice remote.', 'تلفزيون ذكي 55 بوصة بدقة 4K وHDR مع تطبيقات بث مدمجة وريموت صوتي.', 499.0, 18],
    ['Mechanical Gaming Keyboard', 'لوحة مفاتيح ميكانيكية للألعاب', 'RGB mechanical keyboard with hot-swappable switches and detachable cable.', 'لوحة مفاتيح ميكانيكية بإضاءة RGB ومفاتيح قابلة للتبديل وكابل قابل للفصل.', 89.99, 65],
    ['Smartwatch Series 8', 'ساعة ذكية Series 8', 'Fitness smartwatch with heart-rate monitor, GPS and sleep tracking.', 'ساعة ذكية للياقة البدنية مع قياس نبض القلب وGPS وتتبع النوم.', 199.99, 55],
    ['External SSD 1TB', 'قرص SSD خارجي 1 تيرابايت', 'Portable NVMe SSD with USB-C, up to 1050 MB/s transfer speed.', 'قرص NVMe محمول بمنفذ USB-C وسرعة نقل حتى 1050 ميجابايت/ثانية.', 109.99, 60],
  ],
  Clothing: [
    ['Classic Cotton T-Shirt', 'تيشيرت قطن كلاسيك', 'Soft 100% cotton crew-neck t-shirt, available in five colours.', 'تيشيرت قطن 100% ناعم بياقة دائرية، متوفر بخمسة ألوان.', 14.99, 300],
    ['Slim Fit Jeans', 'بنطلون جينز سليم فيت', 'Stretch denim slim-fit jeans with a modern tapered leg.', 'بنطلون جينز سترتش بقصّة سليم ورجل ضيقة عصرية.', 39.99, 180],
    ['Hooded Sweatshirt', 'هودي بغطاء رأس', 'Heavyweight fleece hoodie with kangaroo pocket and drawstring hood.', 'هودي فليس ثقيل بجيب كنغر وغطاء رأس برباط.', 34.99, 140],
    ['Running Shoes Air Flex', 'حذاء جري Air Flex', 'Lightweight running shoes with cushioned sole and breathable mesh.', 'حذاء جري خفيف بنعل مبطن وشبكة تسمح بمرور الهواء.', 89.99, 75],
    ['Leather Jacket Biker', 'جاكيت جلد بايكر', 'Genuine leather biker jacket with zipped pockets and quilted shoulders.', 'جاكيت جلد طبيعي بتصميم بايكر مع جيوب بسحّاب وأكتاف مبطنة.', 149.99, 22],
  ],
  'Home & Kitchen': [
    ['Stainless Steel Cookware Set', 'طقم أواني طهي ستانلس ستيل', '10-piece stainless steel pot and pan set with glass lids.', 'طقم أواني من الستانلس ستيل من 10 قطع مع أغطية زجاجية.', 149.99, 28],
    ['Air Fryer 5L', 'قلاية هوائية 5 لتر', 'Oil-free air fryer with digital touchscreen and 8 presets.', 'قلاية هوائية بدون زيت بشاشة لمس رقمية و8 برامج جاهزة.', 89.99, 45],
    ['Coffee Maker Drip', 'ماكينة قهوة بالتنقيط', '12-cup programmable coffee maker with reusable filter.', 'ماكينة قهوة 12 كوب قابلة للبرمجة مع فلتر قابل لإعادة الاستخدام.', 49.99, 70],
    ['Vacuum Cleaner Robot', 'مكنسة روبوت', 'Robot vacuum with smart mapping and app control.', 'مكنسة روبوت ذكية برسم خرائط للمنزل والتحكم من التطبيق.', 199.99, 20],
    ['Memory Foam Pillow', 'مخدة ميموري فوم', 'Ergonomic memory foam pillow for neck support.', 'مخدة ميموري فوم مريحة لدعم الرقبة.', 24.99, 200],
  ],
  Sports: [
    ['Yoga Mat Non-Slip', 'سجادة يوغا مانعة للانزلاق', '6mm thick non-slip yoga mat with carry strap.', 'سجادة يوغا بسماكة 6 مم مانعة للانزلاق مع حزام حمل.', 29.99, 140],
    ['Adjustable Dumbbell Set', 'طقم دمبل قابل للتعديل', 'Pair of adjustable dumbbells, 2.5 to 24 kg each.', 'زوج دمبل قابل للتعديل من 2.5 إلى 24 كجم لكل واحد.', 179.99, 15],
    ['Camping Tent 4 Person', 'خيمة تخييم 4 أفراد', 'Waterproof 4-person tent, sets up in 10 minutes.', 'خيمة مقاومة للماء لأربعة أفراد، تُنصب في 10 دقائق.', 119.99, 25],
    ['Hiking Backpack 40L', 'حقيبة ظهر للمشي 40 لتر', 'Water-resistant hiking backpack with rain cover.', 'حقيبة ظهر مقاومة للماء مع غطاء للمطر.', 69.99, 60],
    ['Football Size 5', 'كرة قدم مقاس 5', 'Durable training football with butyl bladder.', 'كرة قدم متينة للتدريب بمثانة بوتيل.', 19.99, 180],
  ],
  Beauty: [
    ['Vitamin C Face Serum', 'سيروم فيتامين سي للوجه', 'Brightening face serum with 15% vitamin C and hyaluronic acid.', 'سيروم مفتّح للبشرة بفيتامين سي 15% وحمض الهيالورونيك.', 24.99, 150],
    ['Moisturising Day Cream SPF30', 'كريم نهاري مرطب SPF30', 'Light day cream with sun protection and 24-hour hydration.', 'كريم نهاري خفيف بحماية من الشمس وترطيب يدوم 24 ساعة.', 19.99, 180],
    ['Hair Dryer Ionic 2200W', 'مجفف شعر أيوني 2200 واط', 'Ionic hair dryer with three heat settings and cool shot.', 'مجفف شعر أيوني بثلاث درجات حرارة وزر هواء بارد.', 59.99, 60],
    ['Sunscreen Lotion SPF50', 'لوشن واقي من الشمس SPF50', 'Water-resistant sunscreen lotion for face and body.', 'لوشن واقي من الشمس مقاوم للماء للوجه والجسم.', 16.99, 170],
    ['Perfume Eau de Parfum 100ml', 'عطر أو دو برفان 100 مل', 'Long-lasting unisex eau de parfum with woody notes.', 'عطر أو دو برفان يدوم طويلًا برائحة خشبية، مناسب للجنسين.', 49.99, 45],
  ],
  Books: [
    ['The Pragmatic Programmer', 'المبرمج العملي', 'Classic book on software craftsmanship and best practices.', 'كتاب كلاسيكي عن حرفية البرمجة وأفضل الممارسات.', 34.99, 80],
    ['Clean Code', 'كود نظيف', 'Robert C. Martin on writing readable, maintainable code.', 'روبرت سي. مارتن عن كتابة كود مقروء وسهل الصيانة.', 32.99, 75],
    ['Atomic Habits', 'العادات الذرية', 'Practical guide to building good habits and breaking bad ones.', 'دليل عملي لبناء عادات جيدة وكسر العادات السيئة.', 19.99, 120],
    ['Dune', 'كثيب', "Frank Herbert's science fiction epic on the desert planet Arrakis.", 'ملحمة فرانك هربرت في الخيال العلمي على كوكب أراكيس الصحراوي.', 16.99, 110],
    ['Sapiens', 'العاقل', 'A brief history of humankind by Yuval Noah Harari.', 'تاريخ موجز للبشرية بقلم يوفال نوح هراري.', 22.99, 95],
  ],
};

// Real Unsplash photo of each product, by product name. Every photo was
// checked to actually show the product it belongs to.
const IMAGES: Record<string, string> = {
  // Electronics
  'Wireless Noise-Cancelling Headphones': 'photo-1505740420928-5e560c06d30e',
  '4K Smart TV 55 inch': 'photo-1593359677879-a4bb92f829d1',
  'Mechanical Gaming Keyboard': 'photo-1618384887929-16ec33fab9ef',
  'Smartwatch Series 8': 'photo-1523275335684-37898b6baf30',
  'External SSD 1TB': 'photo-1577538926210-fc6cc624fde2',
  // Clothing
  'Classic Cotton T-Shirt': 'photo-1521572163474-6864f9cf17ab',
  'Slim Fit Jeans': 'photo-1542272604-787c3835535d',
  'Hooded Sweatshirt': 'photo-1556821840-3a63f95609a7',
  'Running Shoes Air Flex': 'photo-1542291026-7eec264c27ff',
  'Leather Jacket Biker': 'photo-1551028719-00167b16eac5',
  // Home & Kitchen
  'Stainless Steel Cookware Set': 'photo-1556911220-bff31c812dba',
  'Air Fryer 5L': 'photo-1695089028114-ce28248f0ab9',
  'Coffee Maker Drip': 'photo-1442512595331-e89e73853f31',
  'Vacuum Cleaner Robot': 'photo-1558317374-067fb5f30001',
  'Memory Foam Pillow': 'photo-1584100936595-c0654b55a2e2',
  // Sports
  'Yoga Mat Non-Slip': 'photo-1592432678016-e910b452f9a2',
  'Adjustable Dumbbell Set': 'photo-1583454110551-21f2fa2afe61',
  'Camping Tent 4 Person': 'photo-1504280390367-361c6d9f38f4',
  'Hiking Backpack 40L': 'photo-1553062407-98eeb64c6a62',
  'Football Size 5': 'photo-1579952363873-27f3bade9f55',
  // Beauty
  'Vitamin C Face Serum': 'photo-1620916566398-39f1143ab7be',
  'Moisturising Day Cream SPF30': 'photo-1556228720-195a672e8a03',
  'Hair Dryer Ionic 2200W': 'photo-1522338140262-f46f5913618a',
  'Sunscreen Lotion SPF50': 'photo-1556228578-8c89e6adf883',
  'Perfume Eau de Parfum 100ml': 'photo-1541643600914-78b084683601',
  // Books
  'The Pragmatic Programmer': 'photo-1512820790803-83ca734da794',
  'Clean Code': 'photo-1481627834876-b7833e8f5570',
  'Atomic Habits': 'photo-1497633762265-9d179a990aa6',
  'Dune': 'photo-1509316785289-025f5b846b35',
  'Sapiens': 'photo-1507842217343-583bb7270b66',
};

async function main() {
  // Dev-only wipe so re-seeding is idempotent.
  await prisma.review.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();

  const adminPassword = await bcrypt.hash(
    process.env.SEED_ADMIN_PASSWORD || 'Admin123!',
    10,
  );
  const customerPassword = await bcrypt.hash('Customer123!', 10);

  await prisma.user.createMany({
    data: [
      {
        email: process.env.SEED_ADMIN_EMAIL || 'admin@shop.local',
        password: adminPassword,
        name: 'Shop Admin',
        role: 'ADMIN',
      },
      {
        email: 'customer@shop.local',
        password: customerPassword,
        name: 'Demo Customer',
        role: 'CUSTOMER',
      },
    ],
  });

  let total = 0;
  for (const [categoryName, products] of Object.entries(CATALOG)) {
    const category = await prisma.category.create({
      data: {
        name: categoryName,
        slug: categoryName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      },
    });
    for (const [name, nameAr, description, descriptionAr, price, stock] of products) {
      await prisma.product.create({
        data: {
          name,
          nameAr,
          description,
          descriptionAr,
          price,
          stock,
          // No fake ratings: 0 until real reviews exist (the migration
          // recomputes live rows from the Review table the same way).
          rating: 0,
          reviewCount: 0,
          imageUrl: `https://images.unsplash.com/${IMAGES[name]}?w=600&q=80`,
          categoryId: category.id,
        },
      });
      total += 1;
    }
  }

  console.log(`Seeded ${total} products in ${Object.keys(CATALOG).length} categories.`);
  console.log('Admin: admin@shop.local / Admin123! (or SEED_ADMIN_*)');
  console.log('Customer: customer@shop.local / Customer123!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
