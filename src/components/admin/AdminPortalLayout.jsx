import React, { useState, useEffect } from 'react';
import { Link, useNavigate, Outlet, useSearchParams } from 'react-router-dom';
import {
  List, X, ShieldCheck, SignOut, ArrowSquareOut,
  ChartLineUp, Receipt, Package, Truck, Tag, ArrowCounterClockwise
} from '@phosphor-icons/react';
import { useStore } from '../../context/StoreContext';
import { brandConfig } from '../../config/brand';

export default function AdminPortalLayout() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'overview';

  // Desktop sidebar collapse (expanded vs icon-only) & mobile drawer state
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const {
    orders,
    lowStockVariants,
    saleConfig,
    resetToSeedData
  } = useStore();

  const handleTerminateSession = () => {
    setShowLogoutConfirm(true);
  };

  const confirmAdminLogout = () => {
    setShowLogoutConfirm(false);
    sessionStorage.removeItem('purgatory_ops_session');
    navigate('/ops-portal', { replace: true });
  };

  const handleSelectTab = (tabId) => {
    setSearchParams({ tab: tabId });
    setIsMobileOpen(false);
  };

  // Close mobile drawer on escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const inTransitCount = orders.filter(
    o => o.status === 'shipped' || o.status === 'out_for_delivery'
  ).length;

  const navItems = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <ChartLineUp size={18} weight="bold" />,
      badge: null
    },
    {
      id: 'orders',
      label: 'Consignments & Orders',
      icon: <Receipt size={18} weight="bold" />,
      badge: orders.length,
      badgeColor: 'transparent'
    },
    {
      id: 'inventory',
      label: 'Inventory & Stock Matrix',
      icon: <Package size={18} weight="bold" />,
      badge: lowStockVariants.length > 0 ? `${lowStockVariants.length} Alert` : null,
      badgeColor: '#9E3328'
    },
    {
      id: 'logistics',
      label: 'Logistics & Dispatch Hub',
      icon: <Truck size={18} weight="bold" />,
      badge: inTransitCount > 0 ? `${inTransitCount} Active` : null,
      badgeColor: '#1A1918'
    },
    {
      id: 'promotions',
      label: 'Promotions & Coupons',
      icon: <Tag size={18} weight="bold" />,
      badge: saleConfig.active ? 'Sale Live' : null,
      badgeColor: '#2D5A3C'
    }
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row font-sans selection:bg-[#1A1918] selection:text-[#F5F3EE]" style={{ backgroundColor: '#F5F3EE', color: '#1A1918' }}>
      {/* 1. MOBILE TOP NAVIGATION BAR */}
      <header className="lg:hidden sticky top-0 z-40 backdrop-blur-md border-b px-4 h-16 flex items-center justify-between gap-3" style={{ backgroundColor: 'rgba(245,243,238,0.95)', borderColor: '#D6D2C9', color: '#1A1918' }}>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsMobileOpen(true)}
            className="p-2.5 border bg-transparent hover:bg-[#EBE8E1] active:scale-95 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
            style={{ borderColor: '#D6D2C9', color: '#1A1918' }}
            aria-label="Open navigation menu"
          >
            <List size={20} weight="bold" />
          </button>
          <img
            src={brandConfig.logoName}
            alt="Purgatory"
            className="h-9 w-auto object-contain filter invert"
          />
          <span className="hidden sm:inline text-[11px] font-bold uppercase tracking-wider pl-2.5" style={{ color: '#6E6A63', borderLeft: '1px solid #D6D2C9' }}>
            Atelier Portal
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleTerminateSession}
            className="px-3.5 py-2 min-h-[44px] text-[11px] font-bold uppercase tracking-wider bg-transparent border hover:bg-[#EBE8E1] transition-colors flex items-center gap-1.5 cursor-pointer"
            style={{ borderColor: '#D6D2C9', color: '#1A1918' }}
            title="Logout"
          >
            <SignOut size={15} weight="bold" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* 2. DESKTOP FULL-HEIGHT ARCHITECTURAL SIDEBAR */}
      <aside
        className={`hidden lg:flex flex-col border-r sticky top-0 h-screen z-30 transition-all duration-300 ease-in-out shrink-0 select-none ${
          isCollapsed ? 'w-18' : 'w-64'
        }`}
        style={{ backgroundColor: '#EBE8E1', borderColor: '#D6D2C9', color: '#1A1918' }}
      >
        {/* Sidebar Header: Hamburger Toggle + Brand Identity */}
        <div className="h-16 px-4 border-b flex items-center justify-between gap-3 shrink-0" style={{ borderColor: '#D6D2C9' }}>
          <div className="flex items-center gap-3 min-w-0">
            {/* Hamburger Collapse Button */}
            <button
              type="button"
              onClick={() => setIsCollapsed(prev => !prev)}
              className="p-2 border bg-transparent hover:bg-[#F5F3EE] transition-colors active:scale-95 flex items-center justify-center cursor-pointer shrink-0"
              style={{ borderColor: '#D6D2C9', color: '#1A1918' }}
              title={isCollapsed ? 'Expand Navigation Sidebar' : 'Collapse Sidebar'}
              aria-label="Toggle navigation sidebar"
            >
              <List size={18} weight="bold" />
            </button>

            {!isCollapsed && (
              <Link to="/ops-portal/dashboard" className="flex items-center gap-2 min-w-0 group truncate">
                <img
                  src={brandConfig.logoName}
                  alt="Purgatory"
                  className="h-5 w-auto object-contain filter invert shrink-0 transition-opacity group-hover:opacity-80"
                />
                <span className="text-[11px] font-bold uppercase tracking-wider pl-2.5 truncate" style={{ color: '#6E6A63', borderLeft: '1px solid #D6D2C9' }}>
                  Atelier Ops
                </span>
              </Link>
            )}
          </div>
        </div>

        {/* Sidebar Navigation Items */}
        <div className="flex-1 p-3 flex flex-col justify-between overflow-y-auto space-y-6">
          <div className="space-y-6">
            <div>
              {!isCollapsed && (
                <span className="text-[10px] font-bold uppercase tracking-widest block px-2.5 mb-2.5" style={{ color: '#6E6A63' }}>
                  Core Modules
                </span>
              )}
              <nav className="space-y-0.5">
                {navItems.map(item => {
                  const isActive = currentTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className={`w-full flex items-center text-[11px] uppercase tracking-wider transition-colors group border-l-[3px] ${
                        isCollapsed
                          ? 'justify-center p-2.5 border-l-0'
                          : 'justify-between px-3 py-2.5 text-left'
                      }`}
                      style={{
                        borderLeftColor: isActive && !isCollapsed ? '#1A1918' : 'transparent',
                        backgroundColor: isActive ? '#1A1918' : 'transparent',
                        color: isActive ? '#F5F3EE' : '#6E6A63',
                        fontWeight: isActive ? 700 : 500,
                      }}
                      onMouseEnter={e => { if (!isActive) e.currentTarget.style.backgroundColor = '#F5F3EE'; }}
                      onMouseLeave={e => { if (!isActive) e.currentTarget.style.backgroundColor = 'transparent'; }}
                      title={isCollapsed ? item.label : undefined}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="shrink-0 transition-colors" style={{ color: isActive ? '#F5F3EE' : '#6E6A63' }}>
                          {item.icon}
                        </span>
                        {!isCollapsed && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </div>

                      {!isCollapsed && item.badge !== null && item.badge !== undefined && (
                        <span
                          className="ml-2 px-1.5 py-0.5 text-[10px] font-bold tabular-nums shrink-0 whitespace-nowrap"
                          style={isActive
                            ? { backgroundColor: 'rgba(245,243,238,0.15)', color: '#F5F3EE' }
                            : item.badgeColor === 'transparent'
                              ? { border: '1px solid #D6D2C9', color: '#6E6A63' }
                              : { backgroundColor: item.badgeColor, color: '#F5F3EE' }}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

          </div>

          {/* Logout */}
          <div className="pt-4 border-t shrink-0" style={{ borderColor: '#D6D2C9' }}>
            {!isCollapsed ? (
              <button
                type="button"
                onClick={handleTerminateSession}
                className="w-full py-2 px-3 bg-transparent border text-[11px] font-bold uppercase tracking-wider hover:bg-[#F5F3EE] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                style={{ borderColor: '#D6D2C9', color: '#6E6A63' }}
                title="Logout"
              >
                <SignOut size={14} weight="bold" />
                <span>Logout</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleTerminateSession}
                className="w-full p-2.5 bg-transparent border hover:bg-[#F5F3EE] flex items-center justify-center transition-colors cursor-pointer"
                style={{ borderColor: '#D6D2C9', color: '#6E6A63' }}
                title="Logout"
              >
                <SignOut size={16} weight="bold" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* 3. MOBILE OFF-CANVAS DRAWER */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden font-sans">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-[#0C0C0B]/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileOpen(false)}
          />

          {/* Drawer Pane */}
          <div className="fixed inset-y-0 left-0 w-80 max-w-[85vw] border-r p-5 flex flex-col justify-between z-10 animate-in slide-in-from-left duration-200" style={{ backgroundColor: '#F5F3EE', borderColor: '#D6D2C9', color: '#1A1918' }}>
            <div className="space-y-6">
              {/* Header with Close */}
              <div className="flex items-center justify-between pb-4 border-b" style={{ borderColor: '#D6D2C9' }}>
                <div className="flex items-center gap-2.5">
                  <img
                    src={brandConfig.logoName}
                    alt="Purgatory"
                    className="h-8 w-auto object-contain filter invert"
                  />
                  <span className="text-[11px] font-bold uppercase tracking-wider pl-2.5" style={{ color: '#6E6A63', borderLeft: '1px solid #D6D2C9' }}>
                    Admin
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileOpen(false)}
                  className="p-2 border hover:bg-[#EBE8E1] transition-colors cursor-pointer"
                  style={{ borderColor: '#D6D2C9', color: '#1A1918' }}
                  aria-label="Close menu"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              {/* Navigation Links */}
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest block mb-2.5" style={{ color: '#6E6A63' }}>
                  Core Modules
                </span>
                <nav className="space-y-0.5">
                  {navItems.map(item => {
                    const isActive = currentTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectTab(item.id)}
                        className="w-full flex items-center justify-between px-3 py-2.5 text-[11px] uppercase tracking-wider transition-colors text-left border-l-[3px]"
                        style={{
                          borderLeftColor: isActive ? '#1A1918' : 'transparent',
                          backgroundColor: isActive ? '#1A1918' : 'transparent',
                          color: isActive ? '#F5F3EE' : '#6E6A63',
                          fontWeight: isActive ? 700 : 500,
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="shrink-0" style={{ color: isActive ? '#F5F3EE' : '#6E6A63' }}>
                            {item.icon}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </div>
                        {item.badge !== null && item.badge !== undefined && (
                          <span
                            className="ml-2 px-1.5 py-0.5 text-[10px] font-bold tabular-nums shrink-0 whitespace-nowrap"
                            style={isActive
                              ? { backgroundColor: 'rgba(245,243,238,0.15)', color: '#F5F3EE' }
                              : item.badgeColor === 'transparent'
                                ? { border: '1px solid #D6D2C9', color: '#6E6A63' }
                                : { backgroundColor: item.badgeColor, color: '#F5F3EE' }}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>
            </div>

            {/* Logout */}
            <div className="pt-4 border-t" style={{ borderColor: '#D6D2C9' }}>
              <button
                type="button"
                onClick={handleTerminateSession}
                className="w-full py-2.5 min-h-[44px] bg-transparent border text-[11px] font-bold uppercase tracking-wider hover:bg-[#EBE8E1] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                style={{ borderColor: '#D6D2C9', color: '#6E6A63' }}
              >
                <SignOut size={16} weight="bold" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. MAIN OPERATIONAL CANVAS (Fluid Full-Width Responsive Area) */}
      <main className="flex-1 min-w-0 flex flex-col" style={{ backgroundColor: '#F5F3EE', color: '#1A1918' }}>
        {/* Critical Low-Stock Warning Banner */}
        {lowStockVariants.length > 0 && (
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6" style={{ zoom: 1.1 }}>
            <div
              className="border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ borderColor: '#D6D2C9', borderLeft: '3px solid #9A6715', backgroundColor: '#F5F3EE' }}
            >
              <div className="text-xs">
                <span className="font-bold uppercase tracking-wider mr-2" style={{ color: '#9A6715' }}>
                  Low Stock
                </span>
                <span className="font-medium tabular-nums" style={{ color: '#1A1918' }}>
                  {lowStockVariants.length} item size{lowStockVariants.length === 1 ? ' is' : 's are'} running low (5 or fewer left).
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleSelectTab('inventory')}
                className="h-8 px-3 border text-[11px] font-bold uppercase tracking-wider whitespace-nowrap cursor-pointer self-start sm:self-auto"
                style={{ borderColor: '#1A1918', color: '#1A1918', backgroundColor: 'transparent' }}
              >
                Restock
              </button>
            </div>
          </div>
        )}

        {/* Page Content */}
        <div className="flex-1">
          <Outlet />
        </div>
      </main>

      {/* Admin Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0C0C0B]/60 backdrop-blur-xs font-sans">
          <div className="w-full max-w-xs border p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150" style={{ backgroundColor: '#F5F3EE', borderColor: '#D6D2C9' }}>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: '#1A1918' }}>
                Confirm Log Out
              </h3>
              <p className="text-xs mt-1.5 leading-relaxed" style={{ color: '#6E6A63' }}>
                Are you sure you want to log out of the Admin Portal?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="py-2.5 px-3 bg-transparent border text-[11px] font-bold uppercase tracking-wider hover:bg-[#EBE8E1] transition-colors cursor-pointer"
                style={{ borderColor: '#D6D2C9', color: '#6E6A63' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAdminLogout}
                className="py-2.5 px-3 text-[#F5F3EE] hover:opacity-90 text-[11px] font-bold uppercase tracking-wider transition-opacity cursor-pointer"
                style={{ backgroundColor: '#9E3328' }}
              >
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
