import type { PicklistException, PicklistRow } from '../../core/picklist-types';
import { Drawer } from './Drawer';

interface RowDetailDrawerProps {
  row: PicklistRow | null;
  exceptions: PicklistException[];
  onClose: () => void;
}

export function RowDetailDrawer({ row, exceptions, onClose }: RowDetailDrawerProps) {
  const rowExceptions = row
    ? exceptions.filter((ex) =>
        row.sources.some((s) => s.orderId === ex.orderId && s.itemId === ex.itemId)
      )
    : [];

  return (
    <Drawer
      open={Boolean(row)}
      title={row ? `SKU ${row.pickSku}` : 'Row Lineage'}
      subtitle={row ? row.productName : undefined}
      onClose={onClose}
      footer={
        <button type="button" className="bk-btn" onClick={onClose}>
          Close lineage
        </button>
      }
    >
      {row && (
        <>
          <div className="bk-kv-grid">
            <div className="bk-kv-item">
              <span className="bk-kv-label">Warehouse bin</span>
              <span className="bk-kv-val bk-mono">{row.binLabel}</span>
            </div>
            <div className="bk-kv-item">
              <span className="bk-kv-label">Net units to pick</span>
              <span className="bk-kv-val bk-num">
                {row.netQty} (ordered {row.grossQty}, refunded {row.refundedQty})
              </span>
            </div>
            <div className="bk-kv-item">
              <span className="bk-kv-label">Historical SKU snapshot(s)</span>
              <span className="bk-kv-val bk-mono">
                {row.historicalSkus.length > 0 ? row.historicalSkus.join(', ') : 'None (pre-install)'}
              </span>
            </div>
            <div className="bk-kv-item">
              <span className="bk-kv-label">Live catalog SKU</span>
              <span className="bk-kv-val bk-mono">{row.currentSku || 'Deleted / missing'}</span>
            </div>
          </div>

          {rowExceptions.length > 0 && (
            <div className="bk-detail-block">
              <h3 className="bk-detail-heading">Exceptions requiring manual confirmation</h3>
              {rowExceptions.map((ex) => (
                <div
                  key={ex.id}
                  className={`bk-exception-item ${ex.severity === 'error' ? 'is-error' : ''}`}
                >
                  <span className="bk-exception-code">{ex.code}</span>
                  <span className="bk-exception-msg">{ex.message}</span>
                  <span className="bk-exception-action">Next step: {ex.recommendedAction}</span>
                </div>
              ))}
            </div>
          )}

          <div className="bk-detail-block">
            <h3 className="bk-detail-heading">
              Order line lineage ({row.sources.length} {row.sources.length === 1 ? 'line' : 'lines'} across {row.orderCount} {row.orderCount === 1 ? 'order' : 'orders'})
            </h3>
            <div className="bk-table-shell">
              <table className="bk-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Source</th>
                    <th className="is-num">Ord</th>
                    <th className="is-num">Ref</th>
                    <th className="is-num">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {row.sources.map((src) => (
                    <tr key={`${src.orderId}-${src.itemId}`}>
                      <td className="bk-mono">
                        #{src.orderNumber}
                        <div className="bk-product-meta">line {src.itemId}</div>
                      </td>
                      <td>
                        <div>
                          {src.bundleEngine === 'woo'
                            ? 'Woo Bundle'
                            : src.bundleEngine === 'wpc'
                              ? 'WPC Bundle'
                              : 'Standalone'}
                        </div>
                        {src.parentSku && (
                          <div className="bk-product-meta bk-mono">parent: {src.parentSku}</div>
                        )}
                      </td>
                      <td className="is-num">{src.orderedQty}</td>
                      <td className="is-num">
                        {src.refundedQty > 0 ? (
                          <span className="bk-qty-refund">-{src.refundedQty}</span>
                        ) : (
                          <span className="bk-qty-muted">–</span>
                        )}
                      </td>
                      <td className="is-num bk-qty-net">{src.netQty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </Drawer>
  );
}
