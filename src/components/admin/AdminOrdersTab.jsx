import React, { useState, useMemo } from 'react';
import { formatCurrency } from '../../lib/pricing';

// Ledger palette
const CANVAS = '#FAF9F7';
const PANEL = '#EBE8E1';
const INK = '#1A1918';
const META = '#6E6A63';
const LINE = '#D6D2C9';
const FOREST = '#2D5A3C';
const OCHRE = '#9A6715';
const TERRA = '#9E3328';

// Square status dot + label per fulfillment stage
const STATUS_META = {
  pending: { label: 'Pending', color: META },
  processing: { label: 'Processing', color: INK },
  shipped: { label: 'In Transit', color: INK },
  out_for_delivery: { label: 'Out for Delivery', color: OCHRE },
  delivered: { label: 'Delivered', color: FOREST },
  refunded: { label: 'Refunded', color: TERRA }
};

// Manual courier progression: one click to the next stage, plain labels
const NEXT_MAP = {
  pending: { next: 'processing', label: 'Mark Processing' },
  processing: { next: 'shipped', label: 'Mark In Transit' },
  shipped: { next: 'out_for_delivery', label: 'Mark Out for Delivery' },
  out_for_delivery: { next: 'delivered', label: 'Mark Delivered' }
};

const FILTER_TABS = [
  { key: 'All', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'processing', label: 'Processing' },
  { key: 'shipped', label: 'In Transit' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'refunded', label: 'Refunded' }
];

function StatusDot({ status }) {
  const meta = STATUS_META[status] || { label: status, color: META };
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className="inline-block w-1.5 h-1.5 shrink-0" style={{ backgroundColor: meta.color }} />
      <span className="text-[11px] font-semibold" style={{ color: meta.color }}>{meta.label}</span>
    </span>
  );
}

export default function AdminOrdersTab({
  orders,
  updateOrderStatus,
  refundOrder,
  onOpenTrackingModal,
  exportMenu
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [expandedId, setExpandedId] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);

  const filteredOrders = useMemo(() => {
    return orders.filter(order => {
      if (selectedStatus !== 'All' && order.status !== selectedStatus) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const idMatch = order.id?.toLowerCase().includes(query);
        const nameMatch = order.customer_name?.toLowerCase().includes(query);
        const emailMatch = order.customer_email?.toLowerCase().includes(query);
        const addressMatch = order.shipping_address?.toLowerCase().includes(query);
        const cityMatch = order.city?.toLowerCase().includes(query);
        const itemsMatch = order.items?.some(it =>
          it.product_name?.toLowerCase().includes(query) ||
          it.category?.toLowerCase().includes(query)
        );
        if (!idMatch && !nameMatch && !emailMatch && !addressMatch && !cityMatch && !itemsMatch) {
          return false;
        }
      }
      return true;
    });
  }, [orders, selectedStatus, searchQuery]);

  const statusCounts = useMemo(() => {
    const counts = { All: orders.length };
    orders.forEach(o => {
      counts[o.status] = (counts[o.status] || 0) + 1;
    });
    return counts;
  }, [orders]);

  const handleRefund = (order) => {
    setRefundTarget(order);
  };

  const confirmRefund = () => {
    if (!refundTarget) return;
    refundOrder(refundTarget.id);
    setExpandedId(null);
    setRefundTarget(null);
  };

  return (
    <div className="space-y-4">
      {/* 1. Underline filter tabs + instant search, one hairline row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b" style={{ borderColor: LINE }}>
        <div className="flex items-center gap-5 overflow-x-auto -mb-px">
          {FILTER_TABS.map(tab => {
            const isActive = selectedStatus === tab.key;
            const count = statusCounts[tab.key] || 0;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSelectedStatus(tab.key)}
                className="h-10 text-[11px] uppercase tracking-wider whitespace-nowrap cursor-pointer border-b-2 transition-colors"
                style={{
                  borderColor: isActive ? INK : 'transparent',
                  color: isActive ? INK : META,
                  fontWeight: isActive ? 700 : 500
                }}
              >
                {tab.label}
                <span className="ml-1.5 text-[10px] font-bold tabular-nums" style={{ color: isActive ? INK : META }}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-3 pb-2 lg:pb-0">
          <input
            type="text"
            placeholder="Search order ID or customer..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full sm:w-[280px] h-8 px-3 border text-xs focus:outline-none"
            style={{ borderColor: LINE, backgroundColor: CANVAS, color: INK }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-[11px] uppercase font-semibold cursor-pointer whitespace-nowrap"
              style={{ color: META }}
            >
              Clear
            </button>
          )}
          {exportMenu}
        </div>
      </div>

      {/* 2. Fulfillment ledger */}
      <div className="border" style={{ borderColor: LINE, backgroundColor: CANVAS }}>
        {filteredOrders.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-xs font-semibold" style={{ color: INK }}>No orders match this filter.</p>
            <p className="text-xs mt-1" style={{ color: META }}>Clear the search or select All.</p>
          </div>
        ) : (
          <>
            {/* Desktop ledger (>= md) */}
            <div className="hidden md:block">
              <table className="w-full text-left text-xs border-collapse table-fixed">
                <thead>
                  <tr className="sticky top-0 z-10" style={{ backgroundColor: PANEL }}>
                    {['Order', 'Date', 'Customer', 'Payment', 'Total', 'Status', 'Advance', ''].map((h, i) => (
                      <th
                        key={i}
                        className={`h-12 px-2 text-[10px] uppercase tracking-wider font-bold border-b ${i === 6 ? 'text-center' : 'text-left'} ${i === 7 ? 'text-right' : ''}`}
                        style={{ color: META, borderColor: LINE, width: [12,12,20,10,12,14,14,6][i] + '%' }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map(order => {
                    const isRefunded = order.status === 'refunded';
                    const nextAction = NEXT_MAP[order.status];
                    const isExpanded = expandedId === order.id;
                    const formattedDate = new Date(order.created_at).toLocaleDateString('en-US', {
                      month: 'short', day: 'numeric', year: 'numeric'
                    });
                    const units = order.items?.reduce((acc, it) => acc + (it.quantity || 0), 0) || 0;

                    return (
                      <React.Fragment key={order.id}>
                        <tr
                          onClick={() => setExpandedId(isExpanded ? null : order.id)}
                          className="cursor-pointer transition-colors"
                          style={{ backgroundColor: isExpanded ? PANEL : 'transparent' }}
                          onMouseEnter={e => { if (!isExpanded) e.currentTarget.style.backgroundColor = 'rgba(235, 232, 225, 0.6)'; }}
                          onMouseLeave={e => { if (!isExpanded) e.currentTarget.style.backgroundColor = 'transparent'; }}
                        >
                          <td className="h-12 px-2 border-b overflow-hidden" style={{ borderColor: LINE }}>
                            <span className="block font-semibold tabular-nums truncate" style={{ color: INK }}>
                              {order.id.slice(0, 8)}
                            </span>
                            <span className="block text-[10px] tabular-nums mt-0.5" style={{ color: META }}>
                              {units} units
                            </span>
                          </td>
                          <td className="h-12 px-2 border-b tabular-nums" style={{ borderColor: LINE, color: META }}>
                            {formattedDate}
                          </td>
                          <td className="h-12 px-2 border-b overflow-hidden" style={{ borderColor: LINE }}>
                            <span className="block font-semibold truncate" style={{ color: INK }}>{order.customer_name}</span>
                            <span className="block text-[10px] truncate" style={{ color: META }}>{order.customer_email}</span>
                          </td>
                          <td className="h-12 px-2 border-b text-center">
                            <span className="inline-flex items-center justify-center text-[10px] uppercase font-bold border px-1.5 py-0.5 whitespace-nowrap min-w-[84px]" style={{ borderColor: LINE, color: INK }}>
                              {order.payment_method}
                            </span>
                          </td>
                          <td className="h-12 px-2 border-b font-bold tabular-nums" style={{ borderColor: LINE, color: INK }}>
                            {formatCurrency(order.total_amount)}
                          </td>
                          <td className="h-12 px-2 border-b" style={{ borderColor: LINE }}>
                            <StatusDot status={order.status} />
                          </td>
                          <td className="h-12 px-2 border-b text-center" style={{ borderColor: LINE }} onClick={(e) => e.stopPropagation()}>
                            {!isRefunded && nextAction ? (
                              <button
                                type="button"
                                onClick={() => updateOrderStatus(order.id, nextAction.next)}
                                className="h-7 px-2.5 text-[10px] font-bold uppercase tracking-wider border cursor-pointer whitespace-nowrap transition-colors hover:opacity-75"
                                style={{ borderColor: INK, color: INK, backgroundColor: CANVAS }}
                              >
                                {nextAction.label}
                              </button>
                            ) : (
                              <span className="text-[10px] uppercase font-semibold" style={{ color: META }}>
                                {isRefunded ? 'Closed' : 'Complete'}
                              </span>
                            )}
                          </td>
                          <td className="h-12 px-2 border-b text-right" style={{ borderColor: LINE }}>
                            <span className="text-[10px] uppercase font-semibold" style={{ color: META }}>
                              {isExpanded ? 'Hide' : 'Details'}
                            </span>
                          </td>
                        </tr>

                        {/* Expanded detail row: line items, address, manual overrides */}
                        {isExpanded && (
                          <tr>
                            <td colSpan={8} className="border-b px-2 py-4" style={{ borderColor: LINE, backgroundColor: PANEL }}>
                              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] gap-6">
                                <div>
                                  <span className="block text-[10px] uppercase tracking-wider font-bold mb-2" style={{ color: META }}>
                                    Line items
                                  </span>
                                  <table className="w-full text-[11px] border-collapse">
                                    <tbody>
                                      {(order.items || []).map((it, idx) => (
                                        <tr key={idx} className="border-b last:border-b-0" style={{ borderColor: LINE }}>
                                          <td className="py-1.5 pr-3 font-semibold" style={{ color: INK }}>
                                            {it.product_name || 'Garment'}
                                            <span className="font-normal ml-1.5" style={{ color: META }}>
                                              {it.size && `· ${it.size}`} {it.color_name && `· ${it.color_name}`}
                                            </span>
                                          </td>
                                          <td className="py-1.5 px-2 tabular-nums whitespace-nowrap" style={{ color: META }}>
                                            x{it.quantity}
                                          </td>
                                          <td className="py-1.5 px-2 tabular-nums whitespace-nowrap" style={{ color: META }}>
                                            {formatCurrency(it.unit_price)}
                                          </td>
                                          <td className="py-1.5 pl-2 text-right font-semibold tabular-nums" style={{ color: INK }}>
                                            {formatCurrency(Number(it.unit_price || 0) * (it.quantity || 0))}
                                          </td>
                                        </tr>
                                      ))}
                                      {!order.items?.length && (
                                        <tr>
                                          <td className="py-1.5" style={{ color: META }}>No item snapshot stored on this order.</td>
                                        </tr>
                                      )}
                                    </tbody>
                                  </table>
                                </div>
                                <div>
                                  <span className="block text-[10px] uppercase tracking-wider font-bold mb-2" style={{ color: META }}>
                                    Ship to
                                  </span>
                                  <p className="text-[11px] leading-relaxed max-w-[260px]" style={{ color: INK }}>
                                    {order.shipping_address || 'Address on file'}
                                  </p>
                                  <p className="text-[10px] mt-2 uppercase tracking-wider font-semibold" style={{ color: META }}>
                                    {order.payment_status === 'refunded' ? 'Payment refunded' : `Paid via ${order.payment_method}`}
                                  </p>
                                </div>
                                <div className="flex flex-col items-stretch lg:items-end gap-2">
                                  <label className="flex items-center gap-2 text-[10px] uppercase tracking-wider font-bold" style={{ color: META }}>
                                    Manual stage
                                    <select
                                      value={order.status}
                                      onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                                      disabled={isRefunded}
                                      className="h-7 px-2 border text-[11px] font-medium cursor-pointer focus:outline-none disabled:opacity-50"
                                      style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                                    >
                                      {Object.keys(STATUS_META).map(s => (
                                        <option key={s} value={s}>{STATUS_META[s].label}</option>
                                      ))}
                                    </select>
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => onOpenTrackingModal(order)}
                                    className="h-7 px-3 text-[10px] font-bold uppercase tracking-wider border cursor-pointer transition-opacity hover:opacity-75"
                                    style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
                                  >
                                    Open Tracking
                                  </button>
                                  {!isRefunded && (
                                    <button
                                      type="button"
                                      onClick={() => handleRefund(order)}
                                      className="h-7 px-3 text-[10px] font-bold uppercase tracking-wider border cursor-pointer transition-opacity hover:opacity-75"
                                      style={{ borderColor: TERRA, color: TERRA, backgroundColor: CANVAS }}
                                    >
                                      Refund &amp; Restock
                                    </button>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile card list (< md) */}
            <div className="md:hidden divide-y" style={{ borderColor: LINE }}>
              {filteredOrders.map(order => {
                const isRefunded = order.status === 'refunded';
                const nextAction = NEXT_MAP[order.status];
                const formattedDate = new Date(order.created_at).toLocaleDateString('en-US', {
                  month: 'short', day: 'numeric', year: 'numeric'
                });
                return (
                  <div key={order.id} className="p-4 text-xs space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-semibold tabular-nums" style={{ color: INK }}>{order.id.slice(0, 8)}</span>
                        <div className="mt-0.5 truncate" style={{ color: META }}>
                          {order.customer_name} · {formattedDate}
                        </div>
                      </div>
                      <span className="font-bold tabular-nums shrink-0" style={{ color: INK }}>
                        {formatCurrency(order.total_amount)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusDot status={order.status} />
                      <div className="flex items-center gap-2">
                        {!isRefunded && nextAction && (
                          <button
                            type="button"
                            onClick={() => updateOrderStatus(order.id, nextAction.next)}
                            className="h-7 px-2.5 text-[10px] font-bold uppercase tracking-wider border cursor-pointer"
                            style={{ borderColor: INK, color: INK }}
                          >
                            {nextAction.label}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenTrackingModal(order)}
                          className="h-7 px-2.5 text-[10px] font-semibold uppercase tracking-wider cursor-pointer"
                          style={{ color: META }}
                        >
                          Details
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <p className="text-[11px]" style={{ color: META }}>
        {filteredOrders.length} of {orders.length} orders shown. Refunding an order restores its variants to inventory.
      </p>

      {/* Refund confirmation modal (replaces native window.confirm) */}
      {refundTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(26, 25, 24, 0.55)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Confirm refund"
          onClick={() => setRefundTarget(null)}
        >
          <div
            className="w-full max-w-md border"
            style={{ borderColor: LINE, backgroundColor: CANVAS }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b" style={{ borderColor: LINE, backgroundColor: PANEL }}>
              <span className="block text-[10px] uppercase tracking-wider font-bold" style={{ color: META }}>
                Refund &amp; Restock
              </span>
              <h3 className="text-sm font-bold mt-1 tabular-nums" style={{ color: INK }}>
                Refund {refundTarget.id}
              </h3>
            </div>
            <div className="px-5 py-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: META }}>Order total</span>
                <span className="font-bold tabular-nums" style={{ color: TERRA }}>
                  {formatCurrency(refundTarget.total_amount)}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: INK }}>
                This marks the order as refunded and returns the purchased variants to inventory. This action cannot be undone.
              </p>
              {refundTarget.items?.length > 0 && (
                <div className="border-t pt-3" style={{ borderColor: LINE }}>
                  <span className="block text-[10px] uppercase tracking-wider font-bold mb-1.5" style={{ color: META }}>
                    Restocking
                  </span>
                  <ul className="space-y-1">
                    {refundTarget.items.map((it, idx) => (
                      <li key={idx} className="flex items-center justify-between text-[11px]" style={{ color: INK }}>
                        <span className="truncate pr-2">
                          {it.product_name || 'Garment'}
                          <span style={{ color: META }}>{it.size && ` \u00b7 ${it.size}`}{it.color_name && ` \u00b7 ${it.color_name}`}</span>
                        </span>
                        <span className="tabular-nums shrink-0" style={{ color: META }}>+{it.quantity}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="px-5 py-4 border-t flex items-center justify-end gap-2" style={{ borderColor: LINE, backgroundColor: PANEL }}>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="h-8 px-3 text-[10px] font-bold uppercase tracking-wider border cursor-pointer transition-opacity hover:opacity-75"
                style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmRefund}
                className="h-8 px-3 text-[10px] font-bold uppercase tracking-wider border cursor-pointer transition-opacity hover:opacity-75"
                style={{ borderColor: TERRA, color: '#FAF9F7', backgroundColor: TERRA }}
              >
                Confirm Refund
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
