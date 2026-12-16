import React from 'react';
import { Bag, TShirt } from '@phosphor-icons/react';
import { formatCurrency } from '../lib/pricing';

/**
 * Mobile-First Sticky "Add to Cart" Bar
 * Control sizing is shared with the catalogue filter bar (search input,
 * size/sort selects, category pills): min-h-[38px], rounded-input, text-xs
 * semibold uppercase tracking-wider — so a button on the product page never
 * reads heavier than an input on /catalogue.
 * Also carries the Virtual Try-On entry point: the product page's own
 * Try On button lives in a hidden md:block section, so this bar is the
 * only way into the fitting room on phones.
 */
export default function StickyMobileBar({
  product,
  selectedVariant,
  onAddToCart,
  onTryOn,
  isAdding,
  isFullySoldOut
}) {
  if (!product || !selectedVariant) return null;

  const isOutOfStock = selectedVariant.stock_count === 0;

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-canvas/95 backdrop-blur-sm border-t border-border px-4 pt-2.5 pb-3 safe-bottom">
      <div className="max-w-lg mx-auto">
        {/* Context row — product, variant and price get their own line so the
            CTAs below are never squeezed for horizontal space. */}
        <div className="flex items-baseline justify-between gap-3 pb-2.5">
          <span className="text-xs text-muted truncate min-w-0">
            {product.name}
          </span>
          <span className="flex items-baseline gap-1.5 shrink-0 tabular-nums">
            <span className="text-sm font-semibold text-primary">
              {formatCurrency(product.price)}
            </span>
            <span className="text-xs text-muted">
              {selectedVariant.color_name} · {selectedVariant.size}
            </span>
          </span>
        </div>

        {/* CTA Buttons — equal halves, sized to match the catalogue controls.
            basis-0 + flex-1 forces identical widths regardless of label length. */}
        <div className="flex items-stretch gap-2">
          {onTryOn && (
            <button
              type="button"
              onClick={onTryOn}
              className="flex-1 min-w-0 basis-0 py-2 px-3 rounded-input border border-primary bg-canvas text-primary text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors min-h-[38px] active:scale-[0.98]"
              aria-label="Try this garment on with your photo"
            >
              <TShirt size={14} weight="light" className="shrink-0" />
              <span className="truncate">Try On</span>
            </button>
          )}
          <button
            type="button"
            onClick={onAddToCart}
            disabled={isOutOfStock || isAdding}
            className={`flex-1 min-w-0 basis-0 py-2 px-3 rounded-input text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all min-h-[38px] ${
              isOutOfStock
                ? 'bg-surface text-muted cursor-not-allowed border border-border'
                : 'bg-primary text-canvas hover:opacity-90 active:scale-[0.98]'
            }`}
          >
            <Bag size={14} className="shrink-0" />
            <span className="truncate">
              {isFullySoldOut
                ? 'Out of Stock'
                : isOutOfStock
                ? 'Sold Out'
                : isAdding
                ? 'Added \u2713'
                : 'Add to Bag'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
