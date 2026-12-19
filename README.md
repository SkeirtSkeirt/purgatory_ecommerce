# PURGATORY // FALLING FLAMES — E-Commerce Storefront & Operations Console

## Problem & Overview

Independent apparel brands often struggle with fragmented, slow, or overly complex e-commerce tools—forcing teams to juggle separate spreadsheets for inventory, manual chat messages for order updates, and inconsistent admin dashboards that don't match the storefront experience or work reliably on mobile devices.

**PURGATORY (Falling Flames Collection)** solves this with a unified, mobile-responsive **B2C online storefront and real-time operations console** built for Philippine Peso (`PHP`) retail. Customers can browse archival garments, apply single-item or storewide promotions, pay using **Stripe Test Mode**, **GCash**, or **Cash on Delivery**, download PNG receipts, and track order milestones—while administrators manage orders, refunds (synced to Stripe and inventory), stock levels, dispatch stages, analytics, and data exports from one cohesive portal.

---

## Key Features

### Buyer Storefront
- **Catalogue & Search (`/catalogue`):** Category, size, price-sort, and keyword filtering with live cross-tab and cross-device sale updates.
- **Product Detail (`/product/:slug`):** Front/back image gallery, size selector with real-time stock indicators, expandable material/fit/care specs, and flash-sale countdown badges.
- **Per-Account Shopping Bag & Vouchers:** Slide-over cart scoped per logged-in user, automatic duplicate-size merging, and clickable **Available Vouchers** enforcing a strict **one-discount-per-item** rule.
- **Checkout (`/checkout`):** Supports **Stripe Test Mode** (`@stripe/react-stripe-js` `<CardElement />` + `/api/create-payment-intent`), **GCash**, and **Cash on Delivery (COD)**.
- **Receipts & Order Tracking (`/orders`, `/receipt/:id`):** Downloadable 2x Retina PNG receipts, 5-stage delivery tracker, and clean handling for refunded orders.
- **Mobile-Responsive Navigation:** Consistent left off-canvas navigation drawer across both buyer and admin views.

### Admin Operations Portal (`/ops-portal`)
- **Authentication:** Strict email/password login (`VITE_ADMIN_EMAIL` / `VITE_ADMIN_PASSWORD` or Supabase `profiles.role = 'admin'`) with session guard and logout confirmation.
- **Executive Overview (`?tab=overview`):** 4 interactive Recharts visualizations (*Turnover Over Time*, *Sales by Division*, *Order Status Breakdown*, *Variant Inventory Levels*) linked to 3 shared filters (Date Range, Category, Order Status).
- **Orders & Refunds (`?tab=orders`):** Full-row clickable order ledger, mobile card layout, 1-click stage advancement, and instant refunds that restore variant stock and trigger Stripe Test Mode refunds (`/api/refund-payment-intent`).
- **Inventory Matrix (`?tab=inventory`):** Per-size stock steppers, low-stock alerts (`5 or fewer left`), and full **product CRUD** — add, edit, and delete garments through a modal that uploads images from the device.
- **Logistics & Dispatch (`?tab=logistics`):** 5-stage pipeline counters, courier fleet filter (`J&T Express PH`, `Flash Express`, `NinjaVan PH`), and dispatch queue.
- **Promotions & Coupons (`?tab=promotions`):** Storewide/category flash sales (10%–90% OFF), custom voucher code manager, and per-garment markdowns with optional countdown timers (`15m`, `30m`, `1h`, `24h`).
- **Data Export:** 1-click export of filtered order records to **XLSX**, **CSV**, **TSV**, and **XML**.
- **Real-Time Sync:** Bidirectional updates across browser tabs and devices via Supabase Realtime Broadcast, Postgres changes, `BroadcastChannel`, and `localStorage`.

---

## Tech Stack

- **Frontend & Build:** React 18 (`react`, `react-dom`), Vite 6 (`@vitejs/plugin-react`), React Router v6 (`react-router-dom`)
- **Styling & UI:** Tailwind CSS 3 (`postcss`, `autoprefixer`), `clsx`, `tailwind-merge`, Phosphor Icons (`@phosphor-icons/react`), Google Fonts (`Inter`)
- **Charts & Analytics:** Recharts (`recharts`)
- **Database, Auth & Real-Time:** Supabase (`@supabase/supabase-js` — Auth, Postgres, Realtime Broadcast & Postgres Changes), Browser `BroadcastChannel`, `localStorage` / `sessionStorage`
- **Payments (Test Mode):** Stripe (`@stripe/stripe-js`, `@stripe/react-stripe-js`, Stripe PaymentIntents & Refunds API via Vercel `/api` serverless functions and Vite dev middleware)
- **Email Verification:** Confirmation emails are delivered through **Gmail (SMTP)** configured on the project account; no third-party email API (e.g. Resend) is used.
- **Data Export & Receipts:** `write-excel-file` (`.xlsx`), CSV / TSV / XML exporters, HTML5 Canvas (2x Retina PNG receipts)
- **Hosting & Routing:** Vercel (`vercel.json` SPA rewrites + Serverless Functions)

---

## Privacy & Security Notes

- **Server-side trust boundary.** Supabase Row-Level Security (RLS) enforces order ownership (`orders.user_id = auth.uid()`) and admin-only product/order mutations. The role cached on the client is a UI convenience, never an authorization grant.
- **Payments are test-mode and server-keyed.** The Stripe `/api/create-payment-intent` function keeps the secret key server-side, hard-requires a `sk_test_` key, and enforces a minimum PHP 50.00 charge. It does **not** reprice from live stock, so the client-supplied total is trusted — a known demo limitation (see below).
- **No credentials in browser cache.** Customer passwords are stripped before the active profile and registered-accounts lists are written to `localStorage`; only non-sensitive session fields stay cached for a smooth reload.
- **Known demo limitations.** Test-mode payments with no Stripe webhooks; the server trusts the client-supplied cart total (no server-side re-pricing); and non-credential PII (name, address) is mirrored in per-origin `localStorage` to power the client-first, offline-capable sync model.

---

## Local Setup

```bash
# Install dependencies
npm install

# Start development server (http://localhost:3000)
npm run dev

# Build for production
npm run build
```

### Environment Variables (`.env`)

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key

# Optional custom admin login (defaults to admin@purgatory.com / purgatory2026)
VITE_ADMIN_EMAIL=admin@purgatory.com
VITE_ADMIN_PASSWORD=your_admin_password
```

---

## Deployment (Vercel)

1. Push your branch to GitHub and import the repository at [vercel.com/new](https://vercel.com/new).
2. Add the environment variables above under **Project Settings → Environment Variables**.
3. Deploy — `vercel.json` handles SPA routing while keeping `/api/create-payment-intent` and `/api/refund-payment-intent` serverless functions active.
