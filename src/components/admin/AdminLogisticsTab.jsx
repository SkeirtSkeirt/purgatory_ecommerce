import React, { useState, useMemo } from 'react';
import { getOrderTrackingMeta, TRACKING_STEPS } from '../../lib/tracking';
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

const STAGE_DOT = {
  pending: LINE,
  processing: META,
  shipped: INK,
  out_for_delivery: OCHRE,
  delivered: FOREST
};

export default function AdminLogisticsTab({
  orders,
  updateOrderStatus,
  onOpenTrackingModal
}) {
  const [courierFilter, setCourierFilter] = useState('All');

  // Active consignments (not refunded and not delivered)
  const activeOrders = useMemo(() => {
    return orders.filter(o => o.status !== 'refunded' && o.status !== 'delivered');
  }, [orders]);

  // Stage pipeline counts
  const stageCounts = useMemo(() => {
    const counts = {
      pending: 0,
      processing: 0,
      shipped: 0,
      out_for_delivery: 0,
      delivered: 0
    };
    orders.forEach(o => {
      if (counts[o.status] !== undefined) {
        counts[o.status] += 1;
      }
    });
    return counts;
  }, [orders]);

  // Orders filtered by courier
  const filteredActiveOrders = useMemo(() => {
    return activeOrders.filter(order => {
      if (courierFilter === 'All') return true;
      const meta = getOrderTrackingMeta(order);
      return meta.courier.toLowerCase().includes(courierFilter.toLowerCase());
    });
  }, [activeOrders, courierFilter]);

  const nextStepMap = {
    pending: { next: 'processing', label: 'Mark Processing', nextLocation: 'Atelier Packaging Lab' },
    processing: { next: 'shipped', label: 'Mark In Transit', nextLocation: 'Pasig Sorting Gateway' },
    shipped: { next: 'out_for_delivery', label: 'Mark Out for Delivery', nextLocation: 'Local Delivery Station' },
    out_for_delivery: { next: 'delivered', label: 'Mark Delivered', nextLocation: 'Customer Address' }
  };

  return (
    <div className="space-y-4 min-w-0">
      {/* 1. Connected stage strip + fleet selector */}
      <section className="border" style={{ borderColor: LINE, backgroundColor: CANVAS }}>
        <div
          className="flex items-center justify-between h-10 px-4 border-b"
          style={{ borderColor: LINE, backgroundColor: PANEL }}
        >
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: INK }}>
            Courier Pipeline
          </span>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: META }}>
              Fleet
            </span>
            <select
              value={courierFilter}
              onChange={(e) => setCourierFilter(e.target.value)}
              className="h-7 px-2 border text-[11px] font-medium cursor-pointer focus:outline-none max-w-[180px]"
              style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
            >
              <option value="All">All fleets</option>
              <option value="J&T">J&T Express PH</option>
              <option value="Flash">Flash Express</option>
              <option value="NinjaVan">NinjaVan PH</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          {TRACKING_STEPS.map((step, idx) => {
            const count = stageCounts[step.key] || 0;
            return (
              <div
                key={step.key}
                className={`p-4 ${idx < TRACKING_STEPS.length - 1 ? 'lg:border-r' : ''} ${idx % 2 === 0 ? 'border-r' : ''} ${idx < 4 ? 'sm:border-r' : ''} border-b sm:border-b-0`}
                style={{ borderColor: LINE }}
              >
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 shrink-0" style={{ backgroundColor: STAGE_DOT[step.key] || LINE }} />
                  <span className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: META }}>
                    {step.label}
                  </span>
                </div>
                <span className="block text-2xl font-medium tabular-nums mt-2" style={{ color: INK }}>
                  {count}
                </span>
                <span className="block text-[11px] tabular-nums mt-0.5" style={{ color: META }}>
                  {step.key === 'delivered' ? 'completed' : 'in stage'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Active dispatch ledger */}
      <section className="border" style={{ borderColor: LINE, backgroundColor: CANVAS }}>
        <div
          className="flex items-center justify-between h-10 px-4 border-b"
          style={{ borderColor: LINE, backgroundColor: PANEL }}
        >
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: INK }}>
            Active Dispatch
          </span>
          <span className="text-[10px] uppercase tracking-wider font-semibold tabular-nums" style={{ color: META }}>
            {filteredActiveOrders.length} parcels
          </span>
        </div>

        {filteredActiveOrders.length === 0 ? (
          <p className="py-14 text-center text-xs" style={{ color: META }}>
            No active consignments match the selected fleet.
          </p>
        ) : (
          <ul>
            {filteredActiveOrders.map((order, idx) => {
              const meta = getOrderTrackingMeta(order);
              const action = nextStepMap[order.status];

              return (
                <li
                  key={order.id}
                  className={`px-4 py-3.5 flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-6 ${idx < filteredActiveOrders.length - 1 ? 'border-b' : ''}`}
                  style={{ borderColor: LINE }}
                >
                  {/* Identity row */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onOpenTrackingModal(order)}
                        className="font-bold tabular-nums cursor-pointer hover:underline"
                        style={{ color: INK }}
                        title="Open tracking detail"
                      >
                        {order.id}
                      </button>
                      <span style={{ color: META }}>·</span>
                      <span className="font-medium" style={{ color: INK }}>{order.customer_name}</span>
                      <span style={{ color: META }}>·</span>
                      <span className="font-bold tabular-nums" style={{ color: INK }}>
                        {formatCurrency(order.total_amount)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: META }}>
                      <span className="truncate max-w-md">{order.shipping_address}</span>
                      <span>·</span>
                      <span className="font-semibold" style={{ color: INK }}>{meta.courier}</span>
                      <span className="tabular-nums">{meta.trackingNumber}</span>
                    </div>
                  </div>

                  {/* Current hub */}
                  <div className="lg:w-48 shrink-0 min-w-0 text-center">
                    <span className="block text-[10px] uppercase tracking-wider font-semibold" style={{ color: META }}>
                      Current hub
                    </span>
                    <span className="block text-xs font-medium truncate mt-0.5" style={{ color: INK }}>
                      {meta.currentLocation}
                    </span>
                    <span className="inline-flex items-center justify-center gap-1.5 text-[11px] capitalize mt-0.5" style={{ color: META }}>
                      <span
                        className="w-1.5 h-1.5 shrink-0"
                        style={{ backgroundColor: STAGE_DOT[order.status] || LINE }}
                      />
                      {order.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-center gap-2 shrink-0 lg:w-64 lg:justify-end">
                    {action && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, action.next)}
                        className="h-8 px-3 border text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors hover:opacity-80 whitespace-nowrap"
                        style={{
                          borderColor: action.next === 'delivered' ? FOREST : INK,
                          color: action.next === 'delivered' ? FOREST : INK,
                          backgroundColor: CANVAS
                        }}
                        title={`Advance to ${action.nextLocation}`}
                      >
                        {action.label}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenTrackingModal(order)}
                      className="h-8 px-3 border text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap"
                      style={{ borderColor: LINE, color: META, backgroundColor: CANVAS }}
                    >
                      Tracking
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
