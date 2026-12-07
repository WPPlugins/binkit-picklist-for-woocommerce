export type BundleEngine = 'woo' | 'wpc' | 'none';

export type BundleRole =
  | 'standalone'
  | 'woo_parent'
  | 'woo_child'
  | 'wpc_parent'
  | 'wpc_child';

export type KitMode = 'unpack' | 'prepacked';

export type SkuReconciliationMode = 'preserve_historical' | 'merge_current';

export type BinFieldPreset = 'binkit_4part' | 'pickscan_4part' | 'single_warehouse_bin' | 'custom';

export type SortKey = 'bin' | 'sku' | 'netQty' | 'status';

export type FreeSortKey = 'sku' | 'netQty' | 'status';

export type SortDirection = 'asc' | 'desc';

export type ExceptionCode =
  | 'DELETED_PRODUCT'
  | 'MISSING_BIN'
  | 'SKU_CHANGED'
  | 'MISSING_SKU_SNAPSHOT'
  | 'MISSING_SKU'
  | 'ORPHAN_BUNDLE_CHILD';

export type ExclusionReason =
  | 'BUNDLE_CONTAINER_UNPACKED'
  | 'PREPACKED_CHILD_SKIPPED'
  | 'VIRTUAL_ITEM'
  | 'FULLY_REFUNDED';

export interface BinCoordinates {
  zone: string;
  aisle: string;
  rack: string;
  shelf: string;
}

export interface OrderLineItem {
  id: number;
  productId: number;
  variationId?: number;
  name: string;
  currentSku: string;
  historicalSkuSnapshot?: string;
  productExists: boolean;
  isVirtual: boolean;
  isDownloadable?: boolean;
  quantity: number;
  refundedQty: number;
  bundleRole: BundleRole;
  bundleEngine: BundleEngine;
  bundleGroupKey?: string;
  parentItemId?: number;
  parentSku?: string;
  kitModeOverride?: KitMode;
  bin?: Partial<BinCoordinates> | null;
  binRaw?: string;
  historicalBinSnapshot?: string;
}

export interface OrderRecord {
  id: number;
  number: string;
  status: 'processing' | 'on-hold' | 'completed' | 'pending';
  createdAt: string;
  shippingMethod: string;
  customerRegion: string;
  note?: string;
  items: OrderLineItem[];
}

export interface BinFieldMapping {
  preset: BinFieldPreset;
  zoneKey: string;
  aisleKey: string;
  rackKey: string;
  shelfKey: string;
  singleFieldKey: string;
}

export interface PicklistConfig {
  defaultKitMode: KitMode;
  parentSkuModeOverrides: Record<string, KitMode>;
  skuReconciliationMode: SkuReconciliationMode;
  deductRefunds: boolean;
  excludeVirtual: boolean;
  unassignedBinPlacement: 'top' | 'bottom';
  binMapping: BinFieldMapping;
  sortBy: SortKey;
  sortDir: SortDirection;
}

export interface FreePicklistConfig {
  defaultKitMode: KitMode;
  parentSkuModeOverrides: Record<string, KitMode>;
  skuReconciliationMode: SkuReconciliationMode;
  deductRefunds: boolean;
  excludeVirtual: boolean;
  unassignedBinPlacement: 'top' | 'bottom';
  binMapping: BinFieldMapping;
  sortBy: FreeSortKey;
  sortDir: SortDirection;
}

export interface PickSourceRef {
  orderId: number;
  orderNumber: string;
  itemId: number;
  itemName: string;
  orderedQty: number;
  refundedQty: number;
  netQty: number;
  bundleEngine: BundleEngine;
  bundleRole: BundleRole;
  parentSku?: string;
  historicalSku?: string;
  currentSku: string;
  skuDrift: boolean;
  productExists: boolean;
}

export interface PicklistException {
  id: string;
  code: ExceptionCode;
  severity: 'error' | 'warning';
  orderId: number;
  orderNumber: string;
  itemId: number;
  sku: string;
  productName: string;
  message: string;
  recommendedAction: string;
}

export interface ExcludedLineRef {
  orderId: number;
  orderNumber: string;
  itemId: number;
  sku: string;
  productName: string;
  quantity: number;
  reason: ExclusionReason;
  detail: string;
}

export interface PicklistRow {
  key: string;
  pickSku: string;
  historicalSkus: string[];
  currentSku: string;
  skuDrift: boolean;
  productName: string;
  bin: BinCoordinates | null;
  binSegments: string[];
  binLabel: string;
  binCsvLabel: string;
  grossQty: number;
  refundedQty: number;
  netQty: number;
  orderCount: number;
  bundleEngines: BundleEngine[];
  sources: PickSourceRef[];
  exceptions: ExceptionCode[];
  status: 'ready' | 'review';
}

export interface PipelineStageResult {
  id: 'parse_orders' | 'resolve_kits' | 'deduct_refunds' | 'aggregate_and_audit';
  label: string;
  status: 'pass' | 'warn';
  summary: string;
  metrics: Array<{ label: string; value: string }>;
}

export interface PicklistSummary {
  ordersRequested: number;
  ordersProcessed: number;
  rawLineItems: number;
  pickRowsCount: number;
  totalGrossUnits: number;
  totalRefundedUnits: number;
  totalNetUnits: number;
  excludedRowsCount: number;
  reviewRowsCount: number;
  exceptionCount: number;
  wooBundleOrders: number;
  wpcBundleOrders: number;
}

export interface BasePicklistResult {
  processedOrderIds: number[];
  rows: PicklistRow[];
  exceptions: PicklistException[];
  excludedRows: ExcludedLineRef[];
  summary: PicklistSummary;
  pipelineStages: PipelineStageResult[];
}
