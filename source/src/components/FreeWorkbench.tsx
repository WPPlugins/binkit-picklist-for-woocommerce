import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BIN_FIELD_PRESETS } from '../../core/bin-format';
import { generateExceptionsCsv, generatePicklistCsv } from '../../core/csv-export';
import {
  buildSingleOrderPicklist,
  DEFAULT_SINGLE_ORDER_CONFIG
} from '../../core/free-engine';
import type {
  BinFieldPreset,
  BundleEngine,
  FreePicklistConfig,
  FreeSortKey,
  KitMode,
  OrderRecord,
  PicklistRow
} from '../../core/picklist-types';
import { DocumentDrawer } from './DocumentDrawer';
import { EmptyGuide } from './EmptyGuide';
import {
  AlertIcon,
  BookIcon,
  BrandMarkIcon,
  CheckCircleIcon,
  CloseIcon,
  DownloadIcon,
  MoonIcon,
  PrinterIcon,
  SearchIcon,
  SunIcon
} from './Icons';
import { PipelineDrawer } from './PipelineDrawer';
import { PrintSheet } from './PrintSheet';
import { RowDetailDrawer } from './RowDetailDrawer';
import { ScenarioTips } from './ScenarioTips';
import { SectionCard } from './SectionCard';

const THEME_STORAGE_KEY = 'binkit.theme.v1';
const TIPS_STORAGE_KEY = 'binkit.tips.dismissed.v1';
const CONFIG_SECTION_KEYS = ['kit_rules', 'bin_mapping'] as const;
type ConfigSectionKey = (typeof CONFIG_SECTION_KEYS)[number];

const FIELD_SECTION_MAP: Record<string, ConfigSectionKey> = {
  overrideSku: 'kit_rules',
  zoneKey: 'bin_mapping',
  aisleKey: 'bin_mapping',
  rackKey: 'bin_mapping',
  shelfKey: 'bin_mapping',
  singleFieldKey: 'bin_mapping'
};

type StatusTab = 'all' | 'ready' | 'review' | 'excluded';
type EngineFilter = 'all' | BundleEngine;

export interface FreeWorkbenchProps {
  initialOrders: OrderRecord[];
  initialSettings?: Partial<FreePicklistConfig>;
  wpRestConfig: { restUrl: string; nonce: string };
  onReloadOrders: () => void;
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function mergeInitialConfig(initialSettings?: Partial<FreePicklistConfig>): FreePicklistConfig {
  if (!initialSettings) return { ...DEFAULT_SINGLE_ORDER_CONFIG };
  return {
    ...DEFAULT_SINGLE_ORDER_CONFIG,
    ...initialSettings,
    parentSkuModeOverrides: {
      ...(initialSettings.parentSkuModeOverrides ?? {})
    },
    binMapping: {
      ...DEFAULT_SINGLE_ORDER_CONFIG.binMapping,
      ...(initialSettings.binMapping ?? {})
    },
    sortBy:
      initialSettings.sortBy === 'netQty' || initialSettings.sortBy === 'status'
        ? initialSettings.sortBy
        : 'sku',
    sortDir: initialSettings.sortDir === 'desc' ? 'desc' : 'asc'
  };
}

export function FreeWorkbench({
  initialOrders,
  initialSettings,
  wpRestConfig,
  onReloadOrders
}: FreeWorkbenchProps) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(
    initialOrders.length > 0 ? initialOrders[0].id : null
  );
  const [config, setConfig] = useState<FreePicklistConfig>(() =>
    mergeInitialConfig(initialSettings)
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusTab>('all');
  const [engineFilter, setEngineFilter] = useState<EngineFilter>('all');

  const [openSections, setOpenSections] = useState<Record<ConfigSectionKey, boolean>>({
    kit_rules: false,
    bin_mapping: false
  });

  const [overrideSkuInput, setOverrideSkuInput] = useState('');
  const [overrideModeInput, setOverrideModeInput] = useState<KitMode>('prepacked');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const fieldRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const [tipsVisible, setTipsVisible] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(TIPS_STORAGE_KEY) !== '1';
    } catch {
      return true;
    }
  });

  const [selectedRowKey, setSelectedRowKey] = useState<string | null>(null);
  const [pipelineOpen, setPipelineOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (initialOrders.length === 0) {
      setSelectedOrderId(null);
      return;
    }
    if (!initialOrders.some((o) => o.id === selectedOrderId)) {
      setSelectedOrderId(initialOrders[0].id);
    }
  }, [initialOrders, selectedOrderId]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage failure
    }
  }, [theme]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const activeOrder = useMemo(
    () => initialOrders.find((o) => o.id === selectedOrderId) ?? null,
    [initialOrders, selectedOrderId]
  );

  const result = useMemo(
    () => buildSingleOrderPicklist(activeOrder, config),
    [activeOrder, config]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return result.rows.filter((row) => {
      if (statusFilter === 'ready' && row.status !== 'ready') return false;
      if (statusFilter === 'review' && row.status !== 'review') return false;
      if (engineFilter !== 'all') {
        if (engineFilter === 'none') {
          if (row.bundleEngines.length > 0) return false;
        } else if (!row.bundleEngines.includes(engineFilter)) {
          return false;
        }
      }
      if (!q) return true;
      const haystack = [
        row.pickSku,
        row.currentSku,
        row.historicalSkus.join(' '),
        row.productName,
        row.binLabel,
        row.binCsvLabel,
        row.sources.map((s) => `#${s.orderNumber}`).join(' ')
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [result.rows, statusFilter, engineFilter, searchQuery]);

  const filteredExcluded = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return result.excludedRows;
    return result.excludedRows.filter((item) =>
      `${item.sku} ${item.productName} #${item.orderNumber} ${item.detail}`
        .toLowerCase()
        .includes(q)
    );
  }, [result.excludedRows, searchQuery]);

  const selectedRow: PicklistRow | null = useMemo(
    () => (selectedRowKey ? result.rows.find((r) => r.key === selectedRowKey) ?? null : null),
    [selectedRowKey, result.rows]
  );

  const triggerValidationErrors = useCallback((errors: Record<string, string>) => {
    setFieldErrors(errors);
    const errorKeys = Object.keys(errors);
    if (errorKeys.length === 0) return;

    const targetSections = new Set<ConfigSectionKey>();
    let hasUnmapped = false;
    for (const key of errorKeys) {
      const sec = FIELD_SECTION_MAP[key];
      if (sec) targetSections.add(sec);
      else hasUnmapped = true;
    }

    setOpenSections((prev) => {
      if (hasUnmapped) {
        return { kit_rules: true, bin_mapping: true };
      }
      const next = { ...prev };
      for (const s of targetSections) next[s] = true;
      return next;
    });

    const firstKey = errorKeys[0];
    window.setTimeout(() => {
      const el = fieldRefs.current[firstKey];
      if (el) {
        if (typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        el.focus();
      }
    }, 40);
  }, []);

  const handleAddOverride = () => {
    const clean = overrideSkuInput.trim().toUpperCase();
    if (!clean) {
      triggerValidationErrors({
        ...fieldErrors,
        overrideSku: 'Enter a parent bundle SKU (for example, GIFTBOX-PRE or KIT-WOO).'
      });
      return;
    }
    if (!/^[A-Z0-9._-]+$/.test(clean)) {
      triggerValidationErrors({
        ...fieldErrors,
        overrideSku: 'SKU overrides may contain letters, numbers, hyphens, dots, or underscores only.'
      });
      return;
    }
    const nextErrors = { ...fieldErrors };
    delete nextErrors.overrideSku;
    setFieldErrors(nextErrors);
    setConfig((prev) => ({
      ...prev,
      parentSkuModeOverrides: {
        ...prev.parentSkuModeOverrides,
        [clean]: overrideModeInput
      }
    }));
    setOverrideSkuInput('');
    setToast(`Added ${clean} → ${overrideModeInput} override`);
  };

  const handleRemoveOverride = (sku: string) => {
    setConfig((prev) => {
      const next = { ...prev.parentSkuModeOverrides };
      delete next[sku];
      return { ...prev, parentSkuModeOverrides: next };
    });
  };

  const handleApplyAndSaveRules = async () => {
    const errors: Record<string, string> = {};
    if (config.binMapping.preset === 'custom') {
      const metaPattern = /^[a-zA-Z0-9_-]+$/;
      const keysToCheck: Array<keyof typeof config.binMapping> = [
        'zoneKey',
        'aisleKey',
        'rackKey',
        'shelfKey',
        'singleFieldKey'
      ];
      const anyFilled = keysToCheck.some((k) => String(config.binMapping[k]).trim().length > 0);
      if (!anyFilled) {
        errors.zoneKey = 'Provide at least one bin meta key (e.g. _binkit_bin_zone or _warehouse_bin).';
      } else {
        for (const k of keysToCheck) {
          const val = String(config.binMapping[k]).trim();
          if (val && !metaPattern.test(val)) {
            errors[k] = 'WordPress meta keys may only include letters, numbers, underscores, and hyphens.';
          }
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      triggerValidationErrors(errors);
      return;
    }

    setFieldErrors({});
    try {
      const res = await fetch(`${wpRestConfig.restUrl}settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-WP-Nonce': wpRestConfig.nonce
        },
        body: JSON.stringify(config)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setToast('Saved rules to WordPress');
      onReloadOrders();
    } catch (err) {
      console.error('Failed saving BinKit settings to WP REST API:', err);
      setToast('Could not persist rules to WordPress — check permissions and retry');
    }
  };

  const handleSortClick = (key: FreeSortKey) => {
    setConfig((prev) => ({
      ...prev,
      sortBy: key,
      sortDir: prev.sortBy === key && prev.sortDir === 'asc' ? 'desc' : 'asc'
    }));
  };

  const handleExportPicklistCsv = () => {
    const csv = generatePicklistCsv(result);
    const stamp = new Date().toISOString().slice(0, 10);
    const orderTag = activeOrder ? `order-${activeOrder.number}-` : '';
    downloadTextFile(`binkit-picklist-${orderTag}${stamp}.csv`, csv, 'text/csv;charset=utf-8');
    setToast(`Exported ${result.rows.length} pick row(s) to CSV`);
  };

  const handleExportExceptionsCsv = () => {
    const csv = generateExceptionsCsv(result);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`binkit-exceptions-${stamp}.csv`, csv, 'text/csv;charset=utf-8');
    setToast(`Exported ${result.exceptions.length} exception(s) to CSV`);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setEngineFilter('all');
  };

  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== 'all' || engineFilter !== 'all';

  const kitRulesErrors = fieldErrors.overrideSku ? 1 : 0;
  const binMappingErrors = ['zoneKey', 'aisleKey', 'rackKey', 'shelfKey', 'singleFieldKey'].filter(
    (k) => Boolean(fieldErrors[k])
  ).length;

  const kitRulesSummary = [
    config.defaultKitMode === 'unpack' ? 'Unpack kits' : 'Pre-packed kits',
    config.skuReconciliationMode === 'preserve_historical'
      ? 'Preserve historical SKU'
      : 'Merge current SKU',
    config.deductRefunds ? 'Deduct refunds' : 'Gross qty',
    Object.keys(config.parentSkuModeOverrides).length > 0
      ? `${Object.keys(config.parentSkuModeOverrides).length} SKU override(s)`
      : null
  ]
    .filter(Boolean)
    .join(' · ');

  const binPresetLabels: Record<BinFieldPreset, string> = {
    binkit_4part: 'BinKit 4-part',
    pickscan_4part: 'Pick&Scan 4-part',
    single_warehouse_bin: 'Single _warehouse_bin',
    custom: 'Custom meta keys'
  };

  const binMappingSummary = `${binPresetLabels[config.binMapping.preset]} · Missing bins ${
    config.unassignedBinPlacement === 'top' ? 'first' : 'last'
  }`;

  const renderSortArrow = (key: FreeSortKey) => {
    if (config.sortBy !== key) return null;
    return <span aria-hidden="true">{config.sortDir === 'asc' ? '↑' : '↓'}</span>;
  };

  const ariaSortFor = (key: FreeSortKey): 'ascending' | 'descending' | 'none' => {
    if (config.sortBy !== key) return 'none';
    return config.sortDir === 'asc' ? 'ascending' : 'descending';
  };

  return (
    <div className="binkit-root is-wp-embedded" data-theme={theme}>
      <header className="bk-topbar">
        <div className="bk-topbar-left">
          <div className="bk-brand">
            <span className="bk-brand-mark">
              <BrandMarkIcon />
            </span>
            <span>BinKit Picklist</span>
          </div>
        </div>

        <div className="bk-topbar-right">
          <button type="button" className="bk-btn bk-btn-ghost bk-btn-sm" onClick={() => setDocsOpen(true)}>
            <BookIcon />
            Reference
          </button>

          <button
            type="button"
            className="bk-btn bk-btn-ghost bk-btn-icon"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            title={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          >
            {theme === 'light' ? <MoonIcon /> : <SunIcon />}
          </button>
        </div>
      </header>

      <main className="bk-container">
        <header className="bk-page-header">
          <div className="bk-page-title-group">
            <h1 className="bk-page-title">Bundle Sub-SKU Warehouse Picklist</h1>
            <p className="bk-page-subtitle">
              Read-only single-order physical picklist for WooCommerce Product Bundles and WPC Product Bundles (HPOS compatible).
            </p>
          </div>
          <div className="bk-header-actions">
            <button
              type="button"
              className="bk-btn"
              onClick={() => setPipelineOpen(true)}
              disabled={result.summary.ordersProcessed === 0}
            >
              <CheckCircleIcon />
              Verify pipeline
            </button>
            <button
              type="button"
              className="bk-btn"
              onClick={() => setPrintOpen(true)}
              disabled={result.rows.length === 0}
            >
              <PrinterIcon />
              Print pick slip
            </button>
            <button
              type="button"
              className="bk-btn bk-btn-primary"
              onClick={handleExportPicklistCsv}
              disabled={result.rows.length === 0}
            >
              <DownloadIcon />
              Export CSV
            </button>
          </div>
        </header>

        <ScenarioTips
          visible={tipsVisible}
          onDismiss={() => {
            setTipsVisible(false);
            try {
              window.localStorage.setItem(TIPS_STORAGE_KEY, '1');
            } catch {
              // ignore storage block
            }
          }}
        />

        <section className="bk-metrics-strip" aria-label="Order picklist summary">
          <div className="bk-metric-cell">
            <span className="bk-metric-label">Active order</span>
            <span className="bk-metric-value-wrap">
              <span className="bk-metric-value bk-mono">
                {activeOrder ? `#${activeOrder.number}` : '—'}
              </span>
              <span className="bk-metric-ctx bk-num">
                {result.summary.rawLineItems} raw line(s)
              </span>
            </span>
          </div>
          <div className="bk-metric-cell">
            <span className="bk-metric-label">Net physical units</span>
            <span className="bk-metric-value-wrap">
              <span className="bk-metric-value bk-num">{result.summary.totalNetUnits}</span>
              <span className="bk-metric-ctx bk-num">{result.rows.length} SKUs</span>
            </span>
          </div>
          <div className="bk-metric-cell">
            <span className="bk-metric-label">Refunded deducted</span>
            <span className="bk-metric-value-wrap">
              <span
                className={`bk-metric-value bk-num ${
                  result.summary.totalRefundedUnits > 0 ? 'is-warn' : ''
                }`}
              >
                {result.summary.totalRefundedUnits > 0
                  ? `-${result.summary.totalRefundedUnits}`
                  : '0'}
              </span>
              <span className="bk-metric-ctx bk-num">
                {result.summary.excludedRowsCount} lines excluded
              </span>
            </span>
          </div>
          <button
            type="button"
            className={`bk-metric-cell is-clickable ${statusFilter === 'review' ? 'is-active' : ''}`}
            onClick={() => setStatusFilter((prev) => (prev === 'review' ? 'all' : 'review'))}
            title="Filter table to rows requiring manual review"
          >
            <span className="bk-metric-label">Exceptions for review</span>
            <span className="bk-metric-value-wrap">
              <span
                className={`bk-metric-value bk-num ${
                  result.summary.exceptionCount > 0 ? 'is-danger' : ''
                }`}
              >
                {result.summary.exceptionCount}
              </span>
              <span className="bk-metric-ctx">
                {statusFilter === 'review' ? 'filtered' : 'click to filter'}
              </span>
            </span>
          </button>
        </section>

        <section className="bk-order-strip" aria-label="Select order">
          <div className="bk-order-strip-left">
            <span className="bk-order-strip-label">Select order</span>
            {initialOrders.map((order) => {
              const isSelected = order.id === selectedOrderId;
              const engines = Array.from(
                new Set(order.items.map((i) => i.bundleEngine).filter((e) => e !== 'none'))
              );
              return (
                <button
                  key={order.id}
                  type="button"
                  className={`bk-order-chip ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => setSelectedOrderId(order.id)}
                  aria-pressed={isSelected}
                  title={`Inspect order #${order.number} (${order.shippingMethod})`}
                >
                  <span className="bk-mono">#{order.number}</span>
                  {engines.length > 0 && (
                    <span>{engines.map((e) => e.toUpperCase()).join('+')}</span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="bk-order-strip-right">
            <button type="button" className="bk-link-btn" onClick={onReloadOrders}>
              Refresh orders ({initialOrders.length})
            </button>
          </div>
        </section>

        <div className="bk-sections-grid">
          <SectionCard
            id="kit_rules"
            index={CONFIG_SECTION_KEYS.indexOf('kit_rules')}
            title="Bundle & Refund Rules"
            summary={kitRulesSummary}
            open={openSections.kit_rules}
            onToggle={() =>
              setOpenSections((prev) => ({ ...prev, kit_rules: !prev.kit_rules }))
            }
            errorCount={kitRulesErrors}
          >
            <div className="bk-field-row">
              <div className="bk-field">
                <span className="bk-field-label">Default bundle assembly mode</span>
                <span className="bk-field-hint">
                  Unpack picks child SKUs; Pre-packed picks the parent box SKU only.
                </span>
                <div className="bk-segmented" role="group" aria-label="Default bundle assembly mode">
                  <button
                    type="button"
                    className={`bk-seg-btn ${config.defaultKitMode === 'unpack' ? 'is-active' : ''}`}
                    onClick={() => setConfig((p) => ({ ...p, defaultKitMode: 'unpack' }))}
                  >
                    Unpack children
                  </button>
                  <button
                    type="button"
                    className={`bk-seg-btn ${config.defaultKitMode === 'prepacked' ? 'is-active' : ''}`}
                    onClick={() => setConfig((p) => ({ ...p, defaultKitMode: 'prepacked' }))}
                  >
                    Pre-packed parent
                  </button>
                </div>
              </div>

              <div className="bk-field">
                <span className="bk-field-label">Renamed historical SKU handling</span>
                <span className="bk-field-hint">
                  Preserve keeps exact order snapshot SKUs separate; Merge combines with a drift flag.
                </span>
                <div className="bk-segmented" role="group" aria-label="Historical SKU reconciliation">
                  <button
                    type="button"
                    className={`bk-seg-btn ${
                      config.skuReconciliationMode === 'preserve_historical' ? 'is-active' : ''
                    }`}
                    onClick={() =>
                      setConfig((p) => ({ ...p, skuReconciliationMode: 'preserve_historical' }))
                    }
                  >
                    Preserve snapshot
                  </button>
                  <button
                    type="button"
                    className={`bk-seg-btn ${
                      config.skuReconciliationMode === 'merge_current' ? 'is-active' : ''
                    }`}
                    onClick={() =>
                      setConfig((p) => ({ ...p, skuReconciliationMode: 'merge_current' }))
                    }
                  >
                    Merge current
                  </button>
                </div>
              </div>
            </div>

            <div className="bk-field-row">
              <label className="bk-checkbox-row">
                <input
                  type="checkbox"
                  checked={config.deductRefunds}
                  onChange={(e) => setConfig((p) => ({ ...p, deductRefunds: e.target.checked }))}
                />
                <span>Deduct line-item partial &amp; full refunds from net pick qty</span>
              </label>
              <label className="bk-checkbox-row">
                <input
                  type="checkbox"
                  checked={config.excludeVirtual}
                  onChange={(e) => setConfig((p) => ({ ...p, excludeVirtual: e.target.checked }))}
                />
                <span>Exclude virtual and downloadable non-physical items</span>
              </label>
            </div>

            <div className="bk-field">
              <label htmlFor="bk-override-sku" className="bk-field-label">
                Per-parent bundle SKU mode override
              </label>
              <span className="bk-field-hint">
                Example: force <span className="bk-mono">KIT-WOO</span> to <span className="bk-mono">prepacked</span> if a bundle is pre-boxed in your warehouse.
              </span>
              <div className="bk-override-row">
                <input
                  id="bk-override-sku"
                  ref={(el) => {
                    fieldRefs.current.overrideSku = el;
                  }}
                  type="text"
                  className={`bk-input bk-mono ${fieldErrors.overrideSku ? 'is-invalid' : ''}`}
                  style={{ flex: 1 }}
                  value={overrideSkuInput}
                  onChange={(e) => {
                    setOverrideSkuInput(e.target.value);
                    if (fieldErrors.overrideSku) {
                      const next = { ...fieldErrors };
                      delete next.overrideSku;
                      setFieldErrors(next);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddOverride();
                    }
                  }}
                  placeholder="Parent SKU (e.g. KIT-WOO)"
                />
                <select
                  aria-label="Override kit mode"
                  className="bk-select"
                  value={overrideModeInput}
                  onChange={(e) => setOverrideModeInput(e.target.value as KitMode)}
                >
                  <option value="prepacked">Pre-packed (parent only)</option>
                  <option value="unpack">Unpack (child SKUs)</option>
                </select>
                <button type="button" className="bk-btn" onClick={handleAddOverride}>
                  Add override
                </button>
              </div>
              {fieldErrors.overrideSku && (
                <span className="bk-field-error" role="alert">
                  <AlertIcon size={13} />
                  {fieldErrors.overrideSku}
                </span>
              )}
              {Object.keys(config.parentSkuModeOverrides).length > 0 && (
                <div className="bk-override-list">
                  {Object.entries(config.parentSkuModeOverrides).map(([sku, mode]) => (
                    <span key={sku} className="bk-tag bk-mono">
                      {sku}: {mode}
                      <button
                        type="button"
                        className="bk-tag-remove"
                        onClick={() => handleRemoveOverride(sku)}
                        aria-label={`Remove override for ${sku}`}
                      >
                        <CloseIcon size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </SectionCard>

          <SectionCard
            id="bin_mapping"
            index={CONFIG_SECTION_KEYS.indexOf('bin_mapping')}
            title="Warehouse Bin Mapping"
            summary={binMappingSummary}
            open={openSections.bin_mapping}
            onToggle={() =>
              setOpenSections((prev) => ({ ...prev, bin_mapping: !prev.bin_mapping }))
            }
            errorCount={binMappingErrors}
          >
            <div className="bk-field-row">
              <div className="bk-field">
                <label htmlFor="bk-bin-preset" className="bk-field-label">
                  Product meta field preset
                </label>
                <span className="bk-field-hint">
                  Select how your store stores bin locations on WooCommerce products.
                </span>
                <select
                  id="bk-bin-preset"
                  className="bk-select"
                  value={config.binMapping.preset}
                  onChange={(e) => {
                    const preset = e.target.value as BinFieldPreset;
                    setConfig((p) => ({ ...p, binMapping: { ...BIN_FIELD_PRESETS[preset] } }));
                  }}
                >
                  <option value="binkit_4part">BinKit 4-part (_binkit_bin_*)</option>
                  <option value="pickscan_4part">Pick&amp;Scan 4-part (_pickscan_*)</option>
                  <option value="single_warehouse_bin">Single field (_warehouse_bin)</option>
                  <option value="custom">Custom meta keys</option>
                </select>
              </div>

              <div className="bk-field">
                <span className="bk-field-label">Unassigned bin placement</span>
                <span className="bk-field-hint">
                  Place missing-bin exceptions at the top when sorting by review status.
                </span>
                <div className="bk-segmented" role="group" aria-label="Unassigned bin placement">
                  <button
                    type="button"
                    className={`bk-seg-btn ${
                      config.unassignedBinPlacement === 'top' ? 'is-active' : ''
                    }`}
                    onClick={() => setConfig((p) => ({ ...p, unassignedBinPlacement: 'top' }))}
                  >
                    Top (flag first)
                  </button>
                  <button
                    type="button"
                    className={`bk-seg-btn ${
                      config.unassignedBinPlacement === 'bottom' ? 'is-active' : ''
                    }`}
                    onClick={() => setConfig((p) => ({ ...p, unassignedBinPlacement: 'bottom' }))}
                  >
                    Bottom
                  </button>
                </div>
              </div>
            </div>

            <div className="bk-field-row-4">
              {(['zoneKey', 'aisleKey', 'rackKey', 'shelfKey'] as const).map((field) => (
                <div key={field} className="bk-field">
                  <label htmlFor={`bk-${field}`} className="bk-field-label">
                    {field.replace('Key', '').replace(/^./, (c) => c.toUpperCase())} meta
                  </label>
                  <input
                    id={`bk-${field}`}
                    ref={(el) => {
                      fieldRefs.current[field] = el;
                    }}
                    type="text"
                    className={`bk-input bk-mono ${fieldErrors[field] ? 'is-invalid' : ''}`}
                    value={config.binMapping[field]}
                    disabled={config.binMapping.preset !== 'custom'}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        binMapping: { ...p.binMapping, [field]: e.target.value }
                      }))
                    }
                  />
                  {fieldErrors[field] && (
                    <span className="bk-field-error" role="alert">
                      {fieldErrors[field]}
                    </span>
                  )}
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" className="bk-btn" onClick={() => void handleApplyAndSaveRules()}>
                Save rules to WordPress
              </button>
            </div>
          </SectionCard>
        </div>

        <div className="bk-toolbar">
          <div className="bk-toolbar-group">
            <div className="bk-search-wrap">
              <span className="bk-search-icon">
                <SearchIcon />
              </span>
              <input
                type="search"
                className="bk-input bk-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter SKU, product, bin, or #order"
                aria-label="Filter picklist rows"
              />
            </div>

            <div className="bk-segmented" role="tablist" aria-label="Row status filter">
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === 'all'}
                className={`bk-seg-btn ${statusFilter === 'all' ? 'is-active' : ''}`}
                onClick={() => setStatusFilter('all')}
              >
                All ({result.rows.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === 'ready'}
                className={`bk-seg-btn ${statusFilter === 'ready' ? 'is-active' : ''}`}
                onClick={() => setStatusFilter('ready')}
              >
                Ready ({result.rows.length - result.summary.reviewRowsCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === 'review'}
                className={`bk-seg-btn ${statusFilter === 'review' ? 'is-active' : ''}`}
                onClick={() => setStatusFilter('review')}
              >
                Needs review ({result.summary.reviewRowsCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === 'excluded'}
                className={`bk-seg-btn ${statusFilter === 'excluded' ? 'is-active' : ''}`}
                onClick={() => setStatusFilter('excluded')}
              >
                Excluded ({result.excludedRows.length})
              </button>
            </div>

            <select
              aria-label="Filter by bundle source"
              className="bk-select"
              value={engineFilter}
              onChange={(e) => setEngineFilter(e.target.value as EngineFilter)}
            >
              <option value="all">All bundle sources</option>
              <option value="woo">Woo Product Bundles</option>
              <option value="wpc">WPC Product Bundles</option>
              <option value="none">Standalone items</option>
            </select>
          </div>

          <div className="bk-toolbar-group">
            {result.exceptions.length > 0 && (
              <button type="button" className="bk-btn bk-btn-sm" onClick={handleExportExceptionsCsv}>
                Exceptions CSV ({result.exceptions.length})
              </button>
            )}
            <select
              aria-label="Sort picklist rows"
              className="bk-select"
              value={config.sortBy}
              onChange={(e) => handleSortClick(e.target.value as FreeSortKey)}
            >
              <option value="sku">Sort: Pick SKU</option>
              <option value="netQty">Sort: Net pick qty</option>
              <option value="status">Sort: Review exceptions first</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="bk-active-filters" aria-label="Active filters">
            {searchQuery.trim() && (
              <span className="bk-tag">
                Search: {searchQuery.trim()}
                <button
                  type="button"
                  className="bk-tag-remove"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                >
                  <CloseIcon size={12} />
                </button>
              </span>
            )}
            {statusFilter !== 'all' && (
              <span className="bk-tag">
                View: {statusFilter}
                <button
                  type="button"
                  className="bk-tag-remove"
                  onClick={() => setStatusFilter('all')}
                  aria-label="Clear status filter"
                >
                  <CloseIcon size={12} />
                </button>
              </span>
            )}
            {engineFilter !== 'all' && (
              <span className="bk-tag">
                Source: {engineFilter.toUpperCase()}
                <button
                  type="button"
                  className="bk-tag-remove"
                  onClick={() => setEngineFilter('all')}
                  aria-label="Clear bundle source filter"
                >
                  <CloseIcon size={12} />
                </button>
              </span>
            )}
            <button type="button" className="bk-link-btn" onClick={handleClearFilters}>
              Clear filters
            </button>
          </div>
        )}

        <div className="bk-table-shell">
          {result.summary.ordersProcessed === 0 ? (
            <EmptyGuide
              variant="initial"
              initialTitle="No processing or on-hold orders found"
              initialDescription="Once your WooCommerce store has an order in Processing or On-Hold status, select it above to generate a read-only warehouse picklist."
              onRefresh={onReloadOrders}
            />
          ) : statusFilter === 'excluded' ? (
            filteredExcluded.length === 0 ? (
              <EmptyGuide variant="filtered" onClearFilters={handleClearFilters} />
            ) : (
              <table className="bk-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>SKU</th>
                    <th>Product</th>
                    <th className="is-num">Qty</th>
                    <th>Exclusion reason</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExcluded.map((ex) => (
                    <tr key={`${ex.orderId}-${ex.itemId}-${ex.reason}`}>
                      <td className="bk-mono">#{ex.orderNumber}</td>
                      <td className="bk-mono">{ex.sku}</td>
                      <td>
                        <div className="bk-product-name">{ex.productName}</div>
                      </td>
                      <td className="is-num bk-qty-muted">{ex.quantity}</td>
                      <td>
                        <div className="bk-mono" style={{ fontSize: 11, color: 'var(--bk-text-secondary)' }}>
                          {ex.reason}
                        </div>
                        <div className="bk-field-hint">{ex.detail}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : filteredRows.length === 0 ? (
            <EmptyGuide
              variant={
                statusFilter === 'review' && result.summary.reviewRowsCount === 0
                  ? 'clean_exceptions'
                  : 'filtered'
              }
              onClearFilters={handleClearFilters}
            />
          ) : (
            <table className="bk-table">
              <thead>
                <tr>
                  <th>Bin location</th>
                  <th className="is-sortable" aria-sort={ariaSortFor('sku')}>
                    <button
                      type="button"
                      className="bk-sort-header"
                      onClick={() => handleSortClick('sku')}
                    >
                      Pick SKU {renderSortArrow('sku')}
                    </button>
                  </th>
                  <th>Product &amp; source</th>
                  <th className="is-num">Ordered</th>
                  <th className="is-num">Refunded</th>
                  <th className="is-num is-sortable" aria-sort={ariaSortFor('netQty')}>
                    <button
                      type="button"
                      className="bk-sort-header"
                      onClick={() => handleSortClick('netQty')}
                    >
                      Net pick {renderSortArrow('netQty')}
                    </button>
                  </th>
                  <th className="is-sortable" aria-sort={ariaSortFor('status')}>
                    <button
                      type="button"
                      className="bk-sort-header"
                      onClick={() => handleSortClick('status')}
                    >
                      Status {renderSortArrow('status')}
                    </button>
                  </th>
                  <th style={{ textAlign: 'right' }}>Lineage</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => {
                  const hasError =
                    row.exceptions.includes('DELETED_PRODUCT') ||
                    row.exceptions.includes('MISSING_SKU');
                  return (
                    <tr
                      key={row.key}
                      className={row.status === 'review' ? 'is-review' : undefined}
                    >
                      <td>
                        {row.binSegments.length > 0 ? (
                          <span className="bk-bin-rail" aria-label={`Bin ${row.binCsvLabel}`}>
                            {row.binSegments.map((seg, i) => (
                              <span key={`${seg}-${i}`} className="bk-bin-seg">
                                {seg}
                              </span>
                            ))}
                          </span>
                        ) : (
                          <span className="bk-bin-missing">UNASSIGNED</span>
                        )}
                      </td>
                      <td>
                        <div className="bk-sku-cell">
                          <button
                            type="button"
                            className="bk-sku-link"
                            onClick={() => setSelectedRowKey(row.key)}
                          >
                            {row.pickSku}
                          </button>
                          {row.skuDrift && (
                            <span className="bk-sku-drift">
                              {row.historicalSkus[0] || row.pickSku} → {row.currentSku}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="bk-product-cell">
                        <div className="bk-product-name" title={row.productName}>
                          {row.productName}
                        </div>
                        <div className="bk-product-meta">
                          <span className="bk-mono">
                            {Array.from(new Set(row.sources.map((s) => `#${s.orderNumber}`))).join(
                              ' '
                            )}
                          </span>
                          {row.bundleEngines.length > 0 && (
                            <span>
                              {row.bundleEngines
                                .map((e) => (e === 'woo' ? 'Woo Bundle' : 'WPC Bundle'))
                                .join(' + ')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="is-num bk-qty-muted">{row.grossQty}</td>
                      <td className="is-num">
                        {row.refundedQty > 0 ? (
                          <span className="bk-qty-refund">-{row.refundedQty}</span>
                        ) : (
                          <span className="bk-qty-muted">–</span>
                        )}
                      </td>
                      <td className="is-num bk-qty-net">{row.netQty}</td>
                      <td>
                        {row.status === 'ready' ? (
                          <span className="bk-status-cell bk-status-ready">
                            <span className="bk-dot bk-dot-success" />
                            <span>Ready</span>
                          </span>
                        ) : (
                          <span
                            className={`bk-status-cell ${
                              hasError ? 'bk-status-error' : 'bk-status-review'
                            }`}
                          >
                            <span
                              className={`bk-dot ${hasError ? 'bk-dot-danger' : 'bk-dot-warning'}`}
                            />
                            <span>Review ({row.exceptions.length})</span>
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="bk-btn bk-btn-ghost bk-btn-sm bk-row-action"
                          onClick={() => setSelectedRowKey(row.key)}
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <RowDetailDrawer
          row={selectedRow}
          exceptions={result.exceptions}
          onClose={() => setSelectedRowKey(null)}
        />

        <PipelineDrawer
          open={pipelineOpen}
          result={result}
          modeLabel="Single-Order Picklist"
          onClose={() => setPipelineOpen(false)}
          onDownloadExceptionsCsv={handleExportExceptionsCsv}
        />

        <DocumentDrawer open={docsOpen} onClose={() => setDocsOpen(false)} />

        <PrintSheet
          open={printOpen}
          result={result}
          onClose={() => setPrintOpen(false)}
        />
      </main>

      {toast && (
        <div className="bk-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
