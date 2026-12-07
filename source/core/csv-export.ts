import type { BasePicklistResult } from './picklist-types';

/**
 * RFC 4180 CSV escaping + spreadsheet formula injection neutralization.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

export function generatePicklistCsv(result: BasePicklistResult): string {
  const headers = [
    'Bin Location',
    'Zone',
    'Aisle',
    'Rack',
    'Shelf',
    'Pick SKU',
    'Catalog Current SKU',
    'SKU Drift',
    'Product Name',
    'Gross Qty',
    'Refunded Qty',
    'Net Pick Qty',
    'Orders',
    'Bundle Sources',
    'Status',
    'Exception Flags'
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const row of result.rows) {
    const orderList = Array.from(new Set(row.sources.map((s) => `#${s.orderNumber}`))).join(' ');
    const engines = row.bundleEngines.length > 0 ? row.bundleEngines.join('+') : 'standard';

    lines.push(
      [
        row.binCsvLabel,
        row.bin?.zone ?? '',
        row.bin?.aisle ?? '',
        row.bin?.rack ?? '',
        row.bin?.shelf ?? '',
        row.pickSku,
        row.currentSku,
        row.skuDrift ? 'YES' : 'NO',
        row.productName,
        row.grossQty,
        row.refundedQty,
        row.netQty,
        orderList,
        engines,
        row.status === 'review' ? 'REVIEW' : 'READY',
        row.exceptions.join('; ')
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return `${lines.join('\r\n')}\r\n`;
}

export function generateExceptionsCsv(result: BasePicklistResult): string {
  const headers = [
    'Severity',
    'Code',
    'Order Number',
    'Line Item ID',
    'SKU',
    'Product Name',
    'Detail',
    'Recommended Action'
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const ex of result.exceptions) {
    lines.push(
      [
        ex.severity.toUpperCase(),
        ex.code,
        `#${ex.orderNumber}`,
        ex.itemId,
        ex.sku,
        ex.productName,
        ex.message,
        ex.recommendedAction
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return `${lines.join('\r\n')}\r\n`;
}
