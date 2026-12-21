import React from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend
} from 'recharts';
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

// Sharp, dark tooltip shared by all four charts
const TOOLTIP_STYLE = {
  backgroundColor: INK,
  border: 'none',
  borderRadius: 0,
  color: CANVAS,
  fontSize: 11,
  fontFamily: 'Inter, sans-serif',
  padding: '8px 10px',
  boxShadow: 'none'
};
const TOOLTIP_ITEM = { color: CANVAS, fontSize: 11 };
const TOOLTIP_LABEL = { color: META, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 };

const axisTick = { fill: META, fontSize: 10 };

function KpiCell({ label, value, context, contextColor, accent, isLast }) {
  return (
    <div
      className={`p-5 ${isLast ? '' : 'border-b lg:border-b-0 lg:border-r'}`}
      style={{ borderColor: LINE }}
    >
      <span className="block text-[11px] uppercase tracking-wider font-semibold mb-2" style={{ color: META }}>
        {label}
      </span>
      <div className="text-[24px] leading-none font-medium tabular-nums" style={{ color: accent || INK }}>
        {value}
      </div>
      <div className="text-[11px] mt-2 tabular-nums" style={{ color: contextColor || META }}>
        {context}
      </div>
    </div>
  );
}

function ChartFrame({ title, note, children }) {
  return (
    <div className="border" style={{ borderColor: LINE, backgroundColor: CANVAS }}>
      <div className="flex items-center justify-between px-4 h-10 border-b" style={{ borderColor: LINE, backgroundColor: PANEL }}>
        <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: INK }}>
          {title}
        </span>
        {note && (
          <span className="text-[10px] uppercase tracking-wider font-medium tabular-nums" style={{ color: META }}>
            {note}
          </span>
        )}
      </div>
      <div className="p-3 sm:p-4">{children}</div>
    </div>
  );
}

export default function AdminOverviewTab({
  dateFilter,
  setDateFilter,
  categoryFilter,
  setCategoryFilter,
  statusFilter,
  setStatusFilter,
  totalRevenue,
  activeOrdersCount,
  filteredOrders,
  lowStockVariants,
  totalRefundedAmount,
  revenueOverTimeData,
  salesByCategoryData,
  orderStatusData,
  inventoryStockData,
  onNavigateToTab,
  brokenSizeRuns = [],
  onStageFlashPromo,
  unitsInStock = 0,
  strandedUnits = 0,
  unfulfilledCount = 0,
  inTransitCount = 0,
  dateFilterLabel = 'last 30 days',
  exportMenu
}) {
  return (
    <div className="space-y-5">
      {/* 1. Connected KPI strip — one hairline grid, no cards */}
      <section
        aria-label="Key metrics"
        className="grid grid-cols-2 lg:grid-cols-4 border"
        style={{ borderColor: LINE, backgroundColor: CANVAS }}
      >
        <KpiCell
          label="Gross Revenue"
          value={formatCurrency(totalRevenue)}
          context={`${activeOrdersCount} consignments · ${dateFilterLabel}`}
        />
        <KpiCell
          label="Active Orders"
          value={activeOrdersCount}
          context={`${unfulfilledCount} unfulfilled · ${inTransitCount} in transit`}
          isLast={false}
        />
        <KpiCell
          label="Units in Stock"
          value={unitsInStock.toLocaleString()}
          context={
            lowStockVariants.length > 0
              ? `${lowStockVariants.length} variants at 5 or fewer`
              : 'no low-stock variants'
          }
          contextColor={lowStockVariants.length > 0 ? OCHRE : META}
        />
        <KpiCell
          label="Broken Size SKUs"
          value={brokenSizeRuns.length}
          context={
            brokenSizeRuns.length > 0
              ? `${strandedUnits} units stranded, awaiting markdown`
              : 'all size runs intact'
          }
          accent={brokenSizeRuns.length > 0 ? TERRA : INK}
          isLast
        />
      </section>

      {/* 2. Broken size runs alert strip — ochre left accent, ledger rows */}
      {brokenSizeRuns.length > 0 && (
        <section aria-label="Broken size runs" className="border" style={{ borderColor: LINE, borderLeft: `3px solid ${OCHRE}`, backgroundColor: CANVAS }}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 h-11 border-b" style={{ borderColor: LINE }}>
            <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: OCHRE }}>
              Broken size runs · {brokenSizeRuns.length} SKUs flagged
            </span>
            <span className="text-[11px]" style={{ color: META }}>
              Core sizes sold through; tail sizes stranded. Stage a clearance markdown per SKU.
            </span>
          </div>

          {/* Desktop column headings */}
          <div
            className="hidden lg:grid grid-cols-[minmax(0,2fr)_1fr_1.4fr_auto_auto] gap-4 px-4 py-2 text-[10px] uppercase tracking-wider font-bold border-b"
            style={{ color: META, borderColor: LINE, backgroundColor: PANEL }}
          >
            <span>Product / SKU</span>
            <span>Out of stock</span>
            <span>Stranded stock</span>
            <span className="text-center">Markdown</span>
            <span className="text-right">Action</span>
          </div>

          <div className="divide-y" style={{ borderColor: LINE }}>
            {brokenSizeRuns.map(item => (
              <div
                key={item.productId}
                className="px-4 py-3 grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_1fr_1.4fr_auto_auto] gap-2 lg:gap-4 lg:items-center text-xs"
              >
                <div className="min-w-0">
                  <span className="block font-semibold truncate" style={{ color: INK }}>{item.title}</span>
                  <span className="block text-[10px] uppercase tracking-wider mt-0.5 tabular-nums" style={{ color: META }}>
                    {item.sku}
                  </span>
                </div>
                <div className="font-semibold tabular-nums" style={{ color: TERRA }}>
                  {item.depletedSizes.join(', ')}
                </div>
                <div className="tabular-nums" style={{ color: INK }}>
                  {item.strandedSizes.map(s => `${s.size} (${s.qty})`).join(', ')}
                  <span style={{ color: META }}> · {item.totalStranded} units</span>
                </div>
                <div className="lg:text-center">
                  <span className="inline-flex h-6 items-center px-2 border text-[11px] font-bold tabular-nums" style={{ borderColor: LINE, color: OCHRE }}>
                    {item.suggestedDiscountPct}% off
                  </span>
                </div>
                <div className="lg:text-right">
                  <button
                    type="button"
                    onClick={() => onStageFlashPromo && onStageFlashPromo(item)}
                    className="w-full lg:w-auto h-8 px-3 text-[11px] font-bold uppercase tracking-wider border cursor-pointer transition-opacity hover:opacity-75"
                    style={{ borderColor: INK, color: INK, backgroundColor: CANVAS }}
                  >
                    Stage Flash Promo &rarr;
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Scope filters — one hairline toolbar row */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border px-4 py-3" style={{ borderColor: LINE, backgroundColor: CANVAS }}>
        <span className="text-[10px] uppercase tracking-wider font-bold" style={{ color: META }}>
          Scope
        </span>
        <div className="flex items-center border" style={{ borderColor: LINE }}>
          {[
            { label: '7d', value: '7' },
            { label: '14d', value: '14' },
            { label: '30d', value: '30' },
            { label: 'All', value: 'all' }
          ].map(d => {
            const isActive = dateFilter === d.value;
            return (
              <button
                key={d.value}
                type="button"
                onClick={() => setDateFilter(d.value)}
                className="h-7 px-3 text-[11px] font-semibold tabular-nums cursor-pointer border-r last:border-r-0 transition-colors"
                style={{
                  borderColor: LINE,
                  backgroundColor: isActive ? INK : 'transparent',
                  color: isActive ? CANVAS : META
                }}
              >
                {d.label}
              </button>
            );
          })}
        </div>
        <label className="flex items-center gap-2 text-[11px]" style={{ color: META }}>
          Category
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-7 px-2 border text-[11px] font-medium cursor-pointer focus:outline-none"
            style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
          >
            <option value="All">All</option>
            <option value="Tops">Tops</option>
            <option value="Bottoms">Bottoms</option>
            <option value="Outerwear">Outerwear</option>
            <option value="Footwear">Footwear</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-[11px]" style={{ color: META }}>
          Status
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-7 px-2 border text-[11px] font-medium cursor-pointer focus:outline-none"
            style={{ borderColor: LINE, color: INK, backgroundColor: CANVAS }}
          >
            <option value="All">All</option>
            <option value="pending">Pending</option>
            <option value="processing">Processing</option>
            <option value="shipped">In Transit</option>
            <option value="out_for_delivery">Out for Delivery</option>
            <option value="delivered">Delivered</option>
            <option value="refunded">Refunded</option>
          </select>
        </label>
        {exportMenu && <div className="ml-auto flex items-center gap-3">{exportMenu}<span className="text-[11px] tabular-nums" style={{ color: META }}>{filteredOrders.length} orders in scope{totalRefundedAmount > 0 && ` · ${formatCurrency(totalRefundedAmount)} refunded`}</span></div>}
        {!exportMenu && <span className="ml-auto text-[11px] tabular-nums" style={{ color: META }}>
          {filteredOrders.length} orders in scope
          {totalRefundedAmount > 0 && ` · ${formatCurrency(totalRefundedAmount)} refunded`}
        </span>}
      </div>

      {/* 4. Charts — 65/35 rows, hairline frames */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] gap-4">
        {/* Turnover over time */}
        <ChartFrame title="Turnover Over Time" note={formatCurrency(totalRevenue)}>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueOverTimeData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid stroke={LINE} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" stroke={LINE} tick={axisTick} tickLine={false} axisLine={{ stroke: LINE }} />
                <YAxis
                  stroke={LINE}
                  tick={axisTick}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(v) => (v >= 1000 ? `₱${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : `₱${v}`)}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  itemStyle={TOOLTIP_ITEM}
                  labelStyle={TOOLTIP_LABEL}
                  cursor={{ stroke: META, strokeWidth: 1, strokeDasharray: '3 3' }}
                  formatter={(val) => [formatCurrency(val), 'Revenue']}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke={INK}
                  strokeWidth={1.5}
                  fill={INK}
                  fillOpacity={0.07}
                  activeDot={{ r: 3, fill: INK, stroke: CANVAS, strokeWidth: 1 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartFrame>

        {/* Order status breakdown */}
        <ChartFrame title="Order Status" note={`${filteredOrders.length} orders`}>
          <div className="h-60 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={orderStatusData}
                  cx="50%"
                  cy="44%"
                  innerRadius={48}
                  outerRadius={74}
                  paddingAngle={2}
                  stroke={CANVAS}
                  strokeWidth={1}
                  dataKey="value"
                >
                  {orderStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  itemStyle={TOOLTIP_ITEM}
                  labelStyle={TOOLTIP_LABEL}
                  formatter={(val, name) => [`${val} orders`, name]}
                />
                <Legend
                  iconType="square"
                  iconSize={7}
                  wrapperStyle={{ paddingTop: '6px' }}
                  formatter={(val) => <span style={{ color: INK, fontSize: '10px', fontWeight: 600 }}>{val}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartFrame>

        {/* Sales by category */}
        <ChartFrame title="Sales by Division" note="gross + units">
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={salesByCategoryData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid stroke={LINE} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="category" stroke={LINE} tick={axisTick} tickLine={false} axisLine={{ stroke: LINE }} />
                <YAxis
                  stroke={LINE}
                  tick={axisTick}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(v) => (v >= 1000 ? `₱${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : `₱${v}`)}
                />
                <Tooltip
                  cursor={{ fill: PANEL, opacity: 0.5 }}
                  contentStyle={TOOLTIP_STYLE}
                  itemStyle={TOOLTIP_ITEM}
                  labelStyle={TOOLTIP_LABEL}
                  formatter={(val, name) => [name === 'revenue' ? formatCurrency(val) : `${val} units`, name === 'revenue' ? 'Revenue' : 'Units']}
                />
                <Bar dataKey="revenue" maxBarSize={36}>
                  {salesByCategoryData.map((_, index) => (
                    <Cell key={`cat-cell-${index}`} fill={[INK, TERRA, META, LINE][index % 4]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartFrame>

        {/* Variant inventory levels */}
        <ChartFrame title="Variant Inventory Levels" note="12 lowest">
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={inventoryStockData} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={LINE} strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" stroke={LINE} tick={axisTick} tickLine={false} axisLine={false} />
                <YAxis dataKey="shortName" type="category" stroke={INK} tick={{ fill: INK, fontSize: 10 }} tickLine={false} axisLine={false} width={88} />
                <Tooltip
                  cursor={{ fill: PANEL, opacity: 0.5 }}
                  contentStyle={TOOLTIP_STYLE}
                  itemStyle={TOOLTIP_ITEM}
                  labelStyle={TOOLTIP_LABEL}
                  formatter={(val, _, item) => [`${val} units`, item.payload.name]}
                />
                <Bar dataKey="stock" barSize={12}>
                  {inventoryStockData.map((entry, index) => (
                    <Cell key={`stock-cell-${index}`} fill={entry.stock === 0 ? TERRA : entry.isLow ? OCHRE : INK} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartFrame>
      </div>

      {/* 5. Low-stock pointer — single line, progressive disclosure to Inventory */}
      {lowStockVariants.length > 0 && (
        <div className="flex items-center justify-between border px-4 py-2.5 text-xs" style={{ borderColor: LINE, backgroundColor: CANVAS }}>
          <span style={{ color: INK }}>
            <span className="inline-block w-1.5 h-1.5 mr-2 align-middle" style={{ backgroundColor: OCHRE }} />
            <span className="font-semibold tabular-nums">{lowStockVariants.length}</span> variants are at
            5 units or fewer, <span className="font-semibold tabular-nums">{lowStockVariants.filter(v => v.stockCount === 0).length}</span> of them sold out.
          </span>
          {onNavigateToTab && (
            <button
              type="button"
              onClick={() => onNavigateToTab('inventory')}
              className="text-[11px] font-bold uppercase tracking-wider cursor-pointer hover:opacity-70 transition-opacity whitespace-nowrap ml-4"
              style={{ color: INK }}
            >
              Open Inventory &rarr;
            </button>
          )}
        </div>
      )}
    </div>
  );
}
