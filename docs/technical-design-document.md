# PURGATORY — Technical Design Document

**App:** `monokrom-ecommerce` (PURGATORY Apparel Lab — "Falling Flames")
**Version:** 2 (capstone line, branch `e_commerce_capstone_purgatoryv2`)
**Locale / currency:** en-US UI, Philippine Peso (PHP), Iloilo City, Philippines
**Doc status:** As-built reference for demo, handoff, and future work.

---

## 1. Purpose & Scope

PURGATORY is a single-brand streetwear storefront with two fully separated surfaces:

1. **Public customer storefront** — browse, virtual try-on, cart, Stripe checkout, order history, tracking.
2. **Isolated operator (admin) portal** — inventory, orders/fulfillment, logistics, promotions, analytics — reached through a disguised, session-guarded route.

The product differentiator is an **AI Virtual Try-On (VTO)** fitting-room built on the Genlook API, plus a **two-layer discount engine** (category-aware flash sale + coupon codes) and a **simulated live-courier tracking** experience modeled after Shopee/SHEIN.

---

## 2. Technology Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | React 18 + Vite 6 | SPA, `type: module`, route-level code-splitting via `React.lazy` |
| Routing | react-router-dom 6 | `BrowserRouter`, nested layouts, `Suspense` skeletons |
| Styling | Tailwind CSS 3 + PostCSS/Autoprefixer | Design tokens in `tailwind.config.js`; **palette overridden with hardcoded hex** (see §11) |
| Icons | `@phosphor-icons/react` only | Project rule: never `lucide` |
| Charts | recharts | Admin analytics |
| Excel export | write-excel-file | Admin order/inventory export |
| Auth / DB / Storage | Supabase (`@supabase/supabase-js`) | Customer accounts, product/order persistence, Storage for VTO |
| Payments | Stripe (test mode) via `@stripe/stripe-js` + `@stripe/react-stripe-js` | PaymentIntent + Refund through Vercel serverless functions |
| Email | Resend API | 6-digit verification codes |
| Try-On | `@genlook/api` | Called inside a Supabase Edge Function |
| Hosting | Vercel | SPA rewrite + `/api` serverless functions |

**Key files:** `src/App.jsx` (routes/layouts), `src/context/StoreContext.jsx` (all commerce state), `src/context/AuthContext.jsx`, `src/lib/*` (pricing, supabase, stripe, emailService, tracking, cache, rateLimiter, sizeSkewEngine, exportUtils), `api/*` (serverless), `supabase/functions/try-on/index.ts`.

---

## 3. System Architecture

```
Browser (React SPA, Vite)
  ├── StoreProvider + AuthProvider  ── in-memory state, mirrored to localStorage
  ├── Supabase client ──────────────► Supabase: auth, products/orders tables, Storage
  ├── Stripe Elements ──► /api/create-payment-intent ──► Stripe API (sk_test_)
  ├── Admin refund ─────► /api/refund-payment-intent ─► Stripe API (sk_test_)
  ├── Email verify ─────► Resend API (dev proxied via /api/resend/emails)
  └── Virtual Try-On ───► Supabase Edge Function /try-on ─► Genlook API ─► Storage URL
                                   ▲
Vercel: serves dist/ (SPA rewrite) + api/ serverless functions
```

- **Client-first data model.** The storefront treats `localStorage` as the primary working store and reconciles with Supabase on load. This keeps the demo fully functional offline and fast, at the cost of per-browser state (see §5, §15).
- **Serverless is thin.** The only trusted server code is the two Stripe functions (they hold `STRIPE_SECRET_KEY`) and the Supabase Edge Function (holds the Genlook key). No secret ships to the browser.
- **SPA rewrite.** `vercel.json` rewrites everything except `/api/*` to `/index.html` so client routes deep-link correctly.

---

## 4. Data Model

### 4.1 Product
```
id, name, slug, category ('Tops'|'Bottoms'|'Outerwear'|'Footwear'),
price (current selling price),
compare_at_price (original; > price ⇒ product-level sale),
original_base_price (base anchor for restoring after sale),
description, material, fit_note, care,
images[] (front = images[0]; VTO uses front only),
on_sale (bool), sale_ends_at (epoch ms), discount_percent,
variants[] (see below)
```
### 4.2 Variant (color × size SKU)
```
id, product_id, color_name, color_hex, size, stock_count
```
Sold-out is computed: a product is "fully sold out" when no variant has `stock_count > 0`.

### 4.3 Order
```
id (ORD-YYYY-NNNN), user_id?, customer_name, customer_email,
shipping_address, city, payment_method (e.g. GCASH/COD/Card),
payment_status, total_amount, coupon_code?, discount_amount?,
stripe_payment_intent_id?, status (pending→processing→shipped→out_for_delivery→delivered | refunded),
created_at, items[] (snapshot: product_id, product_name, category, color_name, size, quantity, unit_price)
```
Order line items are a **price snapshot** captured at checkout (they do not re-read product prices later).

### 4.4 Coupon / Promo
```
{ code, discountPercent, label, (category — planned, see §16) }
```
Source of truth: `DEFAULT_PROMO_CODES` in `src/lib/pricing.js` (currently **empty** — all demo vouchers removed). Admin-created coupons live only in the persisted `purgatory_coupons` list.

### 4.5 Storewide Sale Config
```
{ active, percentage (10–90), categoryTarget ('All'|category), bannerText }
```
Persisted under `purgatory_sale_config`; default `active: false`.

### 4.6 Schema location
`supabase/schema.sql` defines tables + seed products (seed sets `compare_at_price = NULL`, i.e. products ship un-discounted). `scripts/generate_schema.cjs` and `scripts/generate-seed.js` regenerate SQL from JSON.

---

## 5. State Management & Persistence

`StoreContext.jsx` is the single commerce brain. It owns: products, orders, cart, coupons, saleConfig, appliedCoupon, current user role, and all actions (add-to-cart, checkout, refund, admin edits).

**Persistence keys (localStorage):**
| Key | Contents |
|---|---|
| `purgatory_products` | Full product list incl. admin sale overrides |
| `purgatory_products_version` | Version gate (current `v6_broken_size_run_seeds`); mismatch ⇒ re-seed from `initialData` |
| `purgatory_stock_overrides` | Per-variant stock edits |
| `purgatory_orders` | Order history |
| `purgatory_coupons` | Coupon registry |
| `purgatory_sale_config` | Storewide sale |
| `purgatory_current_user`, `purgatory_role`, `purgatory_customer_accounts` | Auth/role |
| per-user cart & applied-coupon keys | via `getCartStorageKey` / `getCouponStorageKey` |

**Cross-tab sync:** a `storage` event listener (`handleStorageSync`) propagates products/sale/coupons/orders between tabs.

**One-time migrations (run at provider init, before React state, flag-guarded):**
- `purgatory_coupons_reset_v2` → purges cached demo vouchers.
- `purgatory_sales_reset_v1` → strips leftover product-level sale fields (restores `price` to base, nulls `compare_at_price`/`sale_ends_at`, clears `on_sale`) and removes `purgatory_sale_config`.

These exist because **cache wins over code**: editing `DEFAULT_PROMO_CODES` or seed prices alone does not affect browsers that already loaded the app.

**Gotcha:** cart line items bake `isOnSale` and unit price at add-to-cart time and are **not** recomputed on load. After stripping sales, existing carts must be emptied/re-added.

---

## 6. Pricing & Discount Engine (`src/lib/pricing.js`)

Two independent systems — a change to one never touches the other.

**`calculateEffectiveProductPrice(product, saleConfig)`** returns `{ currentPrice, originalPrice, isOnSale, discountPercent, saleEndsAt }`:
1. Product-level markdown: `compare_at_price > price` (and timer not expired).
2. Storewide/category sale: if `saleConfig.active`, matches `categoryTarget` against `product.category`, clamps 10–90%.
3. **No stacking** — the single better discount wins (lower price).
4. `isOnSale` only when discount ≥ 5%.

**Coupons:** `validateCoupon(code, coupons)` normalizes `code.trim().toUpperCase()`, clamps 10–90%. `couponDiscountAmount` in StoreContext sums only **non-sale** cart items and applies the coupon percent to that eligible subtotal.

**Coupon rule (order matters in `applyCouponCode`):** invalid code ⇒ "Invalid or expired promotional code." Only if a coupon matched AND every cart item is on sale ⇒ "Items already on sale cannot use a coupon (1 discount per item max)." So that on-sale message is itself proof a coupon matched.

---

## 7. Checkout & Payment Flow

1. Shopper opens **CartDrawer** → **Proceed to Checkout** → `CheckoutPage`.
2. Checkout calls `POST /api/create-payment-intent` with `{ amount, currency:'php', customerEmail, orderMeta }`.
   - Server validates `STRIPE_SECRET_KEY` starts with `sk_test_`, enforces **minimum PHP 50.00** (`amountInCentavos >= 5000`), creates a PaymentIntent with `automatic_payment_methods`, returns `{ clientSecret, paymentIntentId }`.
3. Stripe Elements confirms the payment client-side (test cards only).
4. On success, StoreContext creates the order, **decrements variant stock** in state + `purgatory_stock_overrides` + broadcast, persists the order, and routes to `/receipt/:orderId`.
5. Confirmation email dispatched via Resend.

**Refund & restock (admin):** `AdminOrdersTab` opens a styled confirmation modal (no native `confirm()`), then `refundOrder(id)` calls `POST /api/refund-payment-intent` (full refund of `paymentIntentId`), flips order to `refunded`, and **restores variant stock**.

---

## 8. Virtual Try-On (VTO)

- Entry point: **per-product** drawer `VirtualTryOnDrawer.jsx` opened from `ProductDetailPage` (no standalone route).
- Flow: shopper uploads a front-facing photo → client gate `checkPersonResolution` enforces **≥ 400×500px** → SPA calls Supabase Edge Function `/try-on` → `client.tryOn.createSync` (Genlook) with garment = `product.images[0]` (front only, so back prints never render).
- **Response contract (critical):** Genlook returns the image under **`resultImageUrl`**, not `imageUrl`. Edge function normalizes `result.imageUrl = raw?.resultImageUrl ?? raw?.imageUrl ?? null`; the drawer extracts `data?.result?.imageUrl ?? data?.result?.raw?.resultImageUrl ?? null`.
- **Caching:** `LS_KEY_PERSON` (`vto:personImageId`) + per-(person,product) result key. Uploading a new photo **must** clear the stale id + result cache (else guards short-circuit on a dead id). Mock ids are prefixed `mock-person-` and ignored when `USE_MOCK_MODE` is off.
- **Disclosure UI:** full-width ink bar at the frame foot ("Virtual try-on · front fit preview" / "Actual fit may vary"); the result `<img>` uses `origin-top scale-[1.08]` to crop Genlook's burned-in "AI Modified" stamp behind the bar.
- **Output geometry caveat:** Genlook re-crops/re-zooms, so an original and its render can differ in aspect ratio. The landing-page Before/After demo normalizes both files to identical dimensions (see §12).

**Landing showcase:** a draggable before/after **comparison slider** (base = after/garment, top = before clipped via `clipPath: inset(0 N% 0 0)`, handle `role="slider"`, keyboard + pointer drag, `touch-none`). Handle starts near the right (`comparePos` initial 95) inside an `aspect-[4/5]` frame. Assets are committed static files in `public/vto/` (`landing-before.jpg`, `landing-after.jpg`) rather than hotlinked vendor URLs.

---

## 9. Logistics & Tracking (`src/lib/tracking.js`)

- 5-stage ladder: `pending → processing → shipped → out_for_delivery → delivered` (+ `refunded`).
- `getOrderTrackingMeta(order)` derives a **deterministic** courier + tracking number from the order id hash (stable across reloads) and builds a reverse-chronological milestone timeline with PH courier flavor (J&T, Flash, NinjaVan) and per-status hub copy.
- Customer view: `ConsignmentTrackingModal`. Admin view: `AdminLogisticsTab` + manual stage advance in `AdminOrdersTab`.

---

## 10. Auth, Accounts & Admin Security

- **Customer auth:** Supabase-backed accounts with email verification via Resend (6-digit code, 15-min validity). Registration rate-limited (`src/lib/rateLimiter.js`). Sandbox fallback relays the code to the account-owner email when the Resend domain isn't verified.
- **Routes:** `/login` `/signin`, `/register` `/signup`, `/orders` (account history).
- **Admin isolation (security-by-obscurity + gate):**
  - `/admin` is a **honeypot → 404**. Real entry is **`/ops-portal`** → `AdminSecurityGate` (passcode) → `ProtectedAdminRoute` session guard → `AdminPortalLayout` → `/ops-portal/dashboard`.
  - Admin code is lazy-loaded → **zero admin overhead** for shoppers.
  - Role persisted in `purgatory_role`.

---

## 11. Design System

Two hardcoded palettes (Tailwind theme tokens do **not** match spec, so hex values are used directly).

**Storefront editorial palette:** canvas `#F5F3EE`, surface/frame `#EBE8E1`, ink `#1A1918`, metadata `#6E6A63`, hairline `#D6D2C9`; chip paper `#FAF9F7` + ink `#1C1C1B` + border `#1C1C1B/15`; SALE red `#C43C30`.

**Admin ledger palette:** page `#F5F3EE`, panel `#EBE8E1`, ink `#1A1918`, meta `#6E6A63`, line `#D6D2C9`, danger `#9E3328`, live/sale `#2D5A3C`, ochre accent `#9A6715`.

**Geometry & copy rules:**
- `rounded-none` for sections/grids/frames/buttons/bands; **exception:** small floating/inline chips that sit on or beside a rounded container use `rounded-tight` (e.g. ProductCard countdown chip, ProductDetailPage "Ends in" chip) — match the container's radius family.
- No drop shadows, no gradients, no glassmorphism, no emojis, no fake terminal slashes, no generic AI marketing copy.
- Phosphor icons only. Prices & countdown digits use `tabular-nums`. Promo labels render only when a real discount exists.
- Corner ribbons (SALE / Sold Out) are rotated strips **inside** the `overflow-hidden` image link; sizing is done by band geometry, never by escaping the clip.

**Admin alignment note:** `AdminDashboardPage` wraps content in `style={{ zoom: 1.1 }}`; elements outside it (e.g. the low-stock banner in `AdminPortalLayout`) must carry the same zoom to align edge-to-edge.

---

## 12. Route Map

| Path | Surface | Component |
|---|---|---|
| `/` | Customer | LandingPage |
| `/catalogue` | Customer | CataloguePage (sold-out items sorted last) |
| `/product/:slug` | Customer | ProductDetailPage (VTO drawer, size chart) |
| `/checkout` | Customer | CheckoutPage (Stripe) |
| `/receipt/:orderId` | Customer | ReceiptPage |
| `/orders` | Customer | AccountOrdersPage |
| `/login` `/signin` | Customer | LoginPage |
| `/register` `/signup` | Customer | RegisterPage |
| `/admin` | — | NotFoundPage (honeypot) |
| `/ops-portal` | Admin | AdminSecurityGate |
| `/ops-portal/dashboard` | Admin | AdminDashboardPage (Overview / Inventory / Orders / Logistics / Promotions tabs) |
| `*` | — | NotFoundPage |

---

## 13. Deployment & Environment

**Platform:** Vercel. Production branch must be `e_commerce_capstone_purgatoryv2` (Settings → Git → Production Branch). `main` is intentionally **frozen at v1** and must not receive v2 commits. After pushing, trigger a fresh deploy (a stale build keeps serving old code).

**Required environment variables:**
| Variable | Used by | Notes |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Supabase client | public |
| `STRIPE_SECRET_KEY` | serverless only | **test mode** `sk_test_…`; never exposed to client |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Stripe Elements | public |
| `VITE_RESEND_API_KEY`, `VITE_RESEND_FROM` | email verification | dev proxies via `/api/resend/emails` |
| Genlook key | Edge Function secret | set via Supabase, not the SPA |

**Local dev:** `npm run dev` (Vite). Beware multiple dev servers on different ports (e.g. :3000 vs :3001) both watching the same files — verify which one the browser is on before concluding a change "didn't apply."

---

## 14. Security Considerations & Known Limitations

- **Test-mode payments only.** Both Stripe functions hard-require `sk_test_`; production keys are rejected. No webhook verification — order success is client-driven (acceptable for a demo; a real build needs Stripe webhooks + server-side order creation).
- **Client-authoritative commerce.** Prices, stock, coupons, and discounts live in `localStorage` and can be tampered with. Server does not re-validate cart totals. Fine for demo; production must recompute on the server.
- **Secrets are correctly server-side** (Stripe key in functions, Genlook key in Edge Function). `VITE_*` keys are public by design.
- **Admin gate is obscurity + a client passcode**, not a real backend auth boundary. Anyone with the URL can reach the gate; treat the portal as non-hardened.
- **Resend sandbox** can only email the verified owner address unless a custom domain is verified (relay fallback handles this).
- **VTO cost/latency:** each render consumes Genlook credits; results are cached to avoid re-spending.

---

## 15. Demo Playbook

### 15.1 Pre-demo checklist (do once, ~5 min before)
1. On `localhost:3001` (or the deployed URL), open DevTools → Application → Local Storage and confirm the reset flags ran: `purgatory_coupons_reset_v2` and `purgatory_sales_reset_v1` present. If a stale cart exists, **empty the cart** so `isOnSale` recomputes.
2. Confirm a clean slate: no fake vouchers in the cart drawer, no phantom SALE ribbons.
3. Have ready: a **test card** (Stripe docs `4242 4242 4242 4242`, any future expiry, any CVC), a **front-facing portrait photo ≥ 400×500px** for VTO, and the **admin passcode** for `/ops-portal`.
4. Open two browser windows side by side: **customer** (storefront) and **admin** (`/ops-portal/dashboard`). This lets you show cause→effect live.
5. Kill extra dev servers so only one is live.

### 15.2 Buyer / Customer POV script (the shopper journey)
Tell it as a story: *"This is what a first-time customer experiences."*
1. **Landing** — scroll the editorial hero → collection grid → **pause on the VTO Before/After slider**: drag the handle from right to left to reveal the garment on the same person. Narrate "see the fit before it ships."
2. **Catalogue** — hover a card (image crossfade front→back), point out SALE / Sold Out ribbons and the countdown chip; note sold-out items sink to the bottom.
3. **Product detail** — open a piece; show price/savings, size selector, **Size Chart** modal, then **open the VTO drawer**: upload the portrait → render → the fitting-room stage + disclosure bar. This is the headline feature — give it the most airtime.
4. **Cart** — add to cart, open **CartDrawer**, show quantity/size editing and the promo-code field (mention you can add real coupons in Admin).
5. **Checkout** — proceed, fill shipping, pay with the test card; show the PaymentIntent flow resolving.
6. **Receipt + Orders** — land on `/receipt/:orderId`, then `/orders`; open **Consignment Tracking** to show the live-courier timeline.
7. *(Optional)* **Register** — show the Resend verification code step (mention the sandbox relay if demoing to a non-owner email).

### 15.3 Operator / Admin POV script (the back office)
Switch windows: *"Now the same order from the owner's side."*
1. **Security gate** — show `/admin` 404s (honeypot), then go to `/ops-portal`, enter passcode. Emphasize admin code is lazy-loaded and invisible to shoppers.
2. **Overview** — walk the KPI strip + charts (recharts); point out the **LOW STOCK** ledger banner and any **size-skew** flags.
3. **Orders** — find the order the customer just placed; expand it to show line-item snapshot + ship-to; advance status (Mark Processing → In Transit → …). Then demo **Refund & Restock** — show the styled modal and confirm stock returns to inventory.
4. **Inventory** — add/edit a product, adjust variant stock, upload an image (note the inline validation messages).
5. **Logistics** — show courier assignment / tracking meta for an order.
6. **Promotions** — create a real coupon (code + %), show it appear in the customer CartDrawer instantly (cross-tab sync). Optionally configure a category flash sale. This closes the loop: *admin action → customer sees it.*

### 15.4 Demo tips & common traps
- **Show the loop, not just screens.** The strongest moment is: create a coupon in Admin → switch to the customer cart → apply it. Cross-tab sync makes this feel real.
- **If a discount/voucher "won't go away,"** it's the localStorage cache — clear it or re-trigger the reset; the code seed is already empty.
- **VTO failures** are usually (a) photo below 400×500px, (b) a stale person id after changing photos, or (c) the `resultImageUrl` mapping — all handled, but worth mentioning as "we validate before spending credits."
- **Payments are test-mode** — say so explicitly so nobody thinks real money moved.
- **Don't rely on native dialogs** — the refund flow is now an in-app modal; a few admin `alert()`s still exist (image/coupon validation) and can be converted if you want a fully custom feel.
- **Narrate the two-POV contrast** deliberately: shopper sees a clean editorial brand; operator sees a dense ledger console. Same data, two designs.
- **Timing:** pre-render one VTO result before the live demo (it can take a couple seconds + credits) so the "wow" doesn't stall.

---

## 16. Planned / Open Items
- **Category-scoped coupons** — feasible with no schema change (cart items already carry `category`); needs a `category` field on coupons, `validateCoupon` pass-through, an eligibility filter in `couponDiscountAmount`, and a category selector in the admin coupon form. Decide semantics: (A) discount only matching items, or (B) reject mixed carts.
- Convert remaining admin `alert()` calls to styled modals/inline messages.
- Optional: compress the oversized landing `before` image (above-the-fold asset).
- Production hardening: Stripe webhooks + server-side order/price validation; real admin auth boundary.

---

## 17. Appendix — Key File Map
```
src/App.jsx                         routes, layouts, lazy loading, skeletons
src/context/StoreContext.jsx        commerce state, cart, checkout, coupons, admin actions, migrations
src/context/AuthContext.jsx         customer auth/session
src/lib/pricing.js                  discount engine, coupons, currency/countdown formatting
src/lib/supabase.js                 Supabase client + image URL resolution
src/lib/stripe.js                   Stripe client setup
src/lib/emailService.js             Resend verification emails
src/lib/tracking.js                 deterministic courier/tracking timeline
src/lib/rateLimiter.js              registration throttling
src/lib/sizeSkewEngine.js           broken size-run detection (admin)
src/lib/cache.js, exportUtils.js    app cache + Excel/CSV export
api/create-payment-intent.js        Stripe PaymentIntent (serverless)
api/refund-payment-intent.js        Stripe Refund (serverless)
supabase/functions/try-on/index.ts  Genlook VTO edge function
supabase/schema.sql                 tables + seed products
src/components/ProductCard.jsx      catalogue card, corner ribbons, countdown chip
src/components/VirtualTryOnDrawer.jsx  fitting-room drawer
src/components/CartDrawer.jsx       cart + promo/vouchers
src/components/admin/*              portal layout, tabs, protected route
src/pages/*                         storefront + admin pages
public/vto/                         landing before/after assets
```
