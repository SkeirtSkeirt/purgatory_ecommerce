import writeXlsxFile from 'write-excel-file/browser';
import { calculateEffectiveProductPrice } from './pricing';

/**
 * Client-side data export utility supporting CSV, TSV, XML, and XLSX
 * Complies with strict client-side export requirements
 */

export const exportToCSV = (data, filename = 'purgatory-sales-report.csv') => {
  if (!data || !data.length) return;
  const headers = Object.keys(data[0]);
  const rows = data.map(row => 
    headers.map(header => {
      const val = row[header] ?? '';
      const stringVal = String(val).replace(/"/g, '""');
      return `"${stringVal}"`;
    }).join(',')
  );
  const csvContent = [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
};

export const exportToTSV = (data, filename = 'purgatory-sales-report.tsv') => {
  if (!data || !data.length) return;
  const headers = Object.keys(data[0]);
  const rows = data.map(row => 
    headers.map(header => {
      const val = row[header] ?? '';
      return String(val).replace(/\t/g, ' ');
    }).join('\t')
  );
  const tsvContent = [headers.join('\t'), ...rows].join('\r\n');
  const blob = new Blob([tsvContent], { type: 'text/tab-separated-values;charset=utf-8;' });
  triggerDownload(blob, filename);
};

export const exportToXML = (data, rootName = 'Orders', rowName = 'Order', filename = 'purgatory-sales-report.xml') => {
  if (!data || !data.length) return;
  const headers = Object.keys(data[0]);
  
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<${rootName}>\n`;
  data.forEach(row => {
    xml += `  <${rowName}>\n`;
    headers.forEach(header => {
      const cleanHeader = header.replace(/[^a-zA-Z0-9_]/g, '_');
      const val = String(row[header] ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      xml += `    <${cleanHeader}>${val}</${cleanHeader}>\n`;
    });
    xml += `  </${rowName}>\n`;
  });
  xml += `</${rootName}>`;
  
  const blob = new Blob([xml], { type: 'application/xml;charset=utf-8;' });
  triggerDownload(blob, filename);
};

const XLSX_WORKBOOK_OPTIONS = {
  fontFamily: 'Calibri',
  fontSize: 10
};

function makeBannerRows(title, subtitle, totalColumns) {
  const titleRow = [
    {
      value: title,
      type: String,
      columnSpan: totalColumns,
      fontWeight: 'bold',
      fontSize: 12,
      backgroundColor: '#0C0C0B',
      textColor: '#FAF9F7',
      align: 'left',
      alignVertical: 'center',
      height: 30
    },
    ...Array(Math.max(0, totalColumns - 1)).fill(null)
  ];

  const metaRow = [
    {
      value: subtitle,
      type: String,
      columnSpan: totalColumns,
      fontStyle: 'italic',
      fontSize: 9,
      backgroundColor: '#F2F1EE',
      textColor: '#575654',
      align: 'left',
      alignVertical: 'center',
      height: 20,
      bottomBorderStyle: 'thin',
      bottomBorderColor: '#D6D4CE'
    },
    ...Array(Math.max(0, totalColumns - 1)).fill(null)
  ];

  return [titleRow, metaRow];
}

function makeTableHeaderRow(columns) {
  return columns.map(col => ({
    value: col.label.toUpperCase(),
    type: String,
    fontWeight: 'bold',
    fontSize: 10,
    backgroundColor: '#E8E6E1',
    textColor: '#1C1C1B',
    align: col.align || 'left',
    alignVertical: 'center',
    height: 26,
    borderStyle: 'thin',
    borderColor: '#D6D4CE',
    bottomBorderStyle: 'medium',
    bottomBorderColor: '#1C1C1B'
  }));
}

function makeDataCell(col, rawVal, rowBg) {
  const baseStyle = {
    backgroundColor: rowBg,
    textColor: '#1C1C1B',
    alignVertical: 'center',
    borderStyle: 'thin',
    borderColor: '#E5E4E0',
    height: 22
  };

  const isNumericCol = col.type === Number || col.isCurrency || col.isInteger;
  const numericVal =
    typeof rawVal === 'number'
      ? rawVal
      : isNumericCol && rawVal !== '' && rawVal !== null && rawVal !== undefined && !Number.isNaN(Number(rawVal))
        ? Number(rawVal)
        : null;

  if (numericVal !== null) {
    return {
      ...baseStyle,
      value: numericVal,
      type: Number,
      align: col.align || 'right',
      format: col.format || (col.isCurrency ? '#,##0.00' : col.isInteger ? '0' : undefined)
    };
  }

  return {
    ...baseStyle,
    value: String(rawVal ?? ''),
    type: String,
    align: col.align || 'left',
    wrap: Boolean(col.wrap)
  };
}

function makeSummaryRow(columns, summaryValues) {
  return columns.map((col, idx) => {
    const baseSummary = {
      fontWeight: 'bold',
      backgroundColor: '#F2F1EE',
      textColor: '#0C0C0B',
      alignVertical: 'center',
      height: 24,
      topBorderStyle: 'medium',
      topBorderColor: '#1C1C1B',
      bottomBorderStyle: 'double',
      bottomBorderColor: '#1C1C1B',
      leftBorderStyle: 'thin',
      leftBorderColor: '#E5E4E0',
      rightBorderStyle: 'thin',
      rightBorderColor: '#E5E4E0'
    };

    const val = summaryValues[col.key];
    if (val !== undefined && val !== null) {
      if (typeof val === 'number') {
        return {
          ...baseSummary,
          value: val,
          type: Number,
          align: col.align || 'right',
          format: col.format || (col.isCurrency ? '#,##0.00' : col.isInteger ? '0' : undefined)
        };
      }
      return { ...baseSummary, value: String(val), type: String, align: col.align || 'left' };
    }

    if (idx === 0) {
      return { ...baseSummary, value: 'TOTAL', type: String, align: 'left' };
    }
    return { ...baseSummary, value: '', type: String };
  });
}

function buildStyledSheet({ sheetName, title, subtitle, columns, rows, summaryValues = null, extraRows = [] }) {
  const totalColumns = columns.length;
  const bannerRows = makeBannerRows(title, subtitle, totalColumns);
  const headerRow = makeTableHeaderRow(columns);
  const dataRows = rows.map((row, rowIndex) => {
    const rowBg = rowIndex % 2 === 1 ? '#FAF9F7' : '#FFFFFF';
    return columns.map(col => makeDataCell(col, row[col.key], rowBg));
  });

  const summaryRows = summaryValues ? [makeSummaryRow(columns, summaryValues)] : [];

  return {
    sheet: sheetName,
    orientation: 'landscape',
    stickyRowsCount: 3,
    showGridLines: true,
    columns: columns.map(col => ({ width: col.width || 18 })),
    data: [...bannerRows, headerRow, ...dataRows, ...summaryRows, ...extraRows]
  };
}

function buildExecutiveSummarySheet({ orders, products, saleConfig, coupons, salesByCategory, inTransitCount, filters, generatedStamp }) {
  const activeOrders = orders.filter(o => o.status !== 'refunded');
  const refundedOrders = orders.filter(o => o.status === 'refunded');
  const netRevenue = activeOrders.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
  const refundedAmount = refundedOrders.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
  const grossVolume = netRevenue + refundedAmount;
  const totalDiscounts = activeOrders.reduce((sum, o) => sum + (Number(o.discount_amount) || 0), 0);
  const totalUnitsSold = activeOrders.reduce(
    (sum, o) => sum + (o.items?.reduce((acc, i) => acc + (Number(i.quantity) || 0), 0) || 0),
    0
  );
  const avgOrderValue = activeOrders.length > 0 ? netRevenue / activeOrders.length : 0;

  let totalVariants = 0;
  let totalStockUnits = 0;
  let totalInventoryValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  products.forEach(p => {
    const effective = calculateEffectiveProductPrice(p, saleConfig);
    (p.variants || []).forEach(v => {
      const qty = Number(v.stock_count) || 0;
      totalVariants += 1;
      totalStockUnits += qty;
      totalInventoryValue += qty * effective.currentPrice;
      if (qty === 0) outOfStockCount += 1;
      if (qty <= 5) lowStockCount += 1;
    });
  });

  const activeCoupons = (coupons || []).filter(c => c.active !== false);
  const filterLabel = filters
    ? `Date: ${filters.dateFilter === 'all' ? 'All Time' : `Last ${filters.dateFilter}d`} · Category: ${filters.categoryFilter || 'All'} · Status: ${filters.statusFilter || 'All'}`
    : 'All Records';

  const columns = [
    { key: 'metric', label: 'Metric', width: 34, align: 'left' },
    { key: 'value', label: 'Value', width: 22, align: 'right' },
    { key: 'notes', label: 'Details / Scope', width: 46, align: 'left' }
  ];

  const kpiRows = [
    { metric: 'Net Revenue (PHP)', value: Number(netRevenue.toFixed(2)), format: '#,##0.00', notes: 'Active non-refunded orders within selected filters' },
    { metric: 'Gross Order Volume (PHP)', value: Number(grossVolume.toFixed(2)), format: '#,##0.00', notes: 'Combined value of active + refunded orders' },
    { metric: 'Total Refunded (PHP)', value: Number(refundedAmount.toFixed(2)), format: '#,##0.00', notes: `${refundedOrders.length} refunded order(s)` },
    { metric: 'Total Promo Discounts (PHP)', value: Number(totalDiscounts.toFixed(2)), format: '#,##0.00', notes: 'Coupon & promo deductions applied on active orders' },
    { metric: 'Active Orders', value: activeOrders.length, format: '0', notes: `${orders.length} total filtered orders` },
    { metric: 'Total Pieces Sold', value: totalUnitsSold, format: '0', notes: 'Total garment units across active orders' },
    { metric: 'Average Order Value (PHP)', value: Number(avgOrderValue.toFixed(2)), format: '#,##0.00', notes: 'Net revenue divided by active orders' },
    { metric: 'In-Transit Parcels', value: inTransitCount ?? 0, format: '0', notes: 'Orders currently Shipped or Out for Delivery' },
    { metric: 'Catalog Products', value: products.length, format: '0', notes: `${totalVariants} total color/size variants` },
    { metric: 'Total Inventory Units', value: totalStockUnits, format: '0', notes: 'Available units across all warehouse variants' },
    { metric: 'Retail Inventory Value (PHP)', value: Number(totalInventoryValue.toFixed(2)), format: '#,##0.00', notes: 'Current effective price multiplied by stock count' },
    { metric: 'Low-Stock Variants (<= 5)', value: lowStockCount, format: '0', notes: `${outOfStockCount} variant(s) completely out of stock` },
    {
      metric: 'Storewide Flash Sale',
      value: saleConfig?.isEnabled ? `${saleConfig.percentage || 0}% OFF` : 'Inactive',
      notes: saleConfig?.isEnabled
        ? `Category: ${saleConfig.targetCategory || 'All'}`
        : 'No storewide flash sale active'
    },
    { metric: 'Active Promo Coupons', value: activeCoupons.length, format: '0', notes: `${(coupons || []).length} total coupon(s) configured` }
  ];

  // Build custom rows so each KPI value keeps its specific number format
  const bannerRows = makeBannerRows(
    'PURGATORY ATELIER — EXECUTIVE OPERATIONS SUMMARY',
    `Generated: ${generatedStamp}   |   Filters: ${filterLabel}`,
    columns.length
  );
  const headerRow = makeTableHeaderRow(columns);
  const formattedKpiRows = kpiRows.map((row, idx) => {
    const rowBg = idx % 2 === 1 ? '#FAF9F7' : '#FFFFFF';
    return [
      makeDataCell(columns[0], row.metric, rowBg),
      makeDataCell({ ...columns[1], format: row.format }, row.value, rowBg),
      makeDataCell(columns[2], row.notes, rowBg)
    ];
  });

  // Append Category Breakdown sub-table
  const categorySectionRows = [];
  if (salesByCategory && salesByCategory.length > 0) {
    categorySectionRows.push([null, null, null]);
    categorySectionRows.push([
      {
        value: 'SALES BY CATEGORY (ACTIVE ORDERS)',
        type: String,
        columnSpan: 3,
        fontWeight: 'bold',
        fontSize: 10,
        backgroundColor: '#0C0C0B',
        textColor: '#FAF9F7',
        align: 'left',
        alignVertical: 'center',
        height: 24
      },
      null,
      null
    ]);
    categorySectionRows.push(
      makeTableHeaderRow([
        { key: 'category', label: 'Category', align: 'left' },
        { key: 'revenue', label: 'Net Revenue (PHP)', align: 'right' },
        { key: 'units', label: 'Units Sold', align: 'right' }
      ])
    );
    salesByCategory.forEach((cat, idx) => {
      const rowBg = idx % 2 === 1 ? '#FAF9F7' : '#FFFFFF';
      categorySectionRows.push([
        makeDataCell({ align: 'left' }, cat.category, rowBg),
        makeDataCell({ align: 'right', isCurrency: true }, Number((cat.revenue || 0).toFixed(2)), rowBg),
        makeDataCell({ align: 'right', isInteger: true }, Number(cat.units || 0), rowBg)
      ]);
    });
  }

  return {
    sheet: 'Executive Summary',
    orientation: 'landscape',
    stickyRowsCount: 3,
    showGridLines: true,
    columns: columns.map(col => ({ width: col.width })),
    data: [...bannerRows, headerRow, ...formattedKpiRows, ...categorySectionRows]
  };
}

function buildOrdersLedgerSheet(orders, generatedStamp) {
  const columns = [
    { key: 'order_id', label: 'Order ID', width: 22, align: 'left' },
    { key: 'date', label: 'Order Date', width: 14, align: 'center' },
    { key: 'customer_name', label: 'Customer Name', width: 24, align: 'left' },
    { key: 'customer_email', label: 'Customer Email', width: 28, align: 'left' },
    { key: 'payment_method', label: 'Payment Method', width: 18, align: 'center' },
    { key: 'payment_status', label: 'Payment Status', width: 16, align: 'center' },
    { key: 'fulfillment_status', label: 'Fulfillment', width: 16, align: 'center' },
    { key: 'items_count', label: 'Items', width: 10, align: 'right', isInteger: true },
    { key: 'discount_amount', label: 'Discount (PHP)', width: 15, align: 'right', isCurrency: true },
    { key: 'total_amount', label: 'Total (PHP)', width: 16, align: 'right', isCurrency: true },
    { key: 'shipping_address', label: 'Shipping Address', width: 38, align: 'left', wrap: true }
  ];

  const rows = orders.length
    ? orders.map(order => ({
        order_id: order.id,
        date: new Date(order.created_at).toISOString().split('T')[0],
        customer_name: order.customer_name || 'Guest',
        customer_email: order.customer_email || '',
        payment_method: order.payment_method || 'COD',
        payment_status: order.payment_status || 'paid',
        fulfillment_status: (order.status || 'pending').replace(/_/g, ' '),
        items_count: order.items?.reduce((acc, i) => acc + (Number(i.quantity) || 0), 0) || 0,
        discount_amount: Number(Number(order.discount_amount || 0).toFixed(2)),
        total_amount: Number(Number(order.total_amount || 0).toFixed(2)),
        shipping_address: order.shipping_address || ''
      }))
    : [{ order_id: 'No orders match current filters', items_count: 0, discount_amount: 0, total_amount: 0 }];

  const totalItems = rows.reduce((sum, r) => sum + (Number(r.items_count) || 0), 0);
  const totalDiscount = rows.reduce((sum, r) => sum + (Number(r.discount_amount) || 0), 0);
  const totalAmount = rows.reduce((sum, r) => sum + (Number(r.total_amount) || 0), 0);

  return buildStyledSheet({
    sheetName: 'Orders Ledger',
    title: 'PURGATORY ATELIER — ORDERS & CONSIGNMENTS LEDGER',
    subtitle: `Generated: ${generatedStamp}   |   Orders Listed: ${orders.length}`,
    columns,
    rows,
    summaryValues: {
      items_count: totalItems,
      discount_amount: Number(totalDiscount.toFixed(2)),
      total_amount: Number(totalAmount.toFixed(2))
    }
  });
}

function buildInventoryMatrixSheet(products, saleConfig, generatedStamp) {
  const columns = [
    { key: 'product_id', label: 'Product ID', width: 22, align: 'left' },
    { key: 'product_name', label: 'Garment Name', width: 28, align: 'left' },
    { key: 'category', label: 'Category', width: 15, align: 'center' },
    { key: 'color_name', label: 'Color', width: 16, align: 'center' },
    { key: 'size', label: 'Size', width: 10, align: 'center' },
    { key: 'base_price', label: 'Base Price (PHP)', width: 17, align: 'right', isCurrency: true },
    { key: 'discount_percent', label: 'Sale (%)', width: 12, align: 'right', isInteger: true },
    { key: 'effective_price', label: 'Effective Price (PHP)', width: 20, align: 'right', isCurrency: true },
    { key: 'stock_count', label: 'Stock Count', width: 14, align: 'right', isInteger: true },
    { key: 'stock_value', label: 'Stock Value (PHP)', width: 18, align: 'right', isCurrency: true },
    { key: 'stock_status', label: 'Stock Status', width: 16, align: 'center' }
  ];

  const rows = [];
  products.forEach(product => {
    const effective = calculateEffectiveProductPrice(product, saleConfig);
    (product.variants || []).forEach(variant => {
      const qty = Number(variant.stock_count) || 0;
      const status = qty === 0 ? 'Out of Stock' : qty <= 5 ? 'Low Stock' : 'In Stock';
      rows.push({
        product_id: product.id,
        product_name: product.name,
        category: product.category || '',
        color_name: variant.color_name || 'Default',
        size: variant.size || '',
        base_price: Number(effective.originalPrice.toFixed(2)),
        discount_percent: Number(effective.discountPercent || 0),
        effective_price: Number(effective.currentPrice.toFixed(2)),
        stock_count: qty,
        stock_value: Number((qty * effective.currentPrice).toFixed(2)),
        stock_status: status
      });
    });
  });

  const safeRows = rows.length ? rows : [{ product_id: 'No inventory variants found', stock_count: 0, stock_value: 0 }];
  const totalStock = safeRows.reduce((sum, r) => sum + (Number(r.stock_count) || 0), 0);
  const totalValue = safeRows.reduce((sum, r) => sum + (Number(r.stock_value) || 0), 0);

  return buildStyledSheet({
    sheetName: 'Inventory Matrix',
    title: 'PURGATORY ATELIER — VARIANT STOCK & INVENTORY MATRIX',
    subtitle: `Generated: ${generatedStamp}   |   Products: ${products.length}   |   Variants: ${rows.length}`,
    columns,
    rows: safeRows,
    summaryValues: {
      stock_count: totalStock,
      stock_value: Number(totalValue.toFixed(2))
    }
  });
}

function buildPromotionsSheet(saleConfig, coupons, generatedStamp) {
  const columns = [
    { key: 'type', label: 'Promotion Type', width: 22, align: 'left' },
    { key: 'identifier', label: 'Code / Scope', width: 22, align: 'left' },
    { key: 'discount_percent', label: 'Discount (%)', width: 15, align: 'right', isInteger: true },
    { key: 'status', label: 'Status', width: 14, align: 'center' },
    { key: 'details', label: 'Details', width: 40, align: 'left' }
  ];

  const rows = [
    {
      type: 'Storewide Flash Sale',
      identifier: saleConfig?.targetCategory || 'All Categories',
      discount_percent: Number(saleConfig?.percentage || 0),
      status: saleConfig?.isEnabled ? 'Active' : 'Inactive',
      details: saleConfig?.endsAt
        ? `Ends: ${new Date(Number(saleConfig.endsAt)).toLocaleString('en-US')}`
        : 'No expiration timer set'
    },
    ...(coupons || []).map(c => ({
      type: 'Promo Coupon',
      identifier: c.code,
      discount_percent: Number(c.discountPercent ?? c.discount ?? 0),
      status: c.active === false ? 'Inactive' : 'Active',
      details: c.label || 'Checkout promo voucher'
    }))
  ];

  return buildStyledSheet({
    sheetName: 'Promotions & Coupons',
    title: 'PURGATORY ATELIER — PROMOTIONS & COUPON ENGINE',
    subtitle: `Generated: ${generatedStamp}   |   Total Entries: ${rows.length}`,
    columns,
    rows
  });
}

export const exportToXLSX = async (payload, filename = 'purgatory-sales-report.xlsx') => {
  if (!payload) return;

  const safeFilename = filename.toLowerCase().endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  const generatedStamp = new Date().toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  // Backwards-compatible flat array support
  if (Array.isArray(payload)) {
    if (!payload.length) return;
    const headers = Object.keys(payload[0]);
    const columns = headers.map(h => ({
      key: h,
      label: h.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
      width: 20,
      align: typeof payload[0][h] === 'number' ? 'right' : 'left'
    }));
    const sheet = buildStyledSheet({
      sheetName: 'Report',
      title: 'PURGATORY ATELIER — DATA EXPORT',
      subtitle: `Generated: ${generatedStamp}   |   Records: ${payload.length}`,
      columns,
      rows: payload
    });
    await writeXlsxFile([sheet], XLSX_WORKBOOK_OPTIONS).toFile(safeFilename);
    return;
  }

  const {
    orders = [],
    products = [],
    saleConfig = null,
    coupons = [],
    salesByCategory = [],
    inTransitCount = 0,
    filters = null
  } = payload;

  const sheets = [
    buildExecutiveSummarySheet({
      orders,
      products,
      saleConfig,
      coupons,
      salesByCategory,
      inTransitCount,
      filters,
      generatedStamp
    }),
    buildOrdersLedgerSheet(orders, generatedStamp),
    buildInventoryMatrixSheet(products, saleConfig, generatedStamp),
    buildPromotionsSheet(saleConfig, coupons, generatedStamp)
  ];

  await writeXlsxFile(sheets, XLSX_WORKBOOK_OPTIONS).toFile(safeFilename);
};

/**
 * Download an official luxury receipt as a high-resolution PNG image
 * Generates an authentic, shareable digital receipt image client-side.
 */
export const downloadReceiptImage = (order) => {
  if (!order || typeof document === 'undefined') return;

  const items = order.items || [];
  const baseHeight = 650 + (items.length * 40);
  const width = 800;
  const height = Math.max(820, baseHeight);
  const scale = 2; // 2x Retina resolution for razor-sharp typography

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = '#FAF9F7';
  ctx.fillRect(0, 0, width, height);

  // Outer Border
  ctx.strokeStyle = '#E5E4E0';
  ctx.lineWidth = 1;
  ctx.strokeRect(20, 20, width - 40, height - 40);

  // Inner card background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(24, 24, width - 48, height - 48);
  ctx.strokeRect(24, 24, width - 48, height - 48);

  let y = 65;

  // Header Logo
  ctx.fillStyle = '#0C0C0B';
  ctx.font = '900 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('PURGATORY', 50, y);

  // Subtitle
  ctx.fillStyle = '#82807A';
  ctx.font = '600 10px monospace';
  ctx.fillText('FALLING FLAMES — OFFICIAL CONSIGNMENT RECEIPT', 50, y + 16);

  // Right Header: Order ID & Date
  ctx.textAlign = 'right';
  ctx.fillStyle = '#C43C30';
  ctx.font = 'bold 10px monospace';
  ctx.fillText('[ VERIFIED CONSIGNMENT ]', width - 50, y - 4);

  ctx.fillStyle = '#0C0C0B';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(order.id, width - 50, y + 14);

  const formattedDate = new Date(order.created_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
  ctx.fillStyle = '#82807A';
  ctx.font = '11px -apple-system, sans-serif';
  ctx.fillText(formattedDate, width - 50, y + 30);

  ctx.textAlign = 'left';
  y += 50;

  // Divider
  ctx.strokeStyle = '#E5E4E0';
  ctx.beginPath();
  ctx.moveTo(50, y);
  ctx.lineTo(width - 50, y);
  ctx.stroke();

  y += 30;

  // Client Details Columns
  // Left Column: Customer
  ctx.fillStyle = '#82807A';
  ctx.font = 'bold 9px monospace';
  ctx.fillText('CLIENT INFORMATION', 50, y);

  ctx.fillStyle = '#0C0C0B';
  ctx.font = 'bold 13px -apple-system, sans-serif';
  ctx.fillText(order.customer_name || 'Valued Client', 50, y + 18);

  ctx.fillStyle = '#82807A';
  ctx.font = '12px -apple-system, sans-serif';
  ctx.fillText(order.customer_email || '', 50, y + 34);

  // Right Column: Shipping & Payment
  ctx.fillStyle = '#82807A';
  ctx.font = 'bold 9px monospace';
  ctx.fillText('FULFILLMENT & DISPATCH', 400, y);

  ctx.fillStyle = '#0C0C0B';
  ctx.font = '12px -apple-system, sans-serif';
  const truncatedAddress = (order.shipping_address || 'Metro Manila, Philippines').slice(0, 45);
  ctx.fillText(truncatedAddress, 400, y + 18);

  ctx.fillStyle = '#575654';
  ctx.font = '11px -apple-system, sans-serif';
  const paymentMethodStr = `Payment: ${order.payment_method || 'COD'} (${(order.payment_status || 'PAID').toUpperCase()})`;
  ctx.fillText(paymentMethodStr, 400, y + 34);

  y += 60;

  // Divider
  ctx.beginPath();
  ctx.moveTo(50, y);
  ctx.lineTo(width - 50, y);
  ctx.stroke();

  y += 25;

  // Table Header
  ctx.fillStyle = '#82807A';
  ctx.font = 'bold 10px monospace';
  ctx.fillText('PURCHASED GARMENT', 50, y);
  ctx.fillText('SPECS', 370, y);
  ctx.fillText('QTY', 510, y);
  ctx.textAlign = 'right';
  ctx.fillText('UNIT PRICE', 650, y);
  ctx.fillText('AMOUNT', width - 50, y);
  ctx.textAlign = 'left';

  y += 12;
  ctx.beginPath();
  ctx.moveTo(50, y);
  ctx.lineTo(width - 50, y);
  ctx.stroke();

  y += 24;

  // Items
  items.forEach(it => {
    ctx.fillStyle = '#0C0C0B';
    ctx.font = 'bold 12px -apple-system, sans-serif';
    ctx.fillText(it.product_name || 'Archival Garment', 50, y);

    ctx.fillStyle = '#82807A';
    ctx.font = '11px -apple-system, sans-serif';
    ctx.fillText(`${it.color_name || 'Obsidian'} · Size ${it.size || 'M'}`, 370, y);
    ctx.fillText(String(it.quantity || 1), 515, y);

    ctx.textAlign = 'right';
    const unitPrice = `PHP ${(Number(it.unit_price) || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
    ctx.fillText(unitPrice, 650, y);

    const lineTotal = `PHP ${(Number(it.unit_price) * (it.quantity || 1)).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
    ctx.fillStyle = '#0C0C0B';
    ctx.font = 'bold 12px -apple-system, sans-serif';
    ctx.fillText(lineTotal, width - 50, y);
    ctx.textAlign = 'left';

    y += 28;
  });

  y += 10;
  // Divider
  ctx.beginPath();
  ctx.moveTo(50, y);
  ctx.lineTo(width - 50, y);
  ctx.stroke();

  y += 30;

  // Summary Totals (Right Aligned)
  const totalAmountFormatted = `PHP ${(Number(order.total_amount) || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;

  ctx.textAlign = 'right';
  ctx.fillStyle = '#82807A';
  ctx.font = '12px -apple-system, sans-serif';
  ctx.fillText('Subtotal:', width - 200, y);
  ctx.fillStyle = '#0C0C0B';
  ctx.font = '600 12px monospace';
  ctx.fillText(totalAmountFormatted, width - 50, y);

  if (order.discount_amount && order.discount_amount > 0) {
    y += 20;
    ctx.fillStyle = '#C43C30';
    ctx.font = '12px -apple-system, sans-serif';
    ctx.fillText(`Promo Discount (${order.coupon_code || 'COUPON'}):`, width - 200, y);
    ctx.font = '600 12px monospace';
    ctx.fillText(`-PHP ${Number(order.discount_amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`, width - 50, y);
  }

  y += 20;
  ctx.fillStyle = '#82807A';
  ctx.font = '12px -apple-system, sans-serif';
  ctx.fillText('Express Shipping:', width - 200, y);
  ctx.fillStyle = '#2E7D32';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('COMPLIMENTARY', width - 50, y);

  y += 15;
  ctx.beginPath();
  ctx.moveTo(width - 280, y);
  ctx.lineTo(width - 50, y);
  ctx.stroke();

  y += 22;
  ctx.fillStyle = '#0C0C0B';
  ctx.font = 'bold 14px -apple-system, sans-serif';
  ctx.fillText('Total Paid:', width - 200, y);
  ctx.font = 'bold 16px monospace';
  ctx.fillText(totalAmountFormatted, width - 50, y);

  // Footer Note & Seal
  ctx.textAlign = 'center';
  ctx.fillStyle = '#82807A';
  ctx.font = '10px monospace';
  ctx.fillText('PURGATORY WORLDWIDE — FALLING FLAMES DIVISION', width / 2, height - 60);
  ctx.fillText(`AUTHENTICATED ARCHIVAL CONSIGNMENT · INQUIRIES: CONCIERGE@PURGATORY.LA`, width / 2, height - 44);

  // Export directly as high-res PNG image
  canvas.toBlob((blob) => {
    if (blob) {
      triggerDownload(blob, `PURGATORY-RECEIPT-${order.id}.png`);
    }
  }, 'image/png');
};

/**
 * Download a standalone, official luxury invoice document for an order
 */
export const downloadReceiptFile = (order) => {
  if (!order) return;
  const formattedDate = new Date(order.created_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const itemsHtml = (order.items || []).map(item => `
    <tr>
      <td style="padding: 12px 0; border-bottom: 1px solid #E5E4E0; font-weight: 600; color: #0C0C0B;">
        ${item.product_name || 'Archival Garment'}
      </td>
      <td style="padding: 12px 0; border-bottom: 1px solid #E5E4E0; text-align: center; color: #82807A;">
        ${item.color_name || 'Obsidian'} / ${item.size || 'M'}
      </td>
      <td style="padding: 12px 0; border-bottom: 1px solid #E5E4E0; text-align: center; color: #82807A;">
        ${item.quantity}
      </td>
      <td style="padding: 12px 0; border-bottom: 1px solid #E5E4E0; text-align: right; color: #82807A;">
        PHP ${(Number(item.unit_price) || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </td>
      <td style="padding: 12px 0; border-bottom: 1px solid #E5E4E0; text-align: right; font-weight: 600; color: #0C0C0B;">
        PHP ${(Number(item.unit_price) * item.quantity || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </td>
    </tr>
  `).join('');

  const discountRow = order.discount_amount && order.discount_amount > 0 ? `
    <div style="display: flex; justify-content: space-between; padding: 4px 0; color: #C43C30;">
      <span>Promo Discount (${order.coupon_code || 'COUPON'})</span>
      <span style="font-weight: 600;">-PHP ${Number(order.discount_amount).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    </div>
  ` : '';

  const totalFormatted = `PHP ${(Number(order.total_amount) || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>PURGATORY // RECEIPT - ${order.id}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background-color: #FAF9F7;
      color: #0C0C0B;
      padding: 40px 20px;
      line-height: 1.5;
    }
    .invoice-card {
      max-width: 680px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 1px solid #E5E4E0;
      border-radius: 6px;
      padding: 40px;
      box-shadow: 0 4px 24px rgba(0,0,0,0.04);
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1px solid #E5E4E0;
      padding-bottom: 24px;
      gap: 20px;
    }
    .logo {
      font-size: 22px;
      font-weight: 900;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      color: #0C0C0B;
    }
    .sub-logo {
      font-size: 10px;
      font-family: monospace;
      color: #82807A;
      letter-spacing: 0.1em;
      margin-top: 4px;
    }
    .invoice-id {
      font-family: monospace;
      font-weight: 700;
      font-size: 14px;
      color: #0C0C0B;
    }
    .badge {
      display: inline-block;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      background: #FAF9F7;
      border: 1px solid #E5E4E0;
      padding: 2px 8px;
      border-radius: 3px;
      color: #0C0C0B;
      margin-bottom: 4px;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      padding: 24px 0;
      border-bottom: 1px solid #E5E4E0;
      font-size: 12px;
    }
    .meta-title {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #82807A;
      margin-bottom: 6px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
      margin-top: 16px;
    }
    th {
      font-weight: 600;
      color: #82807A;
      padding-bottom: 8px;
      border-bottom: 1px solid #E5E4E0;
      text-transform: uppercase;
      font-size: 10px;
      letter-spacing: 0.05em;
    }
    .totals {
      margin-top: 24px;
      display: flex;
      justify-content: flex-end;
      font-size: 12px;
    }
    .totals-box {
      width: 260px;
    }
    .total-paid {
      font-size: 15px;
      font-weight: 700;
      color: #0C0C0B;
      display: flex;
      justify-content: space-between;
      border-top: 1px solid #E5E4E0;
      padding-top: 10px;
      margin-top: 8px;
    }
    .footer {
      margin-top: 36px;
      padding-top: 20px;
      border-top: 1px solid #E5E4E0;
      text-align: center;
      font-size: 11px;
      color: #82807A;
      font-family: monospace;
      line-height: 1.6;
    }
    .action-bar {
      max-width: 680px;
      margin: 0 auto 16px auto;
      display: flex;
      justify-content: flex-end;
    }
    .btn-print {
      background: #0C0C0B;
      color: #FAF9F7;
      border: none;
      padding: 8px 16px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      cursor: pointer;
    }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .invoice-card { border: none; box-shadow: none; padding: 0; }
      .action-bar { display: none; }
    }
  </style>
</head>
<body>
  <div class="action-bar">
    <button class="btn-print" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="invoice-card">
    <div class="header">
      <div>
        <div class="logo">PURGATORY</div>
        <div class="sub-logo">FALLING FLAMES — OFFICIAL ARCHIVAL CONSIGNMENT</div>
      </div>
      <div style="text-align: right;">
        <span class="badge">OFFICIAL RECEIPT</span>
        <div class="invoice-id">${order.id}</div>
        <div style="font-size: 11px; color: #82807A; margin-top: 2px;">${formattedDate}</div>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="meta-title">Client Information</div>
        <div style="font-weight: 600; color: #0C0C0B;">${order.customer_name || 'Valued Client'}</div>
        <div style="color: #82807A; margin-top: 2px;">${order.customer_email || ''}</div>
      </div>
      <div>
        <div class="meta-title">Delivery & Payment</div>
        <div style="color: #0C0C0B;">${order.shipping_address || 'Metro Manila, Philippines'}</div>
        <div style="color: #82807A; margin-top: 4px;">
          Method: <span style="font-weight: 600; color: #0C0C0B;">${order.payment_method || 'Cash on Delivery'}</span> (${order.payment_status || 'PAID'})
        </div>
      </div>
    </div>

    <div style="margin-top: 24px;">
      <div class="meta-title">Purchased Pieces</div>
      <table>
        <thead>
          <tr>
            <th style="text-align: left;">Garment</th>
            <th style="text-align: center;">Specs</th>
            <th style="text-align: center;">Qty</th>
            <th style="text-align: right;">Unit Price</th>
            <th style="text-align: right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
      </table>
    </div>

    <div class="totals">
      <div class="totals-box">
        <div style="display: flex; justify-content: space-between; padding: 4px 0; color: #82807A;">
          <span>Subtotal</span>
          <span style="font-weight: 600; color: #0C0C0B;">${totalFormatted}</span>
        </div>
        ${discountRow}
        <div style="display: flex; justify-content: space-between; padding: 4px 0; color: #82807A;">
          <span>Express Delivery</span>
          <span style="color: #2E7D32; font-weight: 600;">Complimentary</span>
        </div>
        <div class="total-paid">
          <span>Total Paid</span>
          <span>${totalFormatted}</span>
        </div>
      </div>
    </div>

    <div class="footer">
      PURGATORY WORLDWIDE · FALLING FLAMES DIVISION<br>
      EACH GARMENT IS NUMBERED & PRODUCED UNDER ATELIER STANDARDS.<br>
      FOR INQUIRIES OR CONCIERGE ASSISTANCE: CONCIERGE@PURGATORY.LA (REF: ${order.id})
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  triggerDownload(blob, `PURGATORY-RECEIPT-${order.id}.html`);
};

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
