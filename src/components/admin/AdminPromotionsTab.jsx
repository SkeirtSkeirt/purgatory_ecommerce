import React, { useState, useEffect, useRef } from 'react';
import { formatCurrency, calculateEffectiveProductPrice, formatCountdown } from '../../lib/pricing';

// Ledger palette
const CANVAS = '#FAF9F7';
const PANEL = '#EBE8E1';
const INK = '#1A1918';
const META = '#6E6A63';
const LINE = '#D6D2C9';
const FOREST = '#2D5A3C';
const OCHRE = '#9A6715';
const TERRA = '#9E3328';

const labelCls = 'block text-[10px] font-bold uppercase tracking-wider mb-1.5';
const inputCls = 'w-full h-9 px-3 border text-xs focus:outline-none';

function SectionHead({ title, note }) {
  return (
    <div className="flex items-center justify-between h-10 px-4 border-b" style={{ borderColor: LINE, backgroundColor: PANEL }}>
      <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: INK }}>{title}</span>
      {note && <span className="text-[10px] font-medium tabular-nums" style={{ color: META }}>{note}</span>}
    </div>
  );
}

export default function AdminPromotionsTab({
  saleConfig,
  setSaleConfig,
  coupons,
  setCoupons,
  products,
  updateProductSale,
  stagedPromo,
  onClearStagedPromo,
  focusSignal = 0
}) {
  const [newCode, setNewCode] = useState('');
  const [newDiscount, setNewDiscount] = useState('15');
  const [newLabel, setNewLabel] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');
  const [now, setNow] = useState(() => Date.now());

  // Staged broken-size-run promo: pre-filled but NOT published until the admin
  // confirms here. Local editable mirrors of the incoming payload.
  const [stageDiscount, setStageDiscount] = useState('15');
  const [stageDuration, setStageDuration] = useState(60);
  const [stageNote, setStageNote] = useState('');

  const codeInputRef = useRef(null);
  const stageDiscountRef = useRef(null);

  useEffect(() => {
    if (!stagedPromo) return;
    setStageDiscount(String(stagedPromo.discountPercent ?? 15));
    setStageDuration(Number(stagedPromo.durationMinutes) || 60);
    setStageNote(stagedPromo.note || '');
    // Focus the staged form so the hand-off from Overview lands under the cursor
    setTimeout(() => stageDiscountRef.current?.focus(), 50);
  }, [stagedPromo]);

  // "+ New Promotion" in the context bar focuses the coupon form
  useEffect(() => {
    if (focusSignal > 0) codeInputRef.current?.focus();
  }, [focusSignal]);

  const hasActiveTimers = products.some(p => p.sale_ends_at && p.sale_ends_at > now);
  useEffect(() => {
    if (!hasActiveTimers) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasActiveTimers]);

  const handleAddCoupon = (e) => {
    e.preventDefault();
    if (!newCode.trim()) return;

    const formattedCode = newCode.trim().toUpperCase().replace(/\s+/g, '');
    const discountNum = Math.min(Math.max(Number(newDiscount) || 10, 5), 90);

    if (coupons.some(c => c.code === formattedCode)) {
      alert(`Coupon code "${formattedCode}" already exists.`);
      return;
    }

    const newCouponObj = {
      code: formattedCode,
      discountPercent: discountNum,
      label: newLabel.trim() || `${discountNum}% off`
    };

    setCoupons(prev => [newCouponObj, ...prev]);
    setNewCode('');
    setNewLabel('');
    setCouponSuccess(`Coupon ${formattedCode} (${discountNum}% off) created.`);
    setTimeout(() => setCouponSuccess(''), 3000);
  };

  const handleRemoveCoupon = (codeToRemove) => {
    setCoupons(prev => prev.filter(c => c.code !== codeToRemove));
  };

  const handleApplyStagedPromo = () => {
    if (!stagedPromo) return;
    const pct = Math.min(Math.max(Number(stageDiscount) || stagedPromo.discountPercent || 15, 5), 90);
    const mins = Number(stageDuration);
    updateProductSale(stagedPromo.productId, {
      isOnSale: true,
      discountPercent: pct,
      durationMinutes: Number.isFinite(mins) && mins > 0 ? mins : 60
    });
    onClearStagedPromo && onClearStagedPromo();
  };

  const stagedProduct = stagedPromo
    ? products.find(p => p.id === stagedPromo.productId)
    : null;
  const stagedEndsAt = Date.now() + (Number(stageDuration) || 0) * 60 * 1000;

  const onSaleProducts = products.filter(p => (p.compare_at_price && p.compare_at_price > p.price) || p.on_sale);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
      {/* ============ LEFT 40%: create & stage ============ */}
      <div className="lg:col-span-2 space-y-4">
        {/* Staged flash promo from a broken size run — ochre top accent */}
        {stagedPromo && (
          <section
            className="border"
            style={{ borderColor: LINE, borderTop: `3px solid ${OCHRE}`, backgroundColor: CANVAS }}
          >
            <div className="flex items-center justify-between px-4 h-10 border-b" style={{ borderColor: LINE }}>
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: OCHRE }}>
                Staged from broken size alert
              </span>
              <button
                type="button"
                onClick={() => onClearStagedPromo && onClearStagedPromo()}
                className="text-[10px] uppercase font-semibold cursor-pointer"
                style={{ color: META }}
              >
                Discard
              </button>
            </div>
            <div className="p-4 space-y-3.5">
              <div>
                <span className={labelCls} style={{ color: META }}>Target product</span>
                <div className="border px-3 py-2 text-xs" style={{ borderColor: LINE }}>
                  <span className="block font-semibold truncate" style={{ color: INK }}>{stagedPromo.title}</span>
                  <span className="block text-[10px] uppercase tracking-wider tabular-nums mt-0.5" style={{ color: META }}>
                    {stagedPromo.sku}
                    {stagedProduct ? ` · base ${formatCurrency(stagedProduct.original_base_price || stagedProduct.compare_at_price || stagedProduct.price)}` : ''}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls} style={{ color: META }}>Discount %</label>
                  <input
                    ref={stageDiscountRef}
                    type="number"
                    min="5"
                    max="90"
                    value={stageDiscount}
                    onChange={(e) => setStageDiscount(e.target.value)}
                    className={`${inputCls} font-bold tabular-nums`}
                    style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                  />
                </div>
                <div>
                  <label className={labelCls} style={{ color: META }}>Flash window</label>
                  <select
                    value={String(stageDuration)}
                    onChange={(e) => setStageDuration(Number(e.target.value))}
                    className="w-full h-9 px-2 border text-xs cursor-pointer focus:outline-none"
                    style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                  >
                    <option value="15">15 minutes</option>
                    <option value="30">30 minutes</option>
                    <option value="60">1 hour</option>
                    <option value="120">2 hours</option>
                    <option value="1440">24 hours</option>
                  </select>
                </div>
              </div>
              <div>
                <label className={labelCls} style={{ color: META }}>Label / note</label>
                <input
                  type="text"
                  value={stageNote}
                  onChange={(e) => setStageNote(e.target.value)}
                  className={inputCls}
                  style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                />
              </div>
              <p className="text-[11px] tabular-nums" style={{ color: META }}>
                Ends at {new Date(stagedEndsAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}. Not live until launched.
              </p>
              <button
                type="button"
                onClick={handleApplyStagedPromo}
                className="w-full h-9 text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-opacity hover:opacity-85"
                style={{ backgroundColor: INK, color: CANVAS }}
              >
                Launch Flash Markdown
              </button>
            </div>
          </section>
        )}

        {/* Storewide sale engine */}
        <section className="border" style={{ borderColor: LINE, backgroundColor: CANVAS }}>
          <SectionHead
            title="Storewide Sale"
            note={saleConfig.active ? `${saleConfig.percentage}% off · live` : 'inactive'}
          />
          <div className="p-4 space-y-4">
            <button
              type="button"
              onClick={() => setSaleConfig(prev => ({ ...prev, active: !prev.active }))}
              className="w-full h-9 border text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
              style={{
                borderColor: saleConfig.active ? FOREST : LINE,
                color: saleConfig.active ? FOREST : META,
                backgroundColor: saleConfig.active ? 'rgba(45, 90, 60, 0.07)' : CANVAS
              }}
            >
              {saleConfig.active ? 'Sale live — click to stop' : 'Start storewide sale'}
            </button>
            <div>
              <div className="flex justify-between items-center text-[11px] mb-2">
                <span className="uppercase tracking-wider font-bold" style={{ color: META }}>Discount</span>
                <span className="font-bold tabular-nums" style={{ color: INK }}>{saleConfig.percentage}% off</span>
              </div>
              <input
                type="range"
                min="10"
                max="90"
                step="5"
                value={saleConfig.percentage}
                disabled={!saleConfig.active}
                onChange={(e) => setSaleConfig(prev => ({ ...prev, percentage: Number(e.target.value) }))}
                className="w-full cursor-pointer disabled:opacity-40"
                style={{ accentColor: INK }}
              />
              <div className="flex justify-between text-[10px] tabular-nums mt-1" style={{ color: META }}>
                <span>10%</span><span>25%</span><span>50%</span><span>75%</span><span>90%</span>
              </div>
            </div>
            <div>
              <label className={labelCls} style={{ color: META }}>Category scope</label>
              <select
                value={saleConfig.categoryTarget || 'All'}
                disabled={!saleConfig.active}
                onChange={(e) => setSaleConfig(prev => ({ ...prev, categoryTarget: e.target.value }))}
                className="w-full h-9 px-2 border text-xs cursor-pointer focus:outline-none disabled:opacity-40"
                style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
              >
                <option value="All">All garments</option>
                <option value="Tops">Tops only</option>
                <option value="Bottoms">Bottoms only</option>
                <option value="Outerwear">Outerwear only</option>
                <option value="Footwear">Footwear only</option>
              </select>
            </div>
          </div>
        </section>

        {/* New coupon */}
        <section className="border" style={{ borderColor: LINE, backgroundColor: CANVAS }}>
          <SectionHead title="New Coupon" note={`${coupons.length} live`} />
          <form onSubmit={handleAddCoupon} className="p-4 space-y-3">
            <div>
              <label className={labelCls} style={{ color: META }}>Code</label>
              <input
                ref={codeInputRef}
                type="text"
                placeholder="VIP2026"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                className={`${inputCls} font-bold uppercase`}
                style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls} style={{ color: META }}>Discount %</label>
                <input
                  type="number"
                  min="5"
                  max="90"
                  value={newDiscount}
                  onChange={(e) => setNewDiscount(e.target.value)}
                  className={`${inputCls} font-bold tabular-nums`}
                  style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                  required
                />
              </div>
              <div>
                <label className={labelCls} style={{ color: META }}>Label</label>
                <input
                  type="text"
                  placeholder="Campaign name"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  className={inputCls}
                  style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full h-9 text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-opacity hover:opacity-85"
              style={{ backgroundColor: INK, color: CANVAS }}
            >
              Create Coupon
            </button>
            {couponSuccess && (
              <p className="text-[11px]" style={{ color: FOREST }}>{couponSuccess}</p>
            )}
          </form>
        </section>
      </div>

      {/* ============ RIGHT 60%: live & scheduled ledger ============ */}
      <div className="lg:col-span-3 space-y-4">
        {/* Markdown ledger */}
        <section className="border" style={{ borderColor: LINE, backgroundColor: CANVAS }}>
          <SectionHead
            title="Garment Markdowns"
            note={`${onSaleProducts.length} of ${products.length} on sale`}
          />
          <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs border-collapse table-fixed">
            <thead>
              <tr style={{ backgroundColor: PANEL }}>
                {['Garment', 'Base', 'Now', 'Set %', 'Flash timer', 'State'].map((h, i) => (
                  <th
                    key={i}
                    className={`h-10 px-2 text-[10px] uppercase tracking-wider font-bold border-b ${i >= 3 ? 'text-center' : ''}`}
                    style={{ color: META, borderColor: LINE, width: i === 0 ? '22%' : i === 1 || i === 2 ? '13%' : i === 3 ? '16%' : i === 4 ? '22%' : '12%' }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
                {products.map(p => {
                  const basePrice = p.original_base_price || p.compare_at_price || p.price;
                  const isItemOnSale = Boolean((p.compare_at_price && p.compare_at_price > p.price) || p.on_sale);
                  const itemDiscount = isItemOnSale
                    ? p.discount_percent || Math.round(((basePrice - p.price) / basePrice) * 100)
                    : 0;
                  const effective = calculateEffectiveProductPrice(p, saleConfig);
                  const countdown = effective.saleEndsAt ? formatCountdown(effective.saleEndsAt - now) : null;

                  return (
                    <tr key={p.id} className="hover:bg-[#EBE8E1]/60 transition-colors">
                      <td className="h-12 px-2 border-b overflow-hidden" style={{ borderColor: LINE }}>
                        <span className="block font-semibold truncate" style={{ color: INK }}>{p.name}</span>
                        <span className="block text-[10px] uppercase tracking-wider mt-0.5" style={{ color: META }}>
                          {p.category}{effective.isOnSale && !isItemOnSale && ' · storewide'}
                        </span>
                      </td>
                      <td className="h-12 px-2 border-b tabular-nums whitespace-nowrap" style={{ borderColor: LINE, color: META }}>
                        {formatCurrency(basePrice)}
                      </td>
                      <td className="h-12 px-2 border-b tabular-nums font-bold whitespace-nowrap" style={{ borderColor: LINE, color: effective.isOnSale ? TERRA : INK }}>
                        {formatCurrency(effective.currentPrice)}
                      </td>
                      <td className="h-12 px-2 border-b" style={{ borderColor: LINE }}>
                        <div className="flex items-center justify-center gap-0.5">
                          {[15, 20, 30, 50].map(pct => {
                            const isActivePct = isItemOnSale && itemDiscount === pct;
                            return (
                              <button
                                key={pct}
                                type="button"
                                onClick={() => updateProductSale(p.id, { isOnSale: !isActivePct, discountPercent: pct })}
                                className="h-6 w-7 text-[10px] font-bold tabular-nums border cursor-pointer transition-colors"
                                style={{
                                  borderColor: isActivePct ? TERRA : LINE,
                                  backgroundColor: isActivePct ? TERRA : CANVAS,
                                  color: isActivePct ? CANVAS : META
                                }}
                                title={isActivePct ? `Remove ${pct}% discount` : `Set ${pct}% off`}
                              >
                                {pct}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="h-12 px-2 border-b" style={{ borderColor: LINE }}>
                        <div className="flex items-center justify-center gap-0.5">
                          {[
                            { label: 'Off', mins: null },
                            { label: '15m', mins: 15 },
                            { label: '30m', mins: 30 },
                            { label: '1h', mins: 60 },
                            { label: '24h', mins: 1440 }
                          ].map(opt => {
                            const timerActive = isItemOnSale && (opt.mins === null ? !countdown : false);
                            return (
                              <button
                                key={opt.label}
                                type="button"
                                disabled={!isItemOnSale}
                                onClick={() => updateProductSale(p.id, {
                                  isOnSale: true,
                                  discountPercent: itemDiscount,
                                  durationMinutes: opt.mins
                                })}
                                className="h-6 w-7 text-[9px] font-semibold tabular-nums border cursor-pointer transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                style={{
                                  borderColor: timerActive ? INK : LINE,
                                  backgroundColor: timerActive ? INK : CANVAS,
                                  color: timerActive ? CANVAS : META
                                }}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                        {countdown && (
                          <span className="block text-center text-[10px] tabular-nums mt-1" style={{ color: TERRA }}>
                            {countdown}
                          </span>
                        )}
                      </td>
                      <td className="h-12 px-2 border-b text-center" style={{ borderColor: LINE }}>
                        {isItemOnSale ? (
                          <button
                            type="button"
                            onClick={() => updateProductSale(p.id, { isOnSale: false, discountPercent: 0 })}
                            className="text-[10px] font-bold uppercase tracking-wider cursor-pointer hover:opacity-70 transition-opacity"
                            style={{ color: TERRA }}
                          >
                            End sale
                          </button>
                        ) : (
                          <span className="text-[10px] uppercase font-semibold" style={{ color: META }}>
                            {effective.isOnSale ? 'Storewide' : 'Regular'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
          </table>
          </div>
        </section>

        {/* Coupon ledger */}
        <section className="border" style={{ borderColor: LINE, backgroundColor: CANVAS }}>
          <SectionHead title="Coupon Codes" note={`${coupons.length} active`} />
          {coupons.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs" style={{ color: META }}>
              No coupons yet. Create one on the left.
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: LINE }}>
              {coupons.map(c => (
                <div key={c.code} className="flex items-center justify-between gap-3 px-4 h-12 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-bold tabular-nums" style={{ color: INK }}>{c.code}</span>
                    <span className="border px-1.5 py-0.5 text-[10px] font-bold tabular-nums" style={{ borderColor: LINE, color: OCHRE }}>
                      {c.discountPercent}% off
                    </span>
                    <span className="truncate text-[11px]" style={{ color: META }}>{c.label}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveCoupon(c.code)}
                    className="text-[10px] font-bold uppercase tracking-wider cursor-pointer hover:opacity-70 transition-opacity shrink-0"
                    style={{ color: TERRA }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
