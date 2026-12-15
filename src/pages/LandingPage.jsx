import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowDown, Flame, ShieldCheck,
  Truck, CreditCard, Tag, ArrowUpRight, Package
} from '@phosphor-icons/react';
import { useStore } from '../context/StoreContext';
import { brandConfig } from '../config/brand';
import ProductCard from '../components/ProductCard';

export default function LandingPage() {
  const { products, saleConfig } = useStore();
  const [activeTab, setActiveTab] = useState('All');

  // Interactive VTO Showcase state
  const [vtoIndex, setVtoIndex] = useState(0);
  const [vtoMode, setVtoMode] = useState('preview'); // 'base' | 'preview'
  const vtoGarments = [
    { id: '01', label: 'Falling Flames Heavy Hoodie', base: '/products/img1-front.png', preview: '/products/img1-back.png' },
    { id: '02', label: '240GSM Boxy Tee',              base: '/products/img2-front.png', preview: '/products/img2-back.png' },
    { id: '03', label: 'Archival Wash Longsleeve',    base: '/products/img3-front.png', preview: '/products/img3-back.png' },
  ];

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

      {/* 6. INTERACTIVE VTO SHOWCASE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-y border-border">
        <div className="grid grid-cols-1 lg:grid-cols-[45%_55%] gap-10 lg:gap-14 py-20 sm:py-28 items-stretch">
          {/* Left Column (45%) — Editorial Brief + Garment Tabs + CTA */}
          <div className="flex flex-col justify-between">
            <div>
              <h2 className="mt-4 text-3xl sm:text-4xl font-bold uppercase tracking-tight text-primary leading-[1.05] rounded-none">
                Verify Drape &amp; Proportion Before You Buy
              </h2>
              <p className="mt-5 text-sm text-muted leading-relaxed max-w-md">
                Upload a single front-facing photo — or start from one of our preset frames — and the fitting engine maps each piece&rsquo;s exact drop-shoulder and boxy proportions directly onto your body. No size charts, no guesswork, no returns.
              </p>

              {/* Interactive Garment Tabs — stacked rows, hairline dividers, no rounded corners */}
              <div className="mt-8 border border-border rounded-none bg-surface/30">
                {vtoGarments.map((g, i) => {
                  const active = i === vtoIndex;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setVtoIndex(i)}
                      aria-pressed={active}
                      className={`w-full flex items-center justify-between gap-4 px-5 py-4 text-left font-mono text-[11px] sm:text-xs uppercase tracking-wider transition-colors rounded-none border-b border-border last:border-b-0 ${
                        active
                          ? 'bg-primary text-canvas'
                          : 'bg-transparent text-muted hover:bg-canvas/60 hover:text-primary'
                      }`}
                    >
                      <span className="flex items-center gap-4 min-w-0">
                        <span className={active ? 'text-canvas/60' : 'text-muted/50'}>
                          {g.id}
                        </span>
                        <span className="font-semibold truncate">{g.label}</span>
                      </span>
                      <ArrowRight
                        size={14}
                        className={active ? 'text-canvas shrink-0' : 'text-muted/50 shrink-0'}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary CTA — full-width, sharp */}
            <div className="mt-8">
              <Link
                to="/catalogue"
                className="inline-flex w-full items-center justify-center gap-2 px-6 py-3.5 bg-primary text-canvas text-xs font-bold uppercase tracking-widest rounded-none hover:bg-primary/90 transition-colors min-h-[44px]"
              >
                <span>Try On In Catalogue</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>

          {/* Right Column (55%) — Editorial 3:4 Viewport */}
          <div className="relative w-full aspect-[3/4] border border-border rounded-none overflow-hidden bg-surface">
            <img
              src={vtoMode === 'base' ? vtoGarments[vtoIndex].base : vtoGarments[vtoIndex].preview}
              alt={`${vtoGarments[vtoIndex].label} — ${vtoMode === 'base' ? 'Base Frame' : 'VTO Preview'}`}
              className="absolute inset-0 w-full h-full object-cover"
            />

            {/* Top-right sharp toggle inside the frame */}
            <div
              className="absolute top-3 right-3 inline-flex rounded-none border border-border bg-canvas font-mono text-[10px] uppercase tracking-widest select-none"
              role="group"
              aria-label="Preview mode"
            >
              <button
                type="button"
                onClick={() => setVtoMode('base')}
                aria-pressed={vtoMode === 'base'}
                className={`px-3 py-1.5 rounded-none transition-colors ${
                  vtoMode === 'base' ? 'bg-primary text-canvas' : 'bg-canvas text-muted hover:text-primary'
                }`}
              >
                [ Base Frame ]
              </button>
              <span className="w-px self-stretch bg-border" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setVtoMode('preview')}
                aria-pressed={vtoMode === 'preview'}
                className={`px-3 py-1.5 rounded-none transition-colors ${
                  vtoMode === 'preview' ? 'bg-primary text-canvas' : 'bg-canvas text-muted hover:text-primary'
                }`}
              >
                [ VTO Preview ]
              </button>
            </div>

  
          </div>
        </div>
      </section>


    </div>
  );
}
