import React, { Suspense, lazy, useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Outlet } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { StoreProvider } from './context/StoreContext';
import { brandConfig } from './config/brand';
import Header from './components/Header';
import CartDrawer from './components/CartDrawer';
import AccountDrawer from './components/AccountDrawer';

// Lazy-Loaded Storefront Pages (code-split per route; skeleton only appears on slow connections)
const LandingPage = lazy(() => import('./pages/LandingPage'));
const CataloguePage = lazy(() => import('./pages/CataloguePage'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const ReceiptPage = lazy(() => import('./pages/ReceiptPage'));
const AccountOrdersPage = lazy(() => import('./pages/AccountOrdersPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

// Security & Protected Admin Components
import ProtectedAdminRoute from './components/admin/ProtectedAdminRoute';
import AdminPortalLayout from './components/admin/AdminPortalLayout';

// Lazy-Loaded Admin Modules (Ensures 0% overhead for public storefront shoppers)
const AdminSecurityGate = lazy(() => import('./pages/admin/AdminSecurityGate'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));

// Skeleton Loading Fallbacks matching the exact target layouts
function AdminGateSkeleton() {
  return (
    <div className="min-h-screen w-full bg-canvas flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-surface border border-border rounded-card p-6 sm:p-8 space-y-6 animate-pulse">
        <div className="flex flex-col items-center space-y-3">
          <div className="h-8 w-36 bg-border/80 rounded-tight" />
          <div className="h-3 w-48 bg-border/60 rounded-tight" />
        </div>
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="h-3 w-24 bg-border/70 rounded-tight" />
            <div className="h-11 w-full bg-canvas border border-border rounded-input" />
          </div>
          <div className="space-y-2">
            <div className="h-3 w-20 bg-border/70 rounded-tight" />
            <div className="h-11 w-full bg-canvas border border-border rounded-input" />
          </div>
          <div className="h-11 w-full bg-border rounded-tight mt-2" />
        </div>
      </div>
    </div>
  );
}

function AdminDashboardSkeleton() {
  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-pulse">
      {/* Top Operations Banner Skeleton */}
      <div className="flex flex-col md:flex-row md:items-end justify-between pb-6 border-b border-border gap-4">
        <div className="space-y-2">
          <div className="h-7 sm:h-8 w-64 sm:w-80 bg-surface border border-border rounded-tight" />
        </div>
        <div className="h-10 w-36 bg-surface border border-border rounded-tight" />
      </div>

      {/* 4 KPI Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-surface border border-border rounded-card p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 bg-border/80 rounded-tight" />
              <div className="w-7 h-7 bg-canvas border border-border rounded-tight" />
            </div>
            <div className="h-8 w-32 bg-border/80 rounded-tight" />
            <div className="h-3 w-28 bg-border/50 rounded-tight" />
          </div>
        ))}
      </div>

      {/* Charts / Ledger Panels Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Array.from({ length: 2 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-surface border border-border rounded-card p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="h-4 w-44 bg-border/80 rounded-tight" />
              <div className="h-4 w-20 bg-border/60 rounded-tight" />
            </div>
            <div className="h-56 w-full bg-canvas/70 border border-border/60 rounded-tight" />
          </div>
        ))}
      </div>
    </div>
  );
}

// Storefront Skeleton: only renders if route chunk takes >300ms (slow Wi-Fi) or connection reports 2g/slow-2g
function DelayedStorefrontSkeleton({ delayMs = 300 }) {
  const conn = typeof navigator !== 'undefined' ? navigator.connection : null;
  const isKnownSlowNetwork = Boolean(
    conn && (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.saveData)
  );
  const [visible, setVisible] = useState(isKnownSlowNetwork);

  useEffect(() => {
    if (visible) return;
    const timer = setTimeout(() => setVisible(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs, visible]);

  if (!visible) {
    return <div className="min-h-[60vh] bg-canvas" aria-hidden="true" />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8 animate-pulse">
      {/* Page Title & Filter Bar Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between pb-6 border-b border-border gap-4">
        <div className="h-8 w-56 bg-surface border border-border rounded-tight" />
        <div className="h-4 w-36 bg-surface border border-border rounded-tight" />
      </div>

      {/* Product / Content Grid Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div key={idx} className="space-y-3">
            <div className="aspect-square sm:aspect-[4/5] bg-surface border border-border rounded-card" />
            <div className="space-y-2 px-1">
              <div className="h-3.5 w-3/4 bg-surface border border-border rounded-tight" />
              <div className="h-3 w-1/3 bg-border/70 rounded-tight" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Public Customer Layout Wrapper
function CustomerLayout() {
  return (
    <div className="min-h-screen bg-canvas text-primary flex flex-col font-sans selection:bg-primary selection:text-canvas">
      {/* Public Navigation */}
      <Header />

      {/* Cart Drawer Slide-Over */}
      <CartDrawer />

      {/* Client Account Drawer Slide-Over */}
      <AccountDrawer />

      {/* Page Content */}
      <main className="flex-1">
        <Suspense fallback={<DelayedStorefrontSkeleton />}>
          <Outlet />
        </Suspense>
      </main>

      {/* High-Fashion Architectural Footer */}
      <footer className="bg-surface border-t border-border mt-auto print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          {/* Top Row: Brand & Navigation */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-8 border-b border-border">
            <div>
              <Link to="/" className="inline-flex items-center group" aria-label="Purgatory Home">
                <img
                  src={brandConfig.logoName}
                  alt="Purgatory"
                  className="h-8 sm:h-9 w-auto object-contain filter invert transition-opacity duration-200 group-hover:opacity-80"
                />
              </Link>
              <p className="text-xs text-muted mt-2 max-w-sm leading-relaxed">
                {brandConfig.tagline}
              </p>

            </div>

            <div className="flex flex-wrap items-center gap-6 sm:gap-8 text-xs text-muted uppercase tracking-wider font-mono">
              <Link to="/" className="hover:text-primary transition-colors">
                Home
              </Link>
              <Link to="/catalogue" className="hover:text-primary transition-colors">
                Catalogue
              </Link>
              <Link to="/orders" className="hover:text-primary transition-colors">
                Orders
              </Link>
            </div>
          </div>

          {/* Bottom Row: Legal Copyright & Location */}
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-[11px] text-muted font-mono gap-2">
            <p>© 2026 PURGATORY APPAREL LAB — FALLING FLAMES. ALL RIGHTS RESERVED.</p>
            <span className="uppercase tracking-wider">Iloilo City, Philippines</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <StoreProvider>
        <Router>
          <Routes>
            {/* 1. PUBLIC CUSTOMER STOREFRONT ROUTES */}
            <Route element={<CustomerLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/catalogue" element={<CataloguePage />} />
              <Route path="/product/:slug" element={<ProductDetailPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/receipt/:orderId" element={<ReceiptPage />} />
              <Route path="/orders" element={<AccountOrdersPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signin" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/signup" element={<RegisterPage />} />
              {/* Honeypot / Disguised route: standard /admin leads to 404 */}
              <Route path="/admin" element={<NotFoundPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* 2. ISOLATED OPERATOR PORTAL GATEWAY */}
            <Route
              path="/ops-portal"
              element={
                <Suspense fallback={<AdminGateSkeleton />}>
                  <AdminSecurityGate />
                </Suspense>
              }
            />

            {/* 3. PROTECTED OPERATOR CONSOLE (Air-Gapped Layout + Session Guard) */}
            <Route element={<ProtectedAdminRoute />}>
              <Route element={<AdminPortalLayout />}>
                <Route
                  path="/ops-portal/dashboard"
                  element={
                    <Suspense fallback={<AdminDashboardSkeleton />}>
                      <AdminDashboardPage />
                    </Suspense>
                  }
                />
              </Route>
            </Route>
          </Routes>
        </Router>
      </StoreProvider>
    </AuthProvider>
  );
}

export default App;
