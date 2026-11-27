import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bag, User, List, X, House, SquaresFour, Receipt, SignOut } from '@phosphor-icons/react';
import { useStore } from '../context/StoreContext';
import { brandConfig } from '../config/brand';

export default function Header() {
  const { cartTotalCount, setIsCartOpen, currentUser, setIsAccountDrawerOpen, saleConfig, signOut } = useStore();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  const navLinks = [
    { name: 'Home', path: '/', icon: <House size={18} weight="bold" /> },
    { name: 'Catalogue', path: '/catalogue', icon: <SquaresFour size={18} weight="bold" /> },
    ...(currentUser ? [{ name: 'Orders', path: '/orders', icon: <Receipt size={18} weight="bold" /> }] : []),
  ];

  return (
    <>
    <header className="sticky top-0 z-40 bg-canvas/95 backdrop-blur-md border-b border-border">
      {/* High-Fashion Editorial Top Ticker / Dynamic Flash Sale Banner (hidden on mobile for clean viewport) */}
      {saleConfig?.active ? (
        <div className="hidden sm:flex bg-[#C43C30] text-[#FAF9F7] text-[11px] uppercase tracking-widest py-2 px-4 text-center font-mono items-center justify-center gap-3">
          <span className="font-bold tracking-widest">FLASH ARCHIVE DROP</span>
          <span className="opacity-40">·</span>
          <span className="font-semibold tracking-wider">
            {saleConfig.percentage}% OFF {saleConfig.categoryTarget !== 'All' ? `${saleConfig.categoryTarget.toUpperCase()} ` : 'STOREWIDE '}AUTOMATICALLY APPLIED
          </span>
          <span className="opacity-40 hidden md:inline">·</span>
          <span className="hidden md:inline tracking-wider">USE CODE 'PURGATORY10' FOR EXTRA 10%</span>
        </div>
      ) : (
        <div className="hidden sm:flex bg-[#C43C30] text-[#FAF9F7] text-[11px] uppercase tracking-widest py-2 px-4 text-center font-mono items-center justify-center gap-3 shadow-inner">
          <span className="font-semibold tracking-widest">PURGATORY WORLDWIDE</span>
          <span className="opacity-40">·</span>
          <span className="tracking-wider">COLLECTION 01: FALLING FLAMES</span>
          <span className="opacity-40 hidden md:inline">·</span>
          <span className="hidden md:inline text-[#FAF9F7]/90 tracking-wider">COMPLIMENTARY EXPRESS GLOBAL SHIPPING</span>
        </div>
      )}

      {/* Main Navigation Bar — Mobile: Hamburger + Logo | Tools; Desktop: Left Logo, Center Links, Right Tools */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-3 sm:gap-4">
        {/* 1. Left: Mobile Hamburger + Brand Logo Anchor */}
        <div className="flex items-center gap-2.5 sm:gap-0 shrink-0">
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(prev => !prev)}
            aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMobileMenuOpen}
            className="sm:hidden p-2.5 text-primary hover:text-muted hover:bg-surface rounded-tight border border-border min-w-[44px] min-h-[44px] flex items-center justify-center transition-colors cursor-pointer"
          >
            {isMobileMenuOpen ? <X size={19} weight="bold" /> : <List size={20} weight="bold" />}
          </button>
          <Link to="/" className="inline-flex items-center group py-1" aria-label="Purgatory Home">
            <img
              src={brandConfig.logoName}
              alt="Purgatory"
              className="h-9 sm:h-12 md:h-14 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02] filter invert"
            />
          </Link>
        </div>

        {/* 2. Center: Prominent Nav Links (Home, Catalogue, Orders) with Smooth Sliding Hover Line */}
        <nav className="hidden sm:flex items-center justify-center gap-8 md:gap-10 flex-1">
          {navLinks.map(link => {
            const isActive = location.pathname === link.path;
            return (
              <Link
                key={link.name}
                to={link.path}
                className={`group relative py-1 text-xs uppercase tracking-widest font-medium transition-colors ${isActive ? 'text-primary font-bold' : 'text-muted hover:text-primary'
                  }`}
              >
                <span>{link.name}</span>
                {/* Smooth Animated Hover & Active Line */}
                <span
                  className={`absolute left-0 bottom-0 h-[1.5px] bg-primary transition-transform duration-300 ease-out origin-left ${isActive ? 'w-full scale-x-100' : 'w-full scale-x-0 group-hover:scale-x-100'
                    }`}
                />
              </Link>
            );
          })}
        </nav>

        {/* 3. Right: Desktop Account/Login + Shopping Bag Trigger */}
        <div className="flex items-center justify-end gap-2.5 sm:gap-3 shrink-0">
          {/* Desktop Account / Login Trigger (on mobile, lives inside the Hamburger menu) */}
          {currentUser ? (
            <button
              onClick={() => setIsAccountDrawerOpen(true)}
              aria-label="Client Account"
              className="hidden sm:flex relative p-2.5 text-primary hover:text-muted transition-colors rounded-tight hover:bg-surface focus:outline-none min-w-[44px] min-h-[44px] items-center justify-center border border-border cursor-pointer"
              title={`Client: ${currentUser.full_name}`}
            >
              <User size={19} weight="bold" />
              <span className="absolute top-2 right-2 w-2 h-2 bg-[#2E5A44] rounded-full ring-2 ring-canvas" />
            </button>
          ) : (
            <Link
              to="/login"
              className="hidden sm:inline-flex items-center justify-center px-3.5 py-2.5 text-canvas bg-primary hover:bg-primary/90 active:scale-[0.98] transition-all rounded-tight text-xs font-semibold uppercase tracking-wider border border-primary shadow-xs cursor-pointer whitespace-nowrap"
            >
              Login or Create Account
            </Link>
          )}

          {/* Shopping Bag Trigger */}
          <button
            onClick={() => setIsCartOpen(true)}
            aria-label="Open Shopping Bag"
            className="relative p-2.5 text-primary hover:text-muted transition-colors rounded-tight hover:bg-surface focus:outline-none min-w-[44px] min-h-[44px] flex items-center justify-center border border-border cursor-pointer"
          >
            <Bag size={19} weight="regular" />
            {cartTotalCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-primary text-canvas text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center tabular-nums">
                {cartTotalCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>

      {/* Mobile Left Off-Canvas Navigation Drawer (rendered outside sticky/blurred header so fixed inset-0 covers full viewport) */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 sm:hidden font-sans">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-[#0C0C0B]/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileMenuOpen(false)}
          />

          {/* Drawer Pane */}
          <div className="fixed inset-y-0 left-0 w-80 max-w-[85vw] h-dvh bg-canvas text-primary border-r border-border p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col justify-between overflow-y-auto overscroll-contain shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            <div className="space-y-5">
              {/* Header with Close */}
              <div className="flex items-center justify-between pb-4 border-b border-border">
                <Link
                  to="/"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center gap-2.5"
                >
                  <img
                    src={brandConfig.logoName}
                    alt="Purgatory"
                    className="h-8 w-auto object-contain filter invert"
                  />
                </Link>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-2 rounded-tight text-muted hover:text-primary hover:bg-surface border border-border transition-colors cursor-pointer"
                  aria-label="Close navigation menu"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              {/* Top Guest CTA: Login or Create Account (always visible above iOS Safari bottom bar) */}
              {!currentUser && (
                <Link
                  to="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full py-2.5 px-3 min-h-[44px] rounded-tight bg-primary text-canvas text-xs uppercase tracking-wider font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
                >
                  <User size={16} weight="bold" />
                  <span>Login or Create Account</span>
                </Link>
              )}

              {/* Navigation Links */}
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-muted block mb-2.5">
                  Menu
                </span>
                <nav className="space-y-1">
                  {navLinks.map(link => {
                    const isActive = location.pathname === link.path;
                    return (
                      <Link
                        key={link.name}
                        to={link.path}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-tight text-xs font-medium transition-all ${
                          isActive
                            ? 'bg-primary text-canvas font-bold shadow-xs'
                            : 'text-muted hover:text-primary hover:bg-surface'
                        }`}
                      >
                        <span className={isActive ? 'text-canvas shrink-0' : 'text-muted shrink-0'}>
                          {link.icon}
                        </span>
                        <span>{link.name}</span>
                      </Link>
                    );
                  })}

                  {currentUser && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        setIsAccountDrawerOpen(true);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-tight text-xs font-medium text-muted hover:text-primary hover:bg-surface transition-all cursor-pointer text-left"
                    >
                      <User size={18} weight="bold" className="text-muted shrink-0" />
                      <span>Profile</span>
                    </button>
                  )}
                </nav>
              </div>

              {saleConfig?.active && (
                <div className="p-3 bg-surface border border-[#C43C30]/30 rounded-tight text-xs font-semibold uppercase tracking-wider text-[#C43C30]">
                  Flash Sale: {saleConfig.percentage}% Off {saleConfig.categoryTarget !== 'All' ? saleConfig.categoryTarget : 'Storewide'}
                </div>
              )}
            </div>

            {/* Log Out Footer (when signed in) */}
            {currentUser && (
              <div className="pt-4 mt-4 border-t border-border shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setShowLogoutConfirm(true);
                  }}
                  className="w-full py-2.5 min-h-[44px] bg-surface hover:bg-danger-light text-danger border border-border hover:border-danger/40 rounded-tight text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <SignOut size={16} weight="bold" />
                  <span>Log Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Buyer Mobile Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0C0C0B]/60 backdrop-blur-xs font-sans">
          <div className="w-full max-w-xs bg-canvas border border-border rounded-card p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-primary">
                Confirm Log Out
              </h3>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                Are you sure you want to log out of your account?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="py-2.5 px-3 bg-surface hover:bg-canvas border border-border rounded-tight text-xs font-semibold text-primary transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLogoutConfirm(false);
                  signOut();
                }}
                className="py-2.5 px-3 bg-[#C43C30] text-[#FAF9F7] hover:opacity-90 rounded-tight text-xs font-semibold uppercase tracking-wider transition-opacity cursor-pointer"
              >
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
