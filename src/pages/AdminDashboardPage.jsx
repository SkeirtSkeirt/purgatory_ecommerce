import React, { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CaretDown } from '@phosphor-icons/react';
import { useStore } from '../context/StoreContext';
import { exportToCSV, exportToXLSX, exportToXML, exportToTSV } from '../lib/exportUtils';
import { detectBrokenSizeRuns } from '../lib/sizeSkewEngine';
import ConsignmentTrackingModal from '../components/ConsignmentTrackingModal';

// Modular Tab Components
import AdminOverviewTab from '../components/admin/AdminOverviewTab';
import AdminOrdersTab from '../components/admin/AdminOrdersTab';
import AdminInventoryTab from '../components/admin/AdminInventoryTab';
import AdminLogisticsTab from '../components/admin/AdminLogisticsTab';
import AdminPromotionsTab from '../components/admin/AdminPromotionsTab';

// Ledger palette tokens (shared by admin child components)
export const OPS = {
  canvas: '#F5F3EE',
  panel: '#EBE8E1',
  ink: '#1A1918',
  meta: '#6E6A63',
  line: '#D6D2C9',
  forest: '#2D5A3C',
  ochre: '#9A6715',
  terra: '#9E3328'
};

export default function AdminDashboardPage() {
  const {
    orders,
    products,
    refundOrder,
    updateOrderStatus,
    updateVariantStock,
    addNewProduct,
    updateProduct,
    deleteProduct,
    lowStockVariants,
    saleConfig,
    setSaleConfig,
    coupons,
    setCoupons,
    updateProductSale
  } = useStore();

  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'overview';

  const handleTabChange = (newTab) => {
    setSearchParams({ tab: newTab });
  };

  // Broken size runs (dead-stock detection) + staged promo hand-off to the
  // Promotions tab. Staging only carries the pre-fill payload into the promo
  // form; nothing is published until the admin submits there.
  const brokenSizeRuns = useMemo(() => detectBrokenSizeRuns(products), [products]);
  const [stagedPromo, setStagedPromo] = useState(null);

  const handleStageFlashPromo = (flagged) => {
    if (!flagged) return;
    const strandedSummary = flagged.strandedSizes.map(s => `${s.size} x${s.qty}`).join(', ');
    setStagedPromo({
      productId: flagged.productId,
      title: flagged.title,
      sku: flagged.sku,
      discountPercent: flagged.suggestedDiscountPct,
      durationMinutes: 60,
      note: `Broken size clearance (${strandedSummary})`
    });
    handleTabChange('promotions');
  };

  // Shared interactive filters (Overview tab + exports stay bound to these)
  const [dateFilter, setDateFilter] = useState('30'); // '7' | '14' | '30' | 'all'
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Export dropdown state
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState('');
  const [selectedAdminTrackingOrder, setSelectedAdminTrackingOrder] = useState(null);

  // Warehouse totals for the KPI strip
  const unitsInStock = useMemo(
    () => products.reduce(
      (sum, p) => sum + (p.variants?.reduce((s, v) => s + Number(v.stock_count || 0), 0) || 0),
      0
    ),
    [products]
  );
  const strandedUnits = useMemo(
    () => brokenSizeRuns.reduce((s, r) => s + r.totalStranded, 0),
    [brokenSizeRuns]
  );
  const unfulfilledCount = useMemo(
    () => orders.filter(o => o.status !== 'delivered' && o.status !== 'refunded').length,
    [orders]
  );
  const inTransitCount = useMemo(
    () => orders.filter(o => o.status === 'shipped' || o.status === 'out_for_delivery').length,
    [orders]
  );

  // Filtered orders dataset (linked across charts + exports)
  const filteredOrders = useMemo(() => {
    const now = new Date();
    const daysLimit = dateFilter === 'all' ? Infinity : parseInt(dateFilter, 10);
    const cutoffDate = new Date(now.getTime() - daysLimit * 24 * 60 * 60 * 1000);

    return orders.filter(order => {
      const orderDate = new Date(order.created_at);
      if (dateFilter !== 'all' && orderDate < cutoffDate) return false;
      if (statusFilter !== 'All' && order.status !== statusFilter) return false;
      if (categoryFilter !== 'All') {
        const hasCategoryItem = order.items?.some(it => it.category === categoryFilter);
        if (!hasCategoryItem) return false;
      }
      return true;
    });
  }, [orders, dateFilter, statusFilter, categoryFilter]);

  const totalRevenue = useMemo(() => {
    return filteredOrders
      .filter(o => o.status !== 'refunded')
      .reduce((sum, o) => sum + Number(o.total_amount), 0);
  }, [filteredOrders]);

  const totalRefundedAmount = useMemo(() => {
    return filteredOrders
      .filter(o => o.status === 'refunded')
      .reduce((sum, o) => sum + Number(o.total_amount), 0);
  }, [filteredOrders]);

  const activeOrdersCount = useMemo(() => {
    return filteredOrders.filter(o => o.status !== 'refunded').length;
  }, [filteredOrders]);

  // Chart 1: revenue & order volume over time
  const revenueOverTimeData = useMemo(() => {
    const dayMap = {};
    filteredOrders.forEach(o => {
      const day = new Date(o.created_at).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
      });
      if (!dayMap[day]) {
        dayMap[day] = { date: day, revenue: 0, orders: 0, rawDate: new Date(o.created_at) };
      }
      if (o.status !== 'refunded') {
        dayMap[day].revenue += Number(o.total_amount);
      }
      dayMap[day].orders += 1;
    });
    return Object.values(dayMap).sort((a, b) => a.rawDate - b.rawDate);
  }, [filteredOrders]);

  // Chart 2: sales by category
  const salesByCategoryData = useMemo(() => {
    const categories = ['Tops', 'Bottoms', 'Outerwear', 'Footwear'];
    const map = {
      Tops: { category: 'Tops', revenue: 0, units: 0 },
      Bottoms: { category: 'Bottoms', revenue: 0, units: 0 },
      Outerwear: { category: 'Outerwear', revenue: 0, units: 0 },
      Footwear: { category: 'Footwear', revenue: 0, units: 0 },
    };
    filteredOrders.forEach(order => {
      if (order.status === 'refunded') return;
      order.items?.forEach(item => {
        const cat = item.category || 'Tops';
        if (map[cat]) {
          map[cat].revenue += Number(item.unit_price) * item.quantity;
          map[cat].units += item.quantity;
        }
      });
    });
    return categories.map(c => map[c]);
  }, [filteredOrders]);

  // Chart 3: order status breakdown (ledger palette)
  const orderStatusData = useMemo(() => {
    const counts = { delivered: 0, out_for_delivery: 0, shipped: 0, processing: 0, pending: 0, refunded: 0 };
    filteredOrders.forEach(o => {
      if (counts[o.status] !== undefined) counts[o.status] += 1;
    });
    return [
      { name: 'Delivered', value: counts.delivered, color: OPS.forest },
      { name: 'Out for Delivery', value: counts.out_for_delivery, color: OPS.ochre },
      { name: 'In Transit', value: counts.shipped, color: OPS.ink },
      { name: 'Processing', value: counts.processing, color: OPS.meta },
      { name: 'Pending', value: counts.pending, color: OPS.line },
      { name: 'Refunded', value: counts.refunded, color: OPS.terra },
    ].filter(item => item.value > 0);
  }, [filteredOrders]);

  // Chart 4: inventory levels
  const inventoryStockData = useMemo(() => {
    const list = [];
    products.forEach(p => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return;
      p.variants?.forEach(v => {
        list.push({
          name: `${p.name.split(' ')[0]} ${v.size} (${v.color_name})`,
          shortName: `${p.name.slice(0, 10)}.. ${v.size}`,
          stock: v.stock_count,
          category: p.category,
          isLow: v.stock_count <= 5
        });
      });
    });
    return list.sort((a, b) => a.stock - b.stock).slice(0, 12);
  }, [products, categoryFilter]);

  // Exportable flat order records
  const exportableData = useMemo(() => {
    return filteredOrders.map(order => ({
      order_id: order.id,
      date: new Date(order.created_at).toISOString().split('T')[0],
      customer_name: order.customer_name,
      customer_email: order.customer_email,
      payment_method: order.payment_method,
      payment_status: order.payment_status,
      fulfillment_status: order.status,
      items_count: order.items?.reduce((acc, i) => acc + i.quantity, 0) || 0,
      total_amount: Number(Number(order.total_amount || 0).toFixed(2)),
      shipping_address: order.shipping_address
    }));
  }, [filteredOrders]);

  const handleExport = async (format) => {
    setIsExportOpen(false);
    if (format !== 'xlsx' && !exportableData.length) {
      setExportNotice('No order records match the current filter.');
      setTimeout(() => setExportNotice(''), 4000);
      return;
    }

    const baseFilename = `purgatory_operations_${new Date().toISOString().split('T')[0]}`;
    try {
      if (format === 'xlsx') {
        await exportToXLSX(
          {
            orders: filteredOrders,
            products,
            saleConfig,
            coupons,
            salesByCategory: salesByCategoryData,
            inTransitCount,
            filters: { dateFilter, categoryFilter, statusFilter }
          },
          `${baseFilename}.xlsx`
        );
        setExportNotice(
          `Workbook exported (4 sheets, ${filteredOrders.length} orders, ${products.length} products)`
        );
      } else {
        if (format === 'csv') exportToCSV(exportableData, `${baseFilename}.csv`);
        if (format === 'tsv') exportToTSV(exportableData, `${baseFilename}.tsv`);
        if (format === 'xml') exportToXML(exportableData, 'Orders', 'Order', `${baseFilename}.xml`);
        setExportNotice(`${exportableData.length} records exported as ${format.toUpperCase()}`);
      }
      setTimeout(() => setExportNotice(''), 4000);
    } catch (err) {
      console.error('Export failed:', err);
      setExportNotice(`Export failed (${format.toUpperCase()}).`);
      setTimeout(() => setExportNotice(''), 4000);
    }
  };

  const ExportMenu = (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsExportOpen(prev => !prev)}
        className="h-8 px-3 border text-[11px] font-semibold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
        style={{ borderColor: OPS.line, color: OPS.ink, backgroundColor: OPS.canvas }}
      >
        <span>Export</span>
        <CaretDown size={11} weight="bold" style={{ color: OPS.meta }} />
      </button>
      {isExportOpen && (
        <div
          className="absolute right-0 mt-px w-56 border z-40 text-[11px]"
          style={{ backgroundColor: OPS.canvas, borderColor: OPS.line }}
        >
          <div className="px-3 py-2 border-b uppercase tracking-wider font-bold" style={{ color: OPS.meta, borderColor: OPS.line, backgroundColor: OPS.panel }}>
            {exportableData.length} records in scope
          </div>
          {[
            { fmt: 'xlsx', label: 'Excel workbook (.xlsx)' },
            { fmt: 'csv', label: 'Comma-separated (.csv)' },
            { fmt: 'tsv', label: 'Tab-separated (.tsv)' },
            { fmt: 'xml', label: 'XML schema (.xml)' }
          ].map(opt => (
            <button
              key={opt.fmt}
              type="button"
              onClick={() => handleExport(opt.fmt)}
              className="w-full text-left px-3 py-2.5 font-medium cursor-pointer hover:opacity-70 transition-opacity"
              style={{ color: OPS.ink }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Export confirmation toast (outside zoom context to keep fixed positioning) */}
      {exportNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 right-4 sm:right-6 z-50 border text-xs max-w-xs px-4 py-3"
          style={{
            backgroundColor: OPS.canvas,
            borderColor: OPS.forest,
            borderLeftWidth: 3,
            color: OPS.ink
          }}
        >
          <span className="block text-[10px] font-bold uppercase tracking-wider mb-0.5" style={{ color: OPS.forest }}>
            Export complete
          </span>
          {exportNotice}
        </div>
      )}

      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10" style={{ zoom: 1.1 }}>
      {/* Tab views */}
      <div className="mt-3">
        {currentTab === 'overview' && (
          <AdminOverviewTab
            dateFilter={dateFilter}
            setDateFilter={setDateFilter}
            categoryFilter={categoryFilter}
            setCategoryFilter={setCategoryFilter}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            totalRevenue={totalRevenue}
            activeOrdersCount={activeOrdersCount}
            filteredOrders={filteredOrders}
            lowStockVariants={lowStockVariants}
            totalRefundedAmount={totalRefundedAmount}
            revenueOverTimeData={revenueOverTimeData}
            salesByCategoryData={salesByCategoryData}
            orderStatusData={orderStatusData}
            inventoryStockData={inventoryStockData}
            onNavigateToTab={handleTabChange}
            brokenSizeRuns={brokenSizeRuns}
            onStageFlashPromo={handleStageFlashPromo}
            unitsInStock={unitsInStock}
            strandedUnits={strandedUnits}
            unfulfilledCount={unfulfilledCount}
            inTransitCount={inTransitCount}
            dateFilterLabel={dateFilter === 'all' ? 'all time' : `last ${dateFilter} days`}
            exportMenu={ExportMenu}
          />
        )}

        {currentTab === 'orders' && (
          <AdminOrdersTab
            orders={orders}
            updateOrderStatus={updateOrderStatus}
            refundOrder={refundOrder}
            onOpenTrackingModal={(order) => setSelectedAdminTrackingOrder(order)}
            exportMenu={ExportMenu}
          />
        )}

        {currentTab === 'inventory' && (
          <AdminInventoryTab
            products={products}
            updateVariantStock={updateVariantStock}
            lowStockVariants={lowStockVariants}
            addNewProduct={addNewProduct}
            updateProduct={updateProduct}
            deleteProduct={deleteProduct}
          />
        )}

        {currentTab === 'logistics' && (
          <AdminLogisticsTab
            orders={orders}
            updateOrderStatus={updateOrderStatus}
            onOpenTrackingModal={(order) => setSelectedAdminTrackingOrder(order)}
          />
        )}

        {currentTab === 'promotions' && (
          <AdminPromotionsTab
            saleConfig={saleConfig}
            setSaleConfig={setSaleConfig}
            coupons={coupons}
            setCoupons={setCoupons}
            products={products}
            updateProductSale={updateProductSale}
            stagedPromo={stagedPromo}
            onClearStagedPromo={() => setStagedPromo(null)}
          />
        )}
      </div>

      </div>

      {/* Consignment tracking inspector modal (outside zoom for correct fixed positioning) */}
      <ConsignmentTrackingModal
        order={orders.find(o => o.id === selectedAdminTrackingOrder?.id) || selectedAdminTrackingOrder}
        isOpen={Boolean(selectedAdminTrackingOrder)}
        onClose={() => setSelectedAdminTrackingOrder(null)}
      />
    </>
  );
}
