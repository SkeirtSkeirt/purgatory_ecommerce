import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, Eye, EyeSlash, ArrowRight, WarningCircle, X } from '@phosphor-icons/react';
import { brandConfig } from '../../config/brand';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';

const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL || 'admin@purgatory.com').trim().toLowerCase();
const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || 'purgatory2026';

export default function AdminSecurityGate() {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  useEffect(() => {
    // If already authenticated in this session, go straight to dashboard
    const activeSession = sessionStorage.getItem('purgatory_ops_session');
    if (activeSession) {
      navigate('/ops-portal/dashboard', { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (!errorMessage) return;
    const timer = setTimeout(() => setErrorMessage(''), 2500);
    return () => clearTimeout(timer);
  }, [errorMessage]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setErrorMessage('Please enter both administrator email and password.');
      return;
    }

    setIsAuthenticating(true);

    try {
      let authorizedOperator = null;

      // 1. Check strict configured admin credentials (.env VITE_ADMIN_EMAIL / VITE_ADMIN_PASSWORD)
      if (normalizedEmail === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
        authorizedOperator = normalizedEmail;
      }

      // 2. Otherwise check Supabase Auth + profiles.role === 'admin'
      if (!authorizedOperator && isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password
        });
        if (!error && data?.user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', data.user.id)
            .maybeSingle();

          if (profile?.role === 'admin') {
            authorizedOperator = normalizedEmail;
          } else {
            await supabase.auth.signOut();
          }
        }
      }

      if (authorizedOperator) {
        const sessionPayload = {
          token: `ops-tok-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          operator: authorizedOperator,
          role: 'master_operator',
          authenticatedAt: new Date().toISOString()
        };
        sessionStorage.setItem('purgatory_ops_session', JSON.stringify(sessionPayload));
        navigate('/ops-portal/dashboard', { replace: true });
      } else {
        setErrorMessage('Invalid administrator email or password.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Authentication failed.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-primary flex flex-col items-center justify-center p-4 sm:p-6 font-sans selection:bg-primary selection:text-canvas relative">
      {/* Top-Right Floating Error Modal */}
      {errorMessage && (
        <aside
          role="alert"
          aria-live="assertive"
          className="fixed top-4 inset-x-4 sm:inset-x-auto sm:top-6 sm:right-6 z-50 sm:max-w-sm sm:w-full animate-in fade-in slide-in-from-top-4 duration-200 drop-shadow-2xl"
        >
          <div className="bg-canvas border border-[#C43C30]/40 shadow-2xl rounded-card p-4 flex items-start gap-3 text-primary ring-1 ring-[#C43C30]/20">
            <div className="w-8 h-8 rounded-full bg-danger-light text-[#C43C30] flex items-center justify-center shrink-0 mt-0.5">
              <WarningCircle size={18} weight="bold" />
            </div>
            <div className="flex-1 pr-1">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#C43C30]">
                Access Denied
              </h4>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                {errorMessage}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage('')}
              className="text-muted hover:text-primary transition-colors p-1 cursor-pointer"
              aria-label="Close error notification"
            >
              <X size={14} />
            </button>
          </div>
        </aside>
      )}
      {/* Brand Logo & Atelier Label */}
      <div className="text-center mb-8">
        <Link to="/" className="inline-block group" title="Return to Storefront">
          <img
            src={brandConfig.logoName}
            alt="Purgatory"
            className="h-9 sm:h-10 w-auto object-contain mx-auto filter invert transition-opacity group-hover:opacity-80"
          />
        </Link>
        <span className="text-xs uppercase tracking-wider text-muted block mt-2 font-semibold">
          {brandConfig.collection} — Atelier Administration
        </span>
      </div>

      {/* Login Card */}
      <div className="w-full max-w-md bg-surface border border-border rounded-card p-6 sm:p-8 shadow-sm">
        <div className="pb-5 border-b border-border">
          <div className="flex items-center gap-2">
            <Lock size={18} className="text-primary" weight="bold" />
            <h1 className="text-base font-bold uppercase tracking-wider text-primary">
              Admin Sign In
            </h1>
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleLogin} autoComplete="off" className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-primary mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              name="admin_email_field"
              required
              disabled={isAuthenticating}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter administrator email"
              autoComplete="off"
              className="w-full px-3.5 py-2.5 bg-canvas border border-border rounded-input text-xs text-primary placeholder:text-muted/60 focus:outline-none focus:border-primary transition-colors disabled:opacity-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-primary mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="admin_password_field"
                required
                disabled={isAuthenticating}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter administrator password"
                autoComplete="new-password"
                className="w-full pl-3.5 pr-10 py-2.5 bg-canvas border border-border rounded-input text-xs text-primary placeholder:text-muted/60 focus:outline-none focus:border-primary transition-colors disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-primary transition-colors cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeSlash size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Sign In CTA */}
          <button
            type="submit"
            disabled={isAuthenticating}
            className="w-full py-3 px-5 bg-primary text-canvas text-xs font-semibold uppercase tracking-wider rounded-tight hover:opacity-90 active:scale-[0.99] transition-all flex items-center justify-center gap-2 min-h-[42px] disabled:opacity-50 shadow-xs"
          >
            {isAuthenticating ? (
              <span>Authenticating...</span>
            ) : (
              <>
                <span>Sign In to Admin Portal</span>
                <ArrowRight size={14} weight="bold" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
