import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowDown, Flame, ShieldCheck,
  Truck, CreditCard, Tag, Package, CaretLeft, CaretRight
} from '@phosphor-icons/react';
import { useStore } from '../context/StoreContext';
import { brandConfig } from '../config/brand';
import ProductCard from '../components/ProductCard';

// Swap these two URLs for your real Before / After VTO test output:
//   BEFORE_PERSON_URL — the customer's original front-facing photo
//   AFTER_VTO_URL     — the same photo with the archival piece fitted
const BEFORE_PERSON_URL = '/vto/landing-before.jpg';
const AFTER_VTO_URL = '/vto/landing-after.jpg';

export default function LandingPage() {
  const { products, saleConfig } = useStore();
  const [activeTab, setActiveTab] = useState('All');

  // Before / After comparison slider for the try-on showcase.
  // The handle starts pinned to the RIGHT edge, so the frame opens on the original
  // photo and dragging left wipes in the garment (comparePos = % of original shown).
  const [comparePos, setComparePos] = useState(95);
  const frameRef = useRef(null);
  const draggingRef = useRef(false);
  const setPosFromClientX = (clientX) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setComparePos(Math.max(0, Math.min(100, pct)));
  };

  // Curated pieces for the drop preview
  const filteredFeatured = activeTab === 'All'
    ? products.slice(0, 4)
    : products.filter(p => p.category === activeTab).slice(0, 4);

  return (
    <div className="min-h-screen bg-canvas text-primary selection:bg-primary selection:text-canvas font-sans">
      {/* 1. CINEMATIC LOOKBOOK HERO (Full Viewport, High-Impact Artwork, Cinematic Tagline, Zero Paragraph Clutter) */}
      <section className="relative min-h-[calc(100vh-5rem)] bg-[#0C0C0B] text-[#FAF9F7] flex flex-col justify-between items-center px-4 sm:px-6 lg:px-8 py-10 sm:py-16 overflow-hidden border-b border-[#242422]">
        {/* Atmospheric Ambient Lighting / Ember Gradient (Static, No Pulsing) */}
        <div
          className="absolute inset-0 opacity-25 pointer-events-none bg-[radial-gradient(circle_at_50%_45%,#C43C30_0%,transparent_60%)]"
          aria-hidden="true"
        />

        {/* Center: The Iconic Artwork + Wordmark + Cinematic Tagline (Animated Entrance) */}
        <div className="relative z-10 flex flex-col items-center text-center my-auto py-8 max-w-4xl mx-auto animate-hero-fade">
          {/* Authentic Falling Flames Artwork as Central Campaign Motif with Ethereal Floating Motion */}
          <div className="relative mb-6 group cursor-pointer">
            <div className="w-40 sm:w-48 md:w-60 h-auto flex items-center justify-center transition-transform duration-500 group-hover:scale-105 animate-float">
              <img
                src={brandConfig.campaignArt}
                alt="Falling Flames Campaign Artwork"
                className="w-full h-auto object-contain drop-shadow-[0_4px_28px_rgba(255,255,255,0.22)] filter brightness-110"
              />
            </div>
          </div>

          {/* Pure White Purgatory Wordmark (Clean & Crisp, No Pulsating) */}
          <div className="mb-4">
            <img
              src={brandConfig.logoName}
              alt="Purgatory"
              className="h-16 sm:h-20 md:h-24 w-auto object-contain transition-transform duration-300 hover:scale-[1.02] drop-shadow-[0_2px_14px_rgba(255,255,255,0.25)]"
            />
          </div>

          {/* Static Headline Typography with Subtle Continuous Liquid Light Shimmer */}
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold uppercase tracking-tight text-[#FAF9F7] max-w-2xl font-sans leading-tight animate-text-shimmer">
            Raw Decay. Permanent Architecture.
          </h1>

          <p className="text-xs sm:text-sm font-mono uppercase tracking-[0.25em] text-[#A8A6A0] mt-2">
            “ Where the flames fall, the form remains. ”
          </p>

          {/* Single High-Contrast CTA Button (Min 44px Tap Target) */}
          <div className="mt-8 flex items-center justify-center gap-4">
            <Link
              to="/catalogue"
              className="px-8 sm:px-10 py-4 bg-[#FAF9F7] text-[#0C0C0B] text-xs font-bold uppercase tracking-widest rounded-tight hover:opacity-90 active:scale-[0.98] transition-all flex items-center gap-2.5 min-h-[48px] shadow-sm"
            >
              <span>Explore Collection 01</span>
              <ArrowRight size={15} weight="bold" />
            </Link>
          </div>
        </div>

        {/* Bottom: Minimal Scroll Indicator */}
        <div className="relative z-10 flex flex-col items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-[#82807A] pt-4">
          <span>Scroll to Discover</span>
          <ArrowDown size={13} className="animate-bounce" />
        </div>
      </section>

      {/* 2. RUNNING STREETWEAR TICKER (High-Impact Transition) */}
      <div className="bg-[#0C0C0B] text-[#FAF9F7] border-b border-[#242422] overflow-hidden py-2.5 font-mono text-[11px] uppercase tracking-widest">
        <div className="flex whitespace-nowrap animate-marquee">
          <div className="flex items-center gap-6 shrink-0 px-4">
            <span className="flex items-center gap-1.5 text-[#E8756C] font-bold">
              <Flame size={14} weight="fill" />
              <span>DROP 01 — FALLING FLAMES</span>
            </span>
            <span className="text-[#82807A]">·</span>
            <span>240 GSM DRY-TOUCH COMBED COTTON</span>
            <span className="text-[#82807A]">·</span>
            <span>NATIONWIDE CASH ON DELIVERY (COD)</span>
            <span className="text-[#82807A]">·</span>
            <span>GCASH & CARDS VERIFIED</span>
            <span className="text-[#82807A]">·</span>
            <span>SAME-DAY METRO MANILA DISPATCH</span>
            <span className="text-[#82807A]">·</span>
            <span>ARCHIVAL FALLING FLAMES GRAPHICS</span>
            <span className="text-[#82807A]">·</span>
            <span>NO MASS RESTOCKS</span>
            <span className="text-[#82807A]">·</span>
          </div>

          <div className="flex items-center gap-6 shrink-0 px-4">
            <span className="flex items-center gap-1.5 text-[#E8756C] font-bold">
              <Flame size={14} weight="fill" />
              <span>DROP 01 — FALLING FLAMES</span>
            </span>
            <span className="text-[#82807A]">·</span>
            <span>240 GSM DRY-TOUCH COMBED COTTON</span>
            <span className="text-[#82807A]">·</span>
            <span>NATIONWIDE CASH ON DELIVERY (COD)</span>
            <span className="text-[#82807A]">·</span>
            <span>GCASH & CARDS VERIFIED</span>
            <span className="text-[#82807A]">·</span>
            <span>SAME-DAY METRO MANILA DISPATCH</span>
            <span className="text-[#82807A]">·</span>
            <span>ARCHIVAL FALLING FLAMES GRAPHICS</span>
            <span className="text-[#82807A]">·</span>
            <span>NO MASS RESTOCKS</span>
            <span className="text-[#82807A]">·</span>
          </div>
        </div>
      </div>

      {/* 3. NATIONWIDE LOCAL TRUST & LOGISTICS BAR (Philippine Streetwear Standards) */}
      <section className="bg-surface border-b border-border py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-tight bg-canvas border border-border flex items-center justify-center text-primary shrink-0">
                <Truck size={18} />
              </div>
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
                  Nationwide COD
                </h2>
                <p className="text-[11px] text-muted mt-0.5 leading-snug">
                  Cash on Delivery available across Luzon, Visayas & Mindanao.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-tight bg-canvas border border-border flex items-center justify-center text-primary shrink-0">
                <CreditCard size={18} />
              </div>
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
                  GCash & Cards
                </h2>
                <p className="text-[11px] text-muted mt-0.5 leading-snug">
                  Instant verification via GCash, Maya, and Visa/Mastercard.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-tight bg-canvas border border-border flex items-center justify-center text-primary shrink-0">
                <Package size={18} />
              </div>
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
                  Same-Day Manila
                </h2>
                <p className="text-[11px] text-muted mt-0.5 leading-snug">
                  Express dispatch from our Taguig Lab within 24 hours.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-tight bg-canvas border border-border flex items-center justify-center text-primary shrink-0">
                <ShieldCheck size={18} />
              </div>
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
                  Zero Mass Restocks
                </h2>
                <p className="text-[11px] text-muted mt-0.5 leading-snug">
                  Archival deadstock once sold out. Hand-cured in limited atelier runs.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. CURATED COLLECTION 01 DROPS (4:5 Clutter-Free Apparel Grid) */}
      <section id="archive" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 border-b border-border">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between pb-8 border-b border-border gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-primary tracking-tight uppercase">
              Curated Archival Garments
            </h2>
          </div>

          {/* Quick Category Filter Pills (Bottoms & Outerwear removed as of now) */}
          <div className="flex flex-wrap items-center gap-2">
            {['All', 'Tops'].map(tab => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider rounded-tight border transition-colors ${activeTab === tab
                  ? 'bg-primary text-canvas border-primary'
                  : 'bg-surface text-muted border-border hover:text-primary hover:border-primary/50'
                  }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* 4:5 Clutter-Free Cards (Only Image, Title, Price, and Color Swatches) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-8 sm:gap-y-12 pt-8">
          {filteredFeatured.map(product => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        <div className="mt-12 text-center">
          <Link
            to="/catalogue"
            className="inline-flex items-center gap-2 px-8 py-3.5 bg-primary text-canvas text-xs font-bold uppercase tracking-widest rounded-tight hover:opacity-90 transition-opacity min-h-[44px]"
          >
            <span>View All {products.length} Garments</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      {/* VIRTUAL TRY-ON SHOWCASE — editorial split introducing the live fitting room */}
      <section className="border-y border-[#D6D2C9] bg-[#F5F3EE]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-2">
          {/* Left — editorial copy and a single primary CTA */}
          <div className="flex flex-col justify-center gap-6 border-b border-[#D6D2C9] px-6 py-14 sm:px-10 lg:border-b-0 lg:border-r lg:px-14 lg:py-20">
            <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#6E6A63]">
              Virtual Try-On
            </span>
            <h2 className="text-4xl font-bold uppercase leading-[0.98] tracking-tight text-[#1A1918] sm:text-5xl">
              See the fit before it ships.
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-[#6E6A63]">
              Preview any archival piece on your own photo, straight from the product page.
              Upload one front-facing shot and see how the cut sits on you before you order.
            </p>

            {/* Three-step flow — plain editorial text, no numbers or boxes */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1A1918]">
              <span>Upload a photo</span>
              <span className="text-[#6E6A63]" aria-hidden="true">·</span>
              <span>Pick a piece</span>
              <span className="text-[#6E6A63]" aria-hidden="true">·</span>
              <span>See the fit</span>
            </div>

            <div className="flex flex-col items-start gap-3">
              <Link
                to="/catalogue"
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-none bg-[#1A1918] px-8 text-xs font-semibold uppercase tracking-widest text-[#F5F3EE] transition-opacity hover:opacity-90"
              >
                <span>Try It on a Piece</span>
                <ArrowRight size={15} weight="bold" />
              </Link>
              <span className="text-[11px] text-[#6E6A63]">
                Works on any product page. No sign-up needed.
              </span>
            </div>
          </div>

          {/* Right — draggable Before / After comparison of a real customer photo */}
          <div className="flex flex-col items-center justify-center gap-5 px-6 py-14 sm:px-10 lg:px-14 lg:py-20">
            <div
              ref={frameRef}
              onPointerDown={(e) => {
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                setPosFromClientX(e.clientX);
              }}
              onPointerMove={(e) => { if (draggingRef.current) setPosFromClientX(e.clientX); }}
              onPointerUp={() => { draggingRef.current = false; }}
              onPointerCancel={() => { draggingRef.current = false; }}
              className="relative aspect-[4/5] w-full max-w-sm cursor-ew-resize touch-none select-none overflow-hidden rounded-none border border-[#D6D2C9] bg-[#EBE8E1]"
            >
              {/* Base layer — the try-on result (garment), revealed on the right */}
              {AFTER_VTO_URL && (
                <img
                  src={AFTER_VTO_URL}
                  alt="Same customer photo with the archival piece fitted"
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top"
                />
              )}
              {/* Top layer — the original photo, clipped to the divider position */}
              {BEFORE_PERSON_URL && (
                <img
                  src={BEFORE_PERSON_URL}
                  alt="Customer photo before the try-on"
                  draggable={false}
                  style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top"
                />
              )}

              {/* Divider + grab handle */}
              <div className="pointer-events-none absolute inset-y-0 z-20 w-0" style={{ left: `${comparePos}%` }}>
                <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[#F5F3EE]" aria-hidden="true" />
                <button
                  type="button"
                  role="slider"
                  aria-label="Drag to compare original and try-on"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(comparePos)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowLeft') { e.preventDefault(); setComparePos((p) => Math.max(0, p - 4)); }
                    if (e.key === 'ArrowRight') { e.preventDefault(); setComparePos((p) => Math.min(100, p + 4)); }
                  }}
                  className="pointer-events-auto absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-none border border-[#D6D2C9] bg-[#F5F3EE] text-[#1A1918] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#1A1918]"
                >
                  <CaretLeft size={13} weight="bold" />
                  <CaretRight size={13} weight="bold" />
                </button>
              </div>

              {/* Faint inner framing */}
              <div className="pointer-events-none absolute inset-0 z-10 border border-[#1A1918]/10" aria-hidden="true" />
            </div>

            {/* Legend */}
            <div className="flex w-full max-w-sm items-center justify-between text-[11px] font-semibold uppercase tracking-widest">
              <span className="text-[#1A1918]">Original</span>
              <span className="text-[#6E6A63]">With Garment</span>
            </div>

            <p className="max-w-sm text-center text-[11px] leading-relaxed text-[#6E6A63]">
              Drag the handle to compare. Actual preview generated from one customer photo.
            </p>
          </div>
        </div>
      </section>

      {/* 5. CLOSING CALL-TO-ACTION — editorial sign-off band above the footer */}
      <section className="border-b border-[#D6D2C9] bg-[#EBE8E1]">
        <div className="mx-auto flex max-w-7xl flex-col gap-10 px-6 py-20 sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:px-14 lg:py-28">
          {/* Left — eyebrow, statement, supporting line */}
          <div className="max-w-xl">
            <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#6E6A63]">
              Falling Flames
            </span>
            <h2 className="mt-4 text-3xl font-bold uppercase leading-[1.05] tracking-tight text-[#1A1918] sm:text-4xl">
              Built to wear daily. Cut in limited runs.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#6E6A63]">
              Preview any piece on your own photo before checking out. Ships from Iloilo City.
            </p>
          </div>

          {/* Right — single primary action */}
          <div className="flex flex-col items-start lg:items-end">
            <Link
              to="/catalogue"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-none bg-[#1A1918] px-8 text-xs font-semibold uppercase tracking-widest text-[#F5F3EE] transition-opacity hover:opacity-90 lg:w-auto"
            >
              <span>Shop the Catalogue</span>
              <ArrowRight size={15} weight="bold" />
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
}
