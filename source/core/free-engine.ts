import {
  BIN_FIELD_PRESETS,
  compareStringsNatural,
  formatBinCsvLabel,
  formatBinRailLabel,
  getBinSegments,
  normalizeBinCoordinates
} from './bin-format';
import type {
  BasePicklistResult,
  ExceptionCode,
  ExcludedLineRef,
  FreePicklistConfig,
  KitMode,
  OrderLineItem,
  OrderRecord,
  PickSourceRef,
  PicklistException,
  PicklistRow,
  PipelineStageResult
} from './picklist-types';

export const DEFAULT_SINGLE_ORDER_CONFIG: FreePicklistConfig = {
  defaultKitMode: 'unpack',
  parentSkuModeOverrides: {},
  skuReconciliationMode: 'preserve_historical',
  deductRefunds: true,
  excludeVirtual: true,
  unassignedBinPlacement: 'top',
  binMapping: { ...BIN_FIELD_PRESETS.binkit_4part },
  sortBy: 'sku',
  sortDir: 'asc'
};

function normalizeSkuKey(sku: string): string {
  return sku.trim().toUpperCase();
}

function resolveKitModeForParent(parent: OrderLineItem, config: FreePicklistConfig): KitMode {
  const skuKey = normalizeSkuKey(parent.historicalSkuSnapshot || parent.currentSku || '');
  if (skuKey) {
    for (const [overrideSku, mode] of Object.entries(config.parentSkuModeOverrides)) {
      if (normalizeSkuKey(overrideSku) === skuKey) {
        return mode;
      }
    }
  }
  if (parent.kitModeOverride) {
    return parent.kitModeOverride;
  }
  return config.defaultKitMode;
}

function getExceptionCopy(
  code: ExceptionCode,
  sku: string,
  currentSku: string,
  orderNumber: string
): { severity: 'error' | 'warning'; message: string; recommendedAction: string } {
  switch (code) {
    case 'DELETED_PRODUCT':
      return {
        severity: 'error',
        message: `Catalog product for ${sku || 'line item'} was deleted or discontinued after order #${orderNumber} was placed.`,
        recommendedAction:
          'Verify physical stock manually using the preserved historical SKU before packing.'
      };
    case 'MISSING_BIN':
      return {
        severity: 'warning',
        message: `No warehouse bin coordinates found for ${sku || 'line item'} in order #${orderNumber}.`,
        recommendedAction:
          'Assign Zone/Aisle/Rack metadata on the product and confirm shelf location before release.'
      };
    case 'SKU_CHANGED':
      return {
        severity: 'warning',
        message: `Historical order SKU (${sku}) differs from current catalog SKU (${currentSku}) on order #${orderNumber}.`,
        recommendedAction:
          'Confirm with warehouse lead whether to pull old stock or revised SKU revision.'
      };
    case 'MISSING_SKU_SNAPSHOT':
      return {
        severity: 'warning',
        message: `Order #${orderNumber} has no checkout SKU snapshot (placed before BinKit snapshot hook was active).`,
        recommendedAction: 'Double-check live catalog SKU against customer order line description.'
      };
    case 'MISSING_SKU':
      return {
        severity: 'error',
        message: `Neither historical nor current SKU is set on this item in order #${orderNumber}.`,
        recommendedAction: 'Identify the physical item by product title and assign a catalog SKU.'
      };
    case 'ORPHAN_BUNDLE_CHILD':
      return {
        severity: 'warning',
        message: `Bundled child line in order #${orderNumber} references a parent container that is missing from the order payload.`,
        recommendedAction: 'Confirm bundle assembly mode and verify child quantity against order notes.'
      };
  }
}

/**
 * Pure single-order physical picklist generator for WooCommerce & WPC Product Bundles.
 */
export function buildSingleOrderPicklist(
  order: OrderRecord | null,
  config: FreePicklistConfig
): BasePicklistResult {
  const excludedRows: ExcludedLineRef[] = [];
  const exceptions: PicklistException[] = [];
  const aggregatedMap = new Map<string, PicklistRow>();

  let rawLineItems = 0;
  let totalGrossUnits = 0;
  let totalRefundedUnits = 0;
  let totalNetUnits = 0;
  let unpackedContainersCount = 0;
  let prepackedChildrenSkipped = 0;
  let virtualExcludedCount = 0;
  let fullyRefundedCount = 0;
  let wooBundleOrders = 0;
  let wpcBundleOrders = 0;

  if (order) {
    rawLineItems = order.items.length;

    if (order.items.some((i) => i.bundleEngine === 'woo')) wooBundleOrders = 1;
    if (order.items.some((i) => i.bundleEngine === 'wpc')) wpcBundleOrders = 1;

    const parentById = new Map<number, { item: OrderLineItem; mode: KitMode }>();
    const parentByGroupKey = new Map<string, { item: OrderLineItem; mode: KitMode }>();

    for (const item of order.items) {
      if (item.bundleRole === 'woo_parent' || item.bundleRole === 'wpc_parent') {
        const mode = resolveKitModeForParent(item, config);
        parentById.set(item.id, { item, mode });
        if (item.bundleGroupKey) {
          parentByGroupKey.set(item.bundleGroupKey, { item, mode });
        }
      }
    }

    for (const item of order.items) {
      const displaySku = (item.historicalSkuSnapshot || item.currentSku || '').trim();

      if (item.bundleRole === 'woo_parent' || item.bundleRole === 'wpc_parent') {
        const mode = parentById.get(item.id)?.mode ?? config.defaultKitMode;
        if (mode === 'unpack') {
          unpackedContainersCount += 1;
          excludedRows.push({
            orderId: order.id,
            orderNumber: order.number,
            itemId: item.id,
            sku: displaySku || 'BUNDLE-CONTAINER',
            productName: item.name,
            quantity: item.quantity,
            reason: 'BUNDLE_CONTAINER_UNPACKED',
            detail: `${item.bundleEngine === 'woo' ? 'Woo Product Bundles' : 'WPC Product Bundles'} container excluded in unpack mode (child SKUs picked instead).`
          });
          continue;
        }
      }

      let orphanChild = false;
      let resolvedParentSku = item.parentSku;
      if (item.bundleRole === 'woo_child' || item.bundleRole === 'wpc_child') {
        const parentEntry =
          (item.parentItemId !== undefined ? parentById.get(item.parentItemId) : undefined) ??
          (item.bundleGroupKey ? parentByGroupKey.get(item.bundleGroupKey) : undefined);

        if (!parentEntry) {
          orphanChild = true;
        } else {
          resolvedParentSku =
            resolvedParentSku ||
            parentEntry.item.historicalSkuSnapshot ||
            parentEntry.item.currentSku;
          if (parentEntry.mode === 'prepacked') {
            prepackedChildrenSkipped += 1;
            excludedRows.push({
              orderId: order.id,
              orderNumber: order.number,
              itemId: item.id,
              sku: displaySku || 'CHILD-ITEM',
              productName: item.name,
              quantity: item.quantity,
              reason: 'PREPACKED_CHILD_SKIPPED',
              detail: `Parent kit ${resolvedParentSku || ''} is pre-assembled (prepacked mode); child component is not picked separately.`
            });
            continue;
          }
        }
      }

      if (config.excludeVirtual && (item.isVirtual || item.isDownloadable)) {
        virtualExcludedCount += 1;
        excludedRows.push({
          orderId: order.id,
          orderNumber: order.number,
          itemId: item.id,
          sku: displaySku || 'VIRTUAL',
          productName: item.name,
          quantity: item.quantity,
          reason: 'VIRTUAL_ITEM',
          detail: 'Virtual or downloadable item requires no physical warehouse pick.'
        });
        continue;
      }

      const orderedQty = Math.max(0, Math.floor(item.quantity));
      const refundedAbs = config.deductRefunds
        ? Math.min(orderedQty, Math.floor(Math.abs(item.refundedQty || 0)))
        : 0;
      const netQty = Math.max(0, orderedQty - refundedAbs);

      totalGrossUnits += orderedQty;
      totalRefundedUnits += refundedAbs;

      if (netQty === 0) {
        fullyRefundedCount += 1;
        excludedRows.push({
          orderId: order.id,
          orderNumber: order.number,
          itemId: item.id,
          sku: displaySku || 'REFUNDED',
          productName: item.name,
          quantity: orderedQty,
          reason: 'FULLY_REFUNDED',
          detail: `All ${orderedQty} ordered unit(s) refunded; zero physical units to pick.`
        });
        continue;
      }

      totalNetUnits += netQty;

      const historicalSku = item.historicalSkuSnapshot?.trim() || '';
      const currentSku = item.currentSku?.trim() || '';
      const skuDrift = Boolean(
        historicalSku &&
          currentSku &&
          normalizeSkuKey(historicalSku) !== normalizeSkuKey(currentSku)
      );

      const pickSku =
        config.skuReconciliationMode === 'preserve_historical'
          ? historicalSku || currentSku || `NO-SKU-${item.id}`
          : currentSku || historicalSku || `NO-SKU-${item.id}`;

      const bin = normalizeBinCoordinates(item.bin, item.binRaw || item.historicalBinSnapshot);
      const binSegments = getBinSegments(bin);
      const binLabel = formatBinRailLabel(bin);
      const binCsvLabel = formatBinCsvLabel(bin);

      const lineExceptions: ExceptionCode[] = [];
      if (!item.productExists) lineExceptions.push('DELETED_PRODUCT');
      if (!bin) lineExceptions.push('MISSING_BIN');
      if (skuDrift) lineExceptions.push('SKU_CHANGED');
      if (!historicalSku && !currentSku) {
        lineExceptions.push('MISSING_SKU');
      } else if (!historicalSku) {
        lineExceptions.push('MISSING_SKU_SNAPSHOT');
      }
      if (orphanChild) lineExceptions.push('ORPHAN_BUNDLE_CHILD');

      for (const code of lineExceptions) {
        const copy = getExceptionCopy(code, historicalSku || pickSku, currentSku, order.number);
        exceptions.push({
          id: `${order.id}-${item.id}-${code}`,
          code,
          severity: copy.severity,
          orderId: order.id,
          orderNumber: order.number,
          itemId: item.id,
          sku: pickSku,
          productName: item.name,
          message: copy.message,
          recommendedAction: copy.recommendedAction
        });
      }

      const sourceRef: PickSourceRef = {
        orderId: order.id,
        orderNumber: order.number,
        itemId: item.id,
        itemName: item.name,
        orderedQty,
        refundedQty: refundedAbs,
        netQty,
        bundleEngine: item.bundleEngine,
        bundleRole: item.bundleRole,
        parentSku: resolvedParentSku,
        historicalSku: historicalSku || undefined,
        currentSku,
        skuDrift,
        productExists: item.productExists
      };

      const rowKey = `${normalizeSkuKey(pickSku)}::${binCsvLabel}`;
      const existing = aggregatedMap.get(rowKey);

      if (existing) {
        existing.grossQty += orderedQty;
        existing.refundedQty += refundedAbs;
        existing.netQty += netQty;
        existing.sources.push(sourceRef);
        existing.orderCount = 1;
        if (historicalSku && !existing.historicalSkus.includes(historicalSku)) {
          existing.historicalSkus.push(historicalSku);
        }
        if (skuDrift) existing.skuDrift = true;
        if (item.bundleEngine !== 'none' && !existing.bundleEngines.includes(item.bundleEngine)) {
          existing.bundleEngines.push(item.bundleEngine);
        }
        for (const code of lineExceptions) {
          if (!existing.exceptions.includes(code)) {
            existing.exceptions.push(code);
          }
        }
        existing.status = existing.exceptions.length > 0 ? 'review' : 'ready';
      } else {
        aggregatedMap.set(rowKey, {
          key: rowKey,
          pickSku,
          historicalSkus: historicalSku ? [historicalSku] : [],
          currentSku: currentSku || historicalSku || '',
          skuDrift,
          productName: item.name,
          bin,
          binSegments,
          binLabel,
          binCsvLabel,
          grossQty: orderedQty,
          refundedQty: refundedAbs,
          netQty,
          orderCount: 1,
          bundleEngines: item.bundleEngine !== 'none' ? [item.bundleEngine] : [],
          sources: [sourceRef],
          exceptions: [...lineExceptions],
          status: lineExceptions.length > 0 ? 'review' : 'ready'
        });
      }
    }
  }

  const rows = Array.from(aggregatedMap.values());
  const dirMult = config.sortDir === 'asc' ? 1 : -1;

  rows.sort((a, b) => {
    let cmp = 0;
    if (config.sortBy === 'sku') {
      cmp = compareStringsNatural(a.pickSku, b.pickSku);
    } else if (config.sortBy === 'netQty') {
      cmp = a.netQty - b.netQty;
      if (cmp === 0) cmp = compareStringsNatural(a.pickSku, b.pickSku);
    } else if (config.sortBy === 'status') {
      const rank = (r: PicklistRow) => (r.status === 'review' ? 0 : 1);
      cmp = rank(a) - rank(b);
      if (cmp === 0) {
        const aMissing = a.binSegments.length === 0 ? 1 : 0;
        const bMissing = b.binSegments.length === 0 ? 1 : 0;
        if (aMissing !== bMissing) {
          cmp =
            config.unassignedBinPlacement === 'top' ? bMissing - aMissing : aMissing - bMissing;
        }
      }
      if (cmp === 0) cmp = compareStringsNatural(a.pickSku, b.pickSku);
    }
    return cmp * dirMult;
  });

  const reviewRowsCount = rows.filter((r) => r.status === 'review').length;
  const processedOrderIds = order ? [order.id] : [];

  const pipelineStages: PipelineStageResult[] = [
    {
      id: 'parse_orders',
      label: 'Read order & line items',
      status: 'pass',
      summary: order
        ? `Parsed order #${order.number} containing ${rawLineItems} raw WooCommerce line items.`
        : 'No order selected.',
      metrics: [
        { label: 'Order', value: order ? `#${order.number}` : 'None' },
        { label: 'Raw lines', value: String(rawLineItems) },
        { label: 'Woo / WPC kits', value: `${wooBundleOrders} / ${wpcBundleOrders}` }
      ]
    },
    {
      id: 'resolve_kits',
      label: 'Resolve bundle assembly modes',
      status: 'pass',
      summary: `Default mode "${config.defaultKitMode}" with ${Object.keys(config.parentSkuModeOverrides).length} parent SKU override(s).`,
      metrics: [
        { label: 'Unpacked containers excluded', value: String(unpackedContainersCount) },
        { label: 'Prepacked children skipped', value: String(prepackedChildrenSkipped) },
        { label: 'Virtual items excluded', value: String(virtualExcludedCount) }
      ]
    },
    {
      id: 'deduct_refunds',
      label: 'Deduct partial & full line refunds',
      status: config.deductRefunds ? 'pass' : 'warn',
      summary: config.deductRefunds
        ? `Deducted ${totalRefundedUnits} refunded unit(s); excluded ${fullyRefundedCount} fully refunded line(s).`
        : 'Refund deduction is currently disabled — picking gross ordered quantities.',
      metrics: [
        { label: 'Gross units', value: String(totalGrossUnits) },
        { label: 'Refunded units', value: String(totalRefundedUnits) },
        { label: 'Net physical units', value: String(totalNetUnits) }
      ]
    },
    {
      id: 'aggregate_and_audit',
      label: 'Consolidate SKUs & flag exceptions',
      status: exceptions.length > 0 ? 'warn' : 'pass',
      summary:
        exceptions.length > 0
          ? `Produced ${rows.length} pick row(s); flagged ${exceptions.length} exception(s) across ${reviewRowsCount} row(s) for manual confirmation.`
          : `Produced ${rows.length} verified pick row(s) with zero missing bins, deleted items, or SKU drift.`,
      metrics: [
        { label: 'Pick rows', value: String(rows.length) },
        { label: 'Needs review', value: String(reviewRowsCount) },
        { label: 'Exceptions', value: String(exceptions.length) }
      ]
    }
  ];

  return {
    processedOrderIds,
    rows,
    exceptions,
    excludedRows,
    summary: {
      ordersRequested: order ? 1 : 0,
      ordersProcessed: order ? 1 : 0,
      rawLineItems,
      pickRowsCount: rows.length,
      totalGrossUnits,
      totalRefundedUnits,
      totalNetUnits,
      excludedRowsCount: excludedRows.length,
      reviewRowsCount,
      exceptionCount: exceptions.length,
      wooBundleOrders,
      wpcBundleOrders
    },
    pipelineStages
  };
}
