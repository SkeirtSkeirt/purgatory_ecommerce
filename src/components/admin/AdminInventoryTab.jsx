import React, { useState, useMemo, useEffect, useRef } from 'react';
import { formatCurrency } from '../../lib/pricing';

// Ledger palette
const CANVAS = '#F5F3EE';
const PANEL = '#EBE8E1';
const INK = '#1A1918';
const META = '#6E6A63';
const LINE = '#D6D2C9';
const OCHRE = '#9A6715';
const TERRA = '#9E3328';

// Deterministic size column order (mirrors the skew engine ladder)
const SIZE_LADDER = ['XS', 'XXS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', 'OS'];

const sizeRank = (size) => {
  const idx = SIZE_LADDER.indexOf(String(size).toUpperCase());
  return idx === -1 ? SIZE_LADDER.length : idx;
};

export default function AdminInventoryTab({
  products,
  updateVariantStock,
  lowStockVariants,
  addNewProduct,
  updateProduct,
  deleteProduct,
  addProductSignal = 0
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'low' | 'out_of_stock'
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const fileInputRef = useRef(null);

  const [newProduct, setNewProduct] = useState({
    name: '',
    category: 'Tops',
    price: '',
    description: '',
    images: ['/brand/purgatory-logo-raw.png'],
    initialStock: 15
  });

  const resetForm = () => setNewProduct({
    name: '',
    category: 'Tops',
    price: '',
    description: '',
    images: ['/brand/purgatory-logo-raw.png'],
    initialStock: 15
  });

  const openAdd = () => {
    resetForm();
    setEditingId(null);
    setIsAddModalOpen(true);
  };

  const openEdit = (product) => {
    setNewProduct({
      name: product.name || '',
      category: product.category || 'Tops',
      price: String(product.price ?? ''),
      description: product.description || '',
      images: Array.isArray(product.images) && product.images.length ? [...product.images] : ['/brand/purgatory-logo-raw.png'],
      initialStock: 15
    });
    setEditingId(product.id);
    setIsAddModalOpen(true);
  };

  // The context bar "+ Add Product" button bumps this signal
  useEffect(() => {
    if (addProductSignal > 0) openAdd();
  }, [addProductSignal]);

  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (statusFilter === 'low') {
        const hasLowStock = p.variants?.some(v => v.stock_count <= 5 && v.stock_count > 0);
        if (!hasLowStock) return false;
      } else if (statusFilter === 'out_of_stock') {
        const isOutOfStock = p.variants?.every(v => v.stock_count === 0);
        if (!isOutOfStock) return false;
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const nameMatch = p.name?.toLowerCase().includes(query);
        const catMatch = p.category?.toLowerCase().includes(query);
        const skuMatch = p.slug?.toLowerCase().includes(query);
        if (!nameMatch && !catMatch && !skuMatch) return false;
      }
      return true;
    });
  }, [products, categoryFilter, statusFilter, searchQuery]);

  // Global size columns across the visible catalogue
  const sizeColumns = useMemo(() => {
    const set = new Set();
    filteredProducts.forEach(p => p.variants?.forEach(v => set.add(v.size)));
    return Array.from(set).sort((a, b) => sizeRank(a) - sizeRank(b) || String(a).localeCompare(String(b)));
  }, [filteredProducts]);

  const stats = useMemo(() => {
    let totalUnits = 0;
    let outSizes = 0;
    products.forEach(p => {
      const perSize = {};
      p.variants?.forEach(v => {
        totalUnits += v.stock_count;
        perSize[v.size] = (perSize[v.size] || 0) + v.stock_count;
      });
      Object.values(perSize).forEach(q => { if (q === 0) outSizes += 1; });
    });
    return { totalUnits, outSizes, lowCount: lowStockVariants.length };
  }, [products, lowStockVariants]);

  // Aggregate a product's stock per size (colourways summed)
  const sizeTotals = (product) => {
    const map = {};
    product.variants?.forEach(v => {
      map[v.size] = (map[v.size] || 0) + v.stock_count;
    });
    return map;
  };

  const handleSubmitProduct = (e) => {
    e.preventDefault();
    if (!newProduct.name.trim() || !newProduct.price) return;

    const slug = newProduct.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const price = parseFloat(newProduct.price);

    if (editingId) {
      // Edit: only touch details; keep existing variants/stock and any active sale fields
      updateProduct(editingId, {
        name: newProduct.name.trim(),
        slug,
        category: newProduct.category,
        price,
        description: newProduct.description.trim() || 'Custom fabrication.',
        images: newProduct.images
      });
    } else {
      const productId = `prod-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
      const stockPerVariant = parseInt(newProduct.initialStock, 10) || 12;
      const sizes = ['XS', 'S', 'M', 'L', 'XL'];
      const variants = sizes.map((size, idx) => ({
        id: `${productId}-var-${idx}`,
        product_id: productId,
        size,
        color_name: 'Default',
        color_hex: '#1C1C1B',
        stock_count: stockPerVariant
      }));

      addNewProduct({
        id: productId,
        slug,
        name: newProduct.name.trim(),
        category: newProduct.category,
        price,
        compare_at_price: null,
        original_base_price: price,
        on_sale: false,
        discount_percent: 0,
        description: newProduct.description.trim() || 'Custom fabrication.',
        images: newProduct.images,
        variants
      });
    }

    setIsAddModalOpen(false);
    setEditingId(null);
    resetForm();
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    deleteProduct(deleteTarget.id);
    if (expandedId === deleteTarget.id) setExpandedId(null);
    setDeleteTarget(null);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Select a valid image file (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('Image must be under 5 MB.');
      return;
    }
    const blobUrl = URL.createObjectURL(file);
    setNewProduct(prev => ({
      ...prev,
      images: [blobUrl, ...prev.images.filter(img => img !== '/brand/purgatory-logo-raw.png')]
    }));
  };

  const handleRemoveImage = (indexToRemove) => {
    setNewProduct(prev => {
      const updated = prev.images.filter((_, i) => i !== indexToRemove);
      return {
        ...prev,
        images: updated.length > 0 ? updated : ['/brand/purgatory-logo-raw.png']
      };
    });
  };

  const labelCls = 'block text-[10px] font-bold uppercase tracking-wider mb-1.5';
  const inputCls = 'w-full h-9 px-3 border text-xs focus:outline-none';

  return (
    <div className="space-y-4">
      {/* 1. Summary line + filters, single hairline toolbar */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border px-4 py-3" style={{ borderColor: LINE, backgroundColor: CANVAS }}>
        <span className="text-[11px] tabular-nums whitespace-nowrap" style={{ color: INK }}>
          <span className="font-bold">{products.length}</span> styles
          <span className="mx-2" style={{ color: LINE }}>|</span>
          <span className="font-bold">{stats.totalUnits.toLocaleString()}</span> units
          <span className="mx-2" style={{ color: LINE }}>|</span>
          <span className="font-bold" style={{ color: OCHRE }}>{stats.lowCount}</span> low
          <span className="mx-2" style={{ color: LINE }}>|</span>
          <span className="font-bold" style={{ color: TERRA }}>{stats.outSizes}</span> sizes out
        </span>

        <div className="flex items-center border ml-auto" style={{ borderColor: LINE }}>
          {[
            { key: 'All', label: 'All' },
            { key: 'low', label: 'Low' },
            { key: 'out_of_stock', label: 'Sold Out' }
          ].map(f => {
            const isActive = statusFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                className="h-7 px-3 text-[10px] font-bold uppercase tracking-wider cursor-pointer border-r last:border-r-0 transition-colors"
                style={{
                  borderColor: LINE,
                  backgroundColor: isActive ? INK : 'transparent',
                  color: isActive ? CANVAS : META
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-7 px-2 border text-[11px] font-medium cursor-pointer focus:outline-none"
          style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
        >
          <option value="All">All categories</option>
          <option value="Tops">Tops</option>
          <option value="Bottoms">Bottoms</option>
          <option value="Outerwear">Outerwear</option>
          <option value="Footwear">Footwear</option>
        </select>

        <input
          type="text"
          placeholder="Search garment or SKU..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full sm:w-[220px] h-7 px-3 border text-xs focus:outline-none"
          style={{ borderColor: LINE, backgroundColor: CANVAS, color: INK }}
        />
        <button
          type="button"
          onClick={openAdd}
          className="h-7 px-3 text-[11px] font-bold uppercase tracking-wider cursor-pointer ml-auto whitespace-nowrap"
          style={{ backgroundColor: INK, color: CANVAS }}
        >
          + Add Product
        </button>
      </div>

      {/* 2. Per-size matrix ledger */}
      <div className="border" style={{ borderColor: LINE, backgroundColor: CANVAS }}>
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr style={{ backgroundColor: PANEL }}>
              <th className="h-12 px-4 text-[10px] uppercase tracking-wider font-bold border-b" style={{ color: META, borderColor: LINE }}>
                Garment
              </th>
              {sizeColumns.map(size => (
                <th
                  key={size}
                  className="h-12 px-2 text-[10px] uppercase tracking-wider font-bold text-center border-b w-16"
                  style={{ color: META, borderColor: LINE }}
                >
                  {size}
                </th>
              ))}
              <th className="h-12 px-4 text-[10px] uppercase tracking-wider font-bold text-right border-b whitespace-nowrap" style={{ color: META, borderColor: LINE }}>
                Total
              </th>
              <th className="h-12 px-3 text-[10px] uppercase tracking-wider font-bold text-right border-b whitespace-nowrap" style={{ color: META, borderColor: LINE }}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredProducts.map(product => {
              const totals = sizeTotals(product);
              const productTotal = Object.values(totals).reduce((s, q) => s + q, 0);
              const isExpanded = expandedId === product.id;

              return (
                <React.Fragment key={product.id}>
                  <tr
                    className="cursor-pointer transition-colors"
                    style={{ backgroundColor: isExpanded ? PANEL : 'transparent' }}
                    onClick={() => setExpandedId(isExpanded ? null : product.id)}
                    onMouseEnter={e => { if (!isExpanded) e.currentTarget.style.backgroundColor = 'rgba(235, 232, 225, 0.6)'; }}
                    onMouseLeave={e => { if (!isExpanded) e.currentTarget.style.backgroundColor = 'transparent'; }}
                    title="Click to adjust stock"
                  >
                    <td className="py-2 px-4 border-b" style={{ borderColor: LINE }}>
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={product.images?.[0] || '/brand/purgatory-logo-raw.png'}
                          alt=""
                          className="w-12 h-[60px] object-contain border p-0.5 shrink-0"
                          style={{ borderColor: LINE, backgroundColor: '#C8C3BA' }}
                        />
                        <div className="min-w-0">
                          <span className="block text-xs font-semibold truncate" style={{ color: INK }}>{product.name}</span>
                          <span className="block text-[10px] uppercase tracking-wider mt-0.5 truncate" style={{ color: META }}>
                            {product.slug || product.id?.slice(0, 8)}
                          </span>
                          <span className="block text-[11px] font-semibold tabular-nums mt-0.5" style={{ color: INK }}>
                            {formatCurrency(product.price)}
                          </span>
                        </div>
                      </div>
                    </td>
                    {sizeColumns.map(size => {
                      const qty = totals[size];
                      const hasSize = qty !== undefined;
                      let color = INK;
                      let strike = false;
                      if (!hasSize) color = LINE;
                      else if (qty === 0) { color = TERRA; strike = true; }
                      else if (qty <= 2) color = OCHRE;
                      return (
                        <td key={size} className="py-2 px-2 border-b text-center tabular-nums text-sm font-semibold" style={{ borderColor: LINE, color, textDecoration: strike ? 'line-through' : 'none' }}>
                          {hasSize ? qty : '—'}
                        </td>
                      );
                    })}
                    <td className="py-2 px-4 border-b text-right tabular-nums font-bold whitespace-nowrap" style={{ borderColor: LINE, color: INK }}>
                      {productTotal}
                      <span className="block text-[10px] font-medium mt-0.5" style={{ color: META }}>
                        {isExpanded ? 'hide editor' : 'adjust'}
                      </span>
                    </td>
                    <td className="py-2 px-3 border-b text-right whitespace-nowrap" style={{ borderColor: LINE }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => openEdit(product)}
                        className="text-[10px] font-bold uppercase tracking-wider cursor-pointer mr-3 hover:opacity-70"
                        style={{ color: INK }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(product)}
                        className="text-[10px] font-bold uppercase tracking-wider cursor-pointer hover:opacity-70"
                        style={{ color: TERRA }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>

                  {/* Inline per-variant stock editor (no modal) */}
                  {isExpanded && (
                    <tr>
                      <td colSpan={sizeColumns.length + 3} className="border-b px-4 py-4" style={{ borderColor: LINE, backgroundColor: PANEL }} onClick={(e) => e.stopPropagation()}>
                        <span className="block text-[10px] uppercase tracking-wider font-bold mb-3" style={{ color: META }}>
                          Stock editor — {product.name}
                        </span>
                        <div className="flex flex-wrap gap-3">
                          {(product.variants || []).map(v => (
                            <div key={v.id} className="border w-[180px]" style={{ borderColor: LINE, backgroundColor: CANVAS }}>
                              <div className="flex items-center justify-between px-2.5 py-1.5 border-b" style={{ borderColor: LINE }}>
                                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: INK }}>
                                  {v.size}
                                </span>
                                <span className="text-[10px] truncate ml-1" style={{ color: META }}>{v.color_name}</span>
                              </div>
                              <div className="flex items-stretch">
                                <button
                                  type="button"
                                  onClick={() => updateVariantStock(product.id, v.id, Math.max(0, v.stock_count - 1))}
                                  className="w-8 border-r text-sm font-bold cursor-pointer transition-opacity hover:opacity-60"
                                  style={{ borderColor: LINE, color: INK }}
                                  aria-label={`Decrease ${v.color_name} ${v.size}`}
                                >
                                  &minus;
                                </button>
                                <input
                                  type="number"
                                  min="0"
                                  max="999"
                                  defaultValue={v.stock_count}
                                  key={`${v.id}-${v.stock_count}`}
                                  onChange={(e) => {
                                    const val = parseInt(e.target.value, 10);
                                    if (Number.isFinite(val) && val >= 0) {
                                      updateVariantStock(product.id, v.id, val);
                                    }
                                  }}
                                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                                  className="flex-1 w-full h-9 text-center border-x text-xs font-bold tabular-nums focus:outline-none"
                                  style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                                  aria-label={`${v.color_name} ${v.size} stock`}
                                />
                                <button
                                  type="button"
                                  onClick={() => updateVariantStock(product.id, v.id, v.stock_count + 1)}
                                  className="w-8 border-l text-sm font-bold cursor-pointer transition-opacity hover:opacity-60"
                                  style={{ borderColor: LINE, color: INK }}
                                  aria-label={`Increase ${v.color_name} ${v.size}`}
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
            {filteredProducts.length === 0 && (
              <tr>
                <td colSpan={sizeColumns.length + 3} className="py-16 text-center text-xs" style={{ color: META }}>
                  No garments match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* 3. Add product dialog */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0"
            style={{ backgroundColor: 'rgba(26, 25, 24, 0.5)' }}
            onClick={() => setIsAddModalOpen(false)}
          />
          <div
            className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto border"
            style={{ borderColor: LINE, backgroundColor: CANVAS }}
          >
            <div className="flex items-center justify-between px-5 h-12 border-b" style={{ borderColor: LINE, backgroundColor: PANEL }}>
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: INK }}>
                {editingId ? 'Edit Garment' : 'Add New Garment'}
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-[11px] uppercase font-semibold cursor-pointer"
                style={{ color: META }}
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSubmitProduct} className="p-5 space-y-4">
              <div>
                <label className={labelCls} style={{ color: META }}>Garment name</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Heavyweight Raw Hem Tee"
                  value={newProduct.name}
                  onChange={(e) => setNewProduct(prev => ({ ...prev, name: e.target.value }))}
                  className={inputCls}
                  style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                />
              </div>

              <div>
                <label className={labelCls} style={{ color: META }}>Product images</label>
                {newProduct.images.length > 0 && newProduct.images[0] !== '/brand/purgatory-logo-raw.png' && (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {newProduct.images.map((img, idx) => (
                      <div key={idx} className="relative group">
                        <img
                          src={img}
                          alt={`Upload ${idx + 1}`}
                          className="w-12 h-[60px] object-contain border p-1"
                          style={{ borderColor: LINE, backgroundColor: CANVAS }}
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          className="absolute -top-2 -right-2 w-5 h-5 text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer border"
                          style={{ backgroundColor: TERRA, borderColor: TERRA, color: CANVAS }}
                          title="Remove image"
                        >
                          &times;
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex flex-col gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-9 border text-xs font-semibold cursor-pointer transition-colors"
                    style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                  >
                    Upload from device
                  </button>
                  <p className="text-[11px]" style={{ color: META }}>
                    PNG, JPG or WEBP, up to 5 MB. First image is the catalogue photo.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls} style={{ color: META }}>Category</label>
                  <select
                    value={newProduct.category}
                    onChange={(e) => setNewProduct(prev => ({ ...prev, category: e.target.value }))}
                    className="w-full h-9 px-2 border text-xs cursor-pointer focus:outline-none"
                    style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                  >
                    <option value="Tops">Tops</option>
                    <option value="Bottoms">Bottoms</option>
                    <option value="Outerwear">Outerwear</option>
                    <option value="Footwear">Footwear</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls} style={{ color: META }}>Price (PHP)</label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    required
                    placeholder="2490"
                    value={newProduct.price}
                    onChange={(e) => setNewProduct(prev => ({ ...prev, price: e.target.value }))}
                    className="w-full h-9 px-3 border text-xs font-bold tabular-nums focus:outline-none"
                    style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                  />
                </div>
              </div>

              {!editingId && (
                <div>
                  <label className={labelCls} style={{ color: META }}>Initial stock per size (XS, S, M, L, XL)</label>
                  <input
                    type="number"
                    min="1"
                    max="500"
                    value={newProduct.initialStock}
                    onChange={(e) => setNewProduct(prev => ({ ...prev, initialStock: e.target.value }))}
                    className="w-full h-9 px-3 border text-xs font-bold tabular-nums focus:outline-none"
                    style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                  />
                </div>
              )}

              <div>
                <label className={labelCls} style={{ color: META }}>Description</label>
                <textarea
                  rows="3"
                  placeholder="320 GSM French Terry Cotton, custom heavy wash."
                  value={newProduct.description}
                  onChange={(e) => setNewProduct(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full p-3 border text-xs focus:outline-none resize-none"
                  style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                />
              </div>

              <div className="pt-3 border-t flex items-center justify-end gap-2" style={{ borderColor: LINE }}>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="h-9 px-4 text-xs font-semibold uppercase tracking-wider cursor-pointer"
                  style={{ color: META }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-5 text-xs font-bold uppercase tracking-wider cursor-pointer transition-opacity hover:opacity-85"
                  style={{ backgroundColor: INK, color: CANVAS }}
                >
                  {editingId ? 'Save Changes' : 'Publish Garment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Delete confirmation dialog */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0"
            style={{ backgroundColor: 'rgba(26, 25, 24, 0.55)' }}
            onClick={() => setDeleteTarget(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-sm border"
            style={{ borderColor: LINE, backgroundColor: CANVAS }}
          >
            <div className="flex items-center justify-between px-5 h-12 border-b" style={{ borderColor: LINE, backgroundColor: PANEL }}>
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: TERRA }}>
                Delete Garment
              </h3>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="text-[11px] uppercase font-semibold cursor-pointer"
                style={{ color: META }}
              >
                Close
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs leading-relaxed" style={{ color: INK }}>
                Remove <span className="font-bold">{deleteTarget.name}</span> from the catalogue? This deletes the product and all of its size variants.
              </p>
              <p className="text-[11px] leading-relaxed" style={{ color: META }}>
                Existing orders keep their line-item snapshot and are unaffected. This action cannot be undone.
              </p>
            </div>
            <div className="px-5 py-4 border-t flex items-center justify-end gap-2" style={{ borderColor: LINE }}>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 px-4 text-xs font-semibold uppercase tracking-wider cursor-pointer"
                style={{ color: META }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="h-9 px-5 text-xs font-bold uppercase tracking-wider cursor-pointer transition-opacity hover:opacity-85"
                style={{ backgroundColor: TERRA, color: CANVAS }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
