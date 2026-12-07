import { BoxEmptyIcon, CheckCircleIcon } from './Icons';

interface EmptyGuideProps {
  variant: 'initial' | 'filtered' | 'clean_exceptions';
  initialTitle?: string;
  initialDescription?: string;
  onLoadSample?: () => void;
  onOpenImport?: () => void;
  onRefresh?: () => void;
  onClearFilters?: () => void;
}

/**
 * Three distinct empty states (rules.md E6 & GitLab Pajamas Empty States):
 * 1. First-time empty (no orders loaded)
 * 2. Filtered empty (active search/filter returned zero rows)
 * 3. Expected healthy empty (zero exceptions requiring review)
 */
export function EmptyGuide({
  variant,
  initialTitle,
  initialDescription,
  onLoadSample,
  onOpenImport,
  onRefresh,
  onClearFilters
}: EmptyGuideProps) {
  if (variant === 'clean_exceptions') {
    return (
      <div className="bk-empty" role="status">
        <span className="bk-empty-icon" style={{ color: 'var(--bk-success)' }}>
          <CheckCircleIcon size={26} />
        </span>
        <h3 className="bk-empty-title">No exceptions in selected orders</h3>
        <p className="bk-empty-desc">
          Every physical line has an active catalog product, a verified SKU snapshot, and assigned warehouse bin coordinates.
        </p>
        {onClearFilters && (
          <div className="bk-empty-actions">
            <button type="button" className="bk-btn" onClick={onClearFilters}>
              Show all pick rows
            </button>
          </div>
        )}
      </div>
    );
  }

  if (variant === 'filtered') {
    return (
      <div className="bk-empty" role="status">
        <span className="bk-empty-icon">
          <BoxEmptyIcon size={26} />
        </span>
        <h3 className="bk-empty-title">No pick rows match current filters</h3>
        <p className="bk-empty-desc">
          Try clearing your search query or switching the bundle engine and status filter back to all rows.
        </p>
        {onClearFilters && (
          <div className="bk-empty-actions">
            <button type="button" className="bk-btn" onClick={onClearFilters}>
              Clear filters
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bk-empty">
      <span className="bk-empty-icon">
        <BoxEmptyIcon size={28} />
      </span>
      <h3 className="bk-empty-title">{initialTitle ?? 'No orders selected for this pick wave'}</h3>
      <p className="bk-empty-desc">
        {initialDescription ??
          'Load the synthetic benchmark orders (Woo Product Bundles + WPC Product Bundles + partial refund + SKU rename) or import a WooCommerce REST orders JSON file locally.'}
      </p>
      <div className="bk-empty-actions">
        {onLoadSample && (
          <button type="button" className="bk-btn bk-btn-primary" onClick={onLoadSample}>
            Load sample orders
          </button>
        )}
        {onOpenImport && (
          <button type="button" className="bk-btn" onClick={onOpenImport}>
            Import orders JSON
          </button>
        )}
        {onRefresh && (
          <button type="button" className="bk-btn bk-btn-primary" onClick={onRefresh}>
            Refresh orders
          </button>
        )}
      </div>
    </div>
  );
}
