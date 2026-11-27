# 🛍️ Modern E-Commerce Platform with Full-Text Search Engine

A production-ready full-stack E-Commerce platform featuring an advanced PostgreSQL Full-Text & Trigram search engine, transactional inventory management, multi-language localization (Arabic / English), and Redis-accelerated caching.

Designed and architected following modern backend and frontend engineering standards.

---

## 🌟 Key Highlights & Engineering Features

- **🚀 Dual-Layer Search Engine:**
  - **Full-Text Search:** Native PostgreSQL `tsvector` + GIN indexing with weighted ranking (`ts_rank`).
  - **Fuzzy / Trigram Search:** `pg_trgm` extension for typo tolerance and similarity matching.
  - Sub-5ms search execution times with Redis caching fallback.
- **🛡️ Enterprise Security & Auth:**
  - Stateless JWT authentication with Role-Based Access Control (**RBAC**): `CUSTOMER` vs `ADMIN`.
  - Passwords hashed using `bcrypt` (salt rounds = 10).
  - NestJS Guards (`JwtAuthGuard`, `RolesGuard`) protecting sensitive endpoints.
- **⚡ ACID Transactions & Stock Control:**
  - Orders executed inside isolated database transactions (`$transaction`) guaranteeing stock deduction consistency.
  - Historical price snapshotting per order item.
- **🌐 Localization & Internationalization (i18n):**
  - Instant client-side language switching (Arabic with RTL support & English).
- **📊 Interactive API Documentation:**
  - Fully documented OpenAPI / Swagger schema at `/api/docs`.

---

## 🏗️ System Architecture

```
                  ┌─────────────────────────────────────────┐
                  │           React + Vite Frontend         │
                  │   (Tailwind-ready CSS, i18n, Context)   │
                  └────────────────────┬────────────────────┘
                                       │ HTTP / REST
                                       ▼
                  ┌─────────────────────────────────────────┐
                  │            NestJS Modular API           │
                  │ (Guards, DTO Validation, Global Module) │
                  └──────┬───────────────────────────┬──────┘
                         │                           │
                         ▼                           ▼
          ┌───────────────────────────┐ ┌───────────────────────────┐
          │     PostgreSQL + Prisma   │ │       Redis (Cache)       │
          │  - Full-Text (tsvector)   │ │  - Search queries cache   │
          │  - pg_trgm similarity     │ │  - In-memory fallback     │
          │  - GIN indexes & Triggers │ └───────────────────────────┘
          └───────────────────────────┘
```

---

## 📁 Repository Structure

```
├── ecommerce-search-api/          # NestJS Backend API
│   ├── prisma/
│   │   ├── schema.prisma          # Database models & relationships
│   │   ├── migrations/            # SQL migrations (tsvector, GIN index, triggers)
│   │   └── seed.ts                # Real Unsplash products seed (30 items, 6 categories)
│   ├── src/
│   │   ├── auth/                  # JWT auth, roles & user management
│   │   ├── search/                # Full-text & Trigram search engine
│   │   ├── products/              # Product catalog & admin CRUD
│   │   ├── cart/                  # User shopping cart & persistence
│   │   ├── orders/                # Transactional order placement
│   │   ├── reviews/               # Product ratings & dynamic average calculation
│   │   └── cache/                 # Redis cache manager with fallback
│   ├── docker-compose.yml         # Postgres 16 & Redis 7 services
│   └── Dockerfile                 # Multi-stage production container build
│
└── ecommerce-search-frontend/     # React 18 + TypeScript + Vite Frontend
    ├── src/
    │   ├── pages/                 # Landing, Home/Search, Product, Cart, Orders, Admin
    │   ├── i18n.ts                # Multilingual translations (Arabic & English)
    │   ├── language.tsx           # Language context provider with RTL/LTR handling
    │   ├── auth.tsx               # Auth context provider & JWT storage
    │   └── api.ts                 # Unified typed API client
    └── vite.config.ts
```

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js (v18+)
- Docker & Docker Compose

### 1. Database & Cache (Docker)
```bash
cd ecommerce-search-api
cp .env.example .env
docker compose up postgres redis -d
```

### 2. Backend Setup
```bash
npm install
npx prisma generate
npx prisma migrate dev
npm run seed
npm run start:dev
```
- API Base URL: `http://localhost:3000`
- Swagger Documentation: `http://localhost:3000/api/docs`

### 3. Frontend Setup
```bash
cd ../ecommerce-search-frontend
cp .env.example .env
npm install
npm run dev
```
- Web Application: `http://localhost:5173`

---

## 🔑 Demo Credentials

| Role | Email | Password |
|---|---|---|
| **Administrator** | `admin@shop.local` | `Admin123!` |
| **Customer** | `customer@shop.local` | `Customer123!` |

---

## 🧪 Testing

```bash
cd ecommerce-search-api
npm test           # Run unit tests (Mocked Prisma)
npm run test:cov   # Test coverage report
npm run build      # Verify production build compilation
```

---

## 👨‍💻 Author
- **GitHub:** [@ezzat462](https://github.com/ezzat462)
- **Role:** Full-Stack / Backend Engineer
