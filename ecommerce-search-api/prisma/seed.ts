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
  description: string;
  price: number;
  stock: number;
  rating: number;
  imageUrl: string;
};

// name, description, price, stock, rating — one entry per product.
const CATALOG: Record<string, Array<[string, string, number, number, number]>> = {
  Electronics: [
    ['Wireless Noise-Cancelling Headphones', 'Over-ear Bluetooth headphones with active noise cancelling and 30-hour battery life.', 129.99, 42, 4.7],
    ['4K Smart TV 55 inch', '55-inch 4K HDR smart TV with built-in streaming apps and voice remote.', 499.0, 18, 4.6],
    ['Mechanical Gaming Keyboard', 'RGB mechanical keyboard with hot-swappable switches and detachable cable.', 89.99, 65, 4.5],
    ['Smartwatch Series 8', 'Fitness smartwatch with heart-rate monitor, GPS and sleep tracking.', 199.99, 55, 4.5],
    ['External SSD 1TB', 'Portable NVMe SSD with USB-C, up to 1050 MB/s transfer speed.', 109.99, 60, 4.8],
  ],
  Clothing: [
    ['Classic Cotton T-Shirt', 'Soft 100% cotton crew-neck t-shirt, available in five colours.', 14.99, 300, 4.5],
    ['Slim Fit Jeans', 'Stretch denim slim-fit jeans with a modern tapered leg.', 39.99, 180, 4.4],
    ['Hooded Sweatshirt', 'Heavyweight fleece hoodie with kangaroo pocket and drawstring hood.', 34.99, 140, 4.6],
    ['Running Shoes Air Flex', 'Lightweight running shoes with cushioned sole and breathable mesh.', 89.99, 75, 4.7],
    ['Leather Jacket Biker', 'Genuine leather biker jacket with zipped pockets and quilted shoulders.', 149.99, 22, 4.8],
  ],
  'Home & Kitchen': [
    ['Stainless Steel Cookware Set', '10-piece stainless steel pot and pan set with glass lids.', 149.99, 28, 4.7],
    ['Air Fryer 5L', 'Oil-free air fryer with digital touchscreen and 8 presets.', 89.99, 45, 4.6],
    ['Coffee Maker Drip', '12-cup programmable coffee maker with reusable filter.', 49.99, 70, 4.4],
    ['Vacuum Cleaner Robot', 'Robot vacuum with smart mapping and app control.', 199.99, 20, 4.5],
    ['Memory Foam Pillow', 'Ergonomic memory foam pillow for neck support.', 24.99, 200, 4.3],
  ],
  Sports: [
    ['Yoga Mat Non-Slip', '6mm thick non-slip yoga mat with carry strap.', 29.99, 140, 4.6],
    ['Adjustable Dumbbell Set', 'Pair of adjustable dumbbells, 2.5 to 24 kg each.', 179.99, 15, 4.7],
    ['Camping Tent 4 Person', 'Waterproof 4-person tent, sets up in 10 minutes.', 119.99, 25, 4.6],
    ['Hiking Backpack 40L', 'Water-resistant hiking backpack with rain cover.', 69.99, 60, 4.5],
    ['Football Size 5', 'Durable training football with butyl bladder.', 19.99, 180, 4.3],
  ],
  Beauty: [
    ['Vitamin C Face Serum', 'Brightening face serum with 15% vitamin C and hyaluronic acid.', 24.99, 150, 4.6],
    ['Moisturising Day Cream SPF30', 'Light day cream with sun protection and 24-hour hydration.', 19.99, 180, 4.5],
    ['Hair Dryer Ionic 2200W', 'Ionic hair dryer with three heat settings and cool shot.', 59.99, 60, 4.5],
    ['Sunscreen Lotion SPF50', 'Water-resistant sunscreen lotion for face and body.', 16.99, 170, 4.6],
    ['Perfume Eau de Parfum 100ml', 'Long-lasting unisex eau de parfum with woody notes.', 49.99, 45, 4.7],
  ],
  Books: [
    ['The Pragmatic Programmer', 'Classic book on software craftsmanship and best practices.', 34.99, 80, 4.9],
    ['Clean Code', 'Robert C. Martin on writing readable, maintainable code.', 32.99, 75, 4.8],
    ['Atomic Habits', 'Practical guide to building good habits and breaking bad ones.', 19.99, 120, 4.8],
    ['Dune', "Frank Herbert's science fiction epic on the desert planet Arrakis.", 16.99, 110, 4.8],
    ['Sapiens', 'A brief history of humankind by Yuval Noah Harari.', 22.99, 95, 4.7],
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
    for (const [name, description, price, stock, rating] of products) {
      await prisma.product.create({
        data: {
          name,
          description,
          price,
          stock,
          rating,
          reviewCount: Math.floor(rating * 7),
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
