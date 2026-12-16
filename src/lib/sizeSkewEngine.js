/**
 * Purgatory Inventory Skew Engine
 * ---------------------------------------------------------------------------
 * Deterministic, pure (zero external APIs, zero side effects, zero clock/date
 * reads) detector for "broken size runs": a garment where the core of the size
 * ladder has sold through but a couple of tail sizes are left stranded on the
 * shelf. Those stranded units are dead inventory until they are marked down.
 *
 * A product is flagged ONLY when BOTH hold:
 *   1. Two or more sizes sit at 0 stock (the run is "broken"), AND
 *   2. At least one surviving size holds >= 3 stranded units.
 *
 * Suggested markdown ladder (based on total stranded units):
 *   3 - 5 units  ->  15%
 *   6+  units    ->  20%
 *
 * Output is always sorted by highest stranded unit count first; ties are
 * broken by SKU then product id so repeated runs over the same dataset return
 * byte-identical ordering (safe to call inside useMemo / render).
 */

// Canonical apparel size ladder used for deterministic ordering. Any size not
// listed here sorts after the known ladder, alphabetically.
const SIZE_LADDER = ['XS', 'XXS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', 'OS'];

// One size counts as "stranded" once it holds at least this many units.
const STRANDED_MIN_QTY = 3;
// A run is only "broken" once at least this many sizes are completely gone.
const DEPLETED_MIN_SIZES = 2;

/**
 * Normalise a size label for grouping/ordering. Keeps display casing but
 * compares case-insensitively so "xl" and "XL" collapse to one run.
 */
function normalizeSize(rawSize) {
  if (rawSize === null || rawSize === undefined) return '';
  return String(rawSize).trim();
}

/**
 * Deterministic sort weight for a size label: known-ladder index first,
 * unknown sizes pushed to the end keyed alphabetically.
 */
function sizeOrderKey(size) {
  const upper = size.toUpperCase();
  const idx = SIZE_LADDER.indexOf(upper);
  if (idx !== -1) return { known: 0, rank: idx, alpha: '' };
  return { known: 1, rank: 0, alpha: upper };
}

function compareSizes(a, b) {
  const ka = sizeOrderKey(a);
  const kb = sizeOrderKey(b);
  if (ka.known !== kb.known) return ka.known - kb.known;
  if (ka.known === 0) return ka.rank - kb.rank;
  return ka.alpha < kb.alpha ? -1 : ka.alpha > kb.alpha ? 1 : 0;
}

/**
 * Coerce any stock-ish value to a non-negative integer.
 */
function toQty(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

/**
 * Build a { size -> totalQty } map for one product, tolerant of the schema
 * shapes this codebase (and its seed / Supabase projection) may present:
 *   - product.variants[]: { size, stock_count } (product_variants rows)  [primary]
 *   - product.stock_by_size: { XS: 3, S: 0, ... }
 *   - product.sizes: ['XS', 'S', ...]  (presence implies stock, treated as 0-sum
 *     placeholder so a bare ladder never falsely triggers on its own)
 * Variants aggregate across colours so a size split over 2 colourways sums
 * correctly.
 */
function buildSizeStockMap(product) {
  const map = Object.create(null);
  if (!product || typeof product !== 'object') return map;

  const add = (rawSize, qty) => {
    const size = normalizeSize(rawSize);
    if (!size) return;
    map[size] = (map[size] || 0) + toQty(qty);
  };

  if (Array.isArray(product.variants) && product.variants.length) {
    product.variants.forEach(v => {
      if (!v) return;
      const size = v.size ?? v.variant_size ?? v.label;
      const qty = v.stock_count ?? v.stock ?? v.quantity ?? 0;
      add(size, qty);
    });
    return map;
  }

  if (product.stock_by_size && typeof product.stock_by_size === 'object') {
    Object.keys(product.stock_by_size).forEach(size => add(size, product.stock_by_size[size]));
    return map;
  }

  if (Array.isArray(product.sizes)) {
    product.sizes.forEach(entry => {
      if (entry && typeof entry === 'object') {
        add(entry.size ?? entry.label, entry.stock_count ?? entry.stock ?? entry.qty ?? 0);
      } else {
        // Bare ladder declaration with no quantity signal: register the size at
        // a neutral 1 so a size-only list is seen but never counts as stranded.
        add(entry, entry ? 1 : 0);
      }
    });
    return map;
  }

  return map;
}

/**
 * Map total stranded units -> suggested markdown percentage.
 * 3-5 -> 15, 6 or more -> 20. (totalStranded is always >= STRANDED_MIN_QTY for
 * a flagged product, so 1-2 cannot occur here.)
 */
export function suggestDiscountPct(totalStranded) {
  const units = toQty(totalStranded);
  if (units >= 6) return 20;
  if (units >= 3) return 15;
  return 0;
}

/**
 * Inspect all products and return flagged broken size runs, worst first.
 * @param {Array} products  catalogue products (StoreContext shape)
 * @returns {Array<{
 *   productId: string,
 *   title: string,
 *   sku: string,
 *   depletedSizes: string[],
 *   strandedSizes: Array<{ size: string, qty: number }>,
 *   totalStranded: number,
 *   suggestedDiscountPct: number
 * }>}
 */
export function detectBrokenSizeRuns(products) {
  if (!Array.isArray(products)) return [];

  const flagged = [];

  products.forEach(product => {
    if (!product) return;
    const sizeMap = buildSizeStockMap(product);
    const sizes = Object.keys(sizeMap);
    if (sizes.length === 0) return;

    const depletedSizes = [];
    const strandedSizes = [];
    let totalStranded = 0;

    sizes.forEach(size => {
      const qty = sizeMap[size];
      if (qty === 0) {
        depletedSizes.push(size);
      } else if (qty >= STRANDED_MIN_QTY) {
        strandedSizes.push({ size, qty });
        totalStranded += qty;
      }
    });

    // Trigger rule: broken run (>=2 empty sizes) AND >=1 stranded survivor.
    if (depletedSizes.length < DEPLETED_MIN_SIZES || strandedSizes.length < 1) return;

    depletedSizes.sort(compareSizes);
    strandedSizes.sort((a, b) => compareSizes(a.size, b.size));

    const sku = product.sku || product.slug || product.id || '';

    flagged.push({
      productId: product.id,
      title: product.name || product.title || 'Untitled garment',
      sku: sku ? String(sku) : '—',
      depletedSizes,
      strandedSizes,
      totalStranded,
      suggestedDiscountPct: suggestDiscountPct(totalStranded)
    });
  });

  // Deterministic: stranded volume desc, then SKU, then product id.
  flagged.sort((a, b) => {
    if (b.totalStranded !== a.totalStranded) return b.totalStranded - a.totalStranded;
    if (a.sku !== b.sku) return a.sku < b.sku ? -1 : 1;
    return String(a.productId) < String(b.productId) ? -1 : 1;
  });

  return flagged;
}
