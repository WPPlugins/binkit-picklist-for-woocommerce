import { Drawer } from './Drawer';

interface DocumentDrawerProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Embedded reference drawer (optimize-ux-ui DocumentDrawer pattern):
 * Keeps warehouse leads in context instead of bouncing them out to external tabs.
 */
export function DocumentDrawer({ open, onClose }: DocumentDrawerProps) {
  return (
    <Drawer
      open={open}
      title="BinKit Reference & Field Map"
      subtitle="WooCommerce Product Bundles, WPC Product Bundles, HPOS & refund behavior"
      onClose={onClose}
      footer={
        <button type="button" className="bk-btn bk-btn-primary" onClick={onClose}>
          Close reference
        </button>
      }
    >
      <div className="bk-detail-block">
        <h3 className="bk-detail-heading">1. Supported bundle metadata keys</h3>
        <div className="bk-table-shell">
          <table className="bk-table">
            <thead>
              <tr>
                <th>Engine</th>
                <th>Parent meta</th>
                <th>Child meta</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Woo Product Bundles</td>
                <td className="bk-mono">_bundled_items, _bundle_cart_key</td>
                <td className="bk-mono">_bundled_by</td>
              </tr>
              <tr>
                <td>WPC Product Bundles</td>
                <td className="bk-mono">_woosb_ids</td>
                <td className="bk-mono">_woosb_parent_id</td>
              </tr>
              <tr>
                <td>BinKit Checkout Snapshot</td>
                <td className="bk-mono" colSpan={2}>
                  _binkit_sku_snapshot, _binkit_bin_snapshot
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="bk-detail-block">
        <h3 className="bk-detail-heading">2. Unpack vs Pre-assembled kit modes</h3>
        <p className="bk-field-hint" style={{ margin: 0 }}>
          <strong>Unpack (assembled at pack)</strong>: Excludes the parent container line so warehouse pickers do not pull phantom bundle shells, and totals only physical child SKUs.
        </p>
        <p className="bk-field-hint" style={{ margin: 0 }}>
          <strong>Pre-packed (pre-assembled kit)</strong>: Picks the parent kit SKU (for example, <span className="bk-mono">GIFTBOX-PRE</span>) and skips child component lines. Configure per product under <em>Product Data → Inventory</em> or add a parent SKU override in Section 1.
        </p>
      </div>

      <div className="bk-detail-block">
        <h3 className="bk-detail-heading">3. Historical SKU snapshots &amp; legacy orders</h3>
        <p className="bk-field-hint" style={{ margin: 0 }}>
          New orders capture <span className="bk-mono">_binkit_sku_snapshot</span> during checkout via WooCommerce CRUD (HPOS compatible). Orders placed before BinKit was installed do not contain a snapshot and are explicitly marked <span className="bk-mono">MISSING_SKU_SNAPSHOT</span> so staff verify live catalog SKUs instead of assuming accuracy.
        </p>
      </div>

      <div className="bk-detail-block">
        <h3 className="bk-detail-heading">4. Read-only guarantee &amp; disclaimer</h3>
        <p className="bk-field-hint" style={{ margin: 0 }}>
          BinKit never changes order statuses, stock levels, or payment records. In browser standalone mode, imported JSON files stay in local memory and are never uploaded. BinKit is an independent tool not affiliated with WooCommerce, Automattic, or WPClever.
        </p>
      </div>
    </Drawer>
  );
}
