import { useEffect } from 'react';
import type { BasePicklistResult } from '../../core/picklist-types';
import { PrinterIcon } from './Icons';

interface PrintSheetProps {
  open: boolean;
  result: BasePicklistResult;
  onClose: () => void;
}

export function PrintSheet({ open, result, onClose }: PrintSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const generatedAt = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  const orderList = result.processedOrderIds.map((id) => `#${id}`).join(', ');

  return (
    <div className="bk-print-overlay" role="dialog" aria-modal="true" aria-label="Printable warehouse pick slip">
      <div className="bk-print-bar">
        <div>
          <strong>Print Preview</strong>
          <span style={{ marginLeft: 8, color: 'var(--bk-text-secondary)', fontSize: 12 }}>
            Formatted for A4 / US Letter warehouse clipboards
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="bk-btn" onClick={onClose}>
            Back to workbench
          </button>
          <button type="button" className="bk-btn bk-btn-primary" onClick={() => window.print()}>
            <PrinterIcon />
            Print pick slip
          </button>
        </div>
      </div>

      <article className="bk-print-sheet">
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0f172a', paddingBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 18 }}>Warehouse Physical Picklist</h1>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: '#475569' }}>
              Orders: <span className="bk-mono">{orderList || 'None'}</span>
            </p>
          </div>
          <div style={{ textAlign: 'right', fontSize: 12, color: '#475569' }}>
            <div>Generated: <span className="bk-mono">{generatedAt}</span></div>
            <div className="bk-num">
              <strong>{result.summary.totalNetUnits}</strong> net physical units ({result.rows.length} pick lines)
            </div>
          </div>
        </header>

        <table>
          <thead>
            <tr>
              <th style={{ width: 28 }}>Pick</th>
              <th>Bin Location</th>
              <th>SKU</th>
              <th>Item &amp; Orders</th>
              <th className="is-num">Ref</th>
              <th className="is-num">Net Qty</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row) => (
              <tr key={row.key}>
                <td>
                  <span className="bk-print-checkbox" aria-hidden="true" />
                </td>
                <td className="bk-mono" style={{ fontWeight: 600 }}>
                  {row.binCsvLabel}
                </td>
                <td className="bk-mono">
                  <div style={{ fontWeight: 600 }}>{row.pickSku}</div>
                  {row.skuDrift && (
                    <div style={{ fontSize: 11, color: '#b45309' }}>
                      now {row.currentSku}
                    </div>
                  )}
                </td>
                <td>
                  <div>{row.productName}</div>
                  <div style={{ fontSize: 11, color: '#475569' }} className="bk-mono">
                    {Array.from(new Set(row.sources.map((s) => `#${s.orderNumber}`))).join(' ')}
                  </div>
                </td>
                <td className="is-num">
                  {row.refundedQty > 0 ? `-${row.refundedQty}` : '–'}
                </td>
                <td className="is-num" style={{ fontSize: 14, fontWeight: 700 }}>
                  {row.netQty}
                </td>
                <td style={{ fontSize: 11, color: row.status === 'review' ? '#b45309' : '#475569' }}>
                  {row.exceptions.length > 0 ? row.exceptions.join(', ') : 'OK'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {result.exceptions.length > 0 && (
          <section style={{ marginTop: 18, padding: 12, border: '1px solid #b45309', borderRadius: 4 }}>
            <h2 style={{ margin: '0 0 6px', fontSize: 13 }}>
              Manual Warehouse Verification Required ({result.exceptions.length})
            </h2>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 11, lineHeight: 1.5 }}>
              {result.exceptions.map((ex) => (
                <li key={ex.id}>
                  <strong className="bk-mono">{ex.code}</strong> (Order #{ex.orderNumber}, {ex.sku}): {ex.message}
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer style={{ marginTop: 20, paddingTop: 10, borderTop: '1px solid #cbd5e1', display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#64748b' }}>
          <span>Picker initials: __________________ &nbsp;&nbsp; Checked by: __________________</span>
          <span>Generated locally by BinKit Picklist (read-only)</span>
        </footer>
      </article>
    </div>
  );
}
