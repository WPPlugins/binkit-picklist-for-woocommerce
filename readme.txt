=== BinKit Picklist for WooCommerce ===
Contributors: ericqin
Tags: woocommerce, picklist, product bundles, warehouse, fulfillment
Requires at least: 6.5
Tested up to: 7.1
Requires PHP: 8.1
Stable tag: 0.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Read-only warehouse picklists for WooCommerce & WPC Product Bundles with refund deduction, checkout SKU snapshots, and exception review.

== Description ==

BinKit Picklist for WooCommerce generates accurate, read-only warehouse picking lists from WooCommerce orders containing standard products, WooCommerce Product Bundles, and WPC Product Bundles.

Key capabilities included in this free plugin:

* **Dual Bundle Engine Support**: Recognizes WooCommerce Product Bundles (`_bundle_cart_key`, `_bundled_by`, `_bundled_items`) and WPC Product Bundles (`_woosb_ids`, `_woosb_parent_id`).
* **Assembled-at-Pack vs Pre-Assembled Kits**: Exclude container parent rows when pickers pull individual child SKUs, or mark pre-assembled kits to pick the parent box SKU only.
* **Line-Item Refund Deduction**: Deducts partial refunds per line item and removes fully refunded or virtual/downloadable lines from physical pick quantities.
* **Checkout SKU & Bin Snapshots**: Stamps `_binkit_sku_snapshot` and `_binkit_bin_snapshot` on new orders via HPOS-compatible CRUD hooks so later SKU renames or deleted products remain auditable.
* **No Silent Drops**: Discontinued child products, changed SKUs, missing checkout snapshots, and unassigned warehouse bins are surfaced in an explicit manual-review queue.
* **Single-Order Print & CSV**: Generate printable pick slips and formula-safe CSV exports for any individual order.
* **Read-Only & Private**: Runs locally inside your WordPress admin. Never mutates order status, stock, or payments, and sends zero data to external servers.
* **HPOS Compatible**: Built strictly on WooCommerce CRUD APIs and declares `custom_order_tables` compatibility.

= Optional Companion Add-on =

An independently distributed GPLv2+ companion plugin (**BinKit Picklist Pro**) is available separately on our website for multi-order wave aggregation and warehouse bin-route sorting (`Zone → Aisle → Rack → Shelf`). This free plugin is complete and self-contained on its own.

= Disclaimer =

BinKit is an independent tool and is not affiliated with or endorsed by WooCommerce, Automattic, or WPClever. Warehouse teams remain responsible for verifying physical quantities and exception rows prior to dispatch.

== Installation ==

1. Upload the `binkit-picklist-for-woocommerce` directory to `/wp-content/plugins/` or install via the WordPress Plugins screen.
2. Activate the plugin through the Plugins screen in WordPress.
3. Open **WooCommerce → BinKit Picklist** to inspect orders, configure kit modes, and print or export picklists.
4. Optionally enter warehouse bin coordinates (`Zone`, `Aisle`, `Rack`, `Shelf`) and per-bundle assembly mode under **Product Data → Inventory**.

== Frequently Asked Questions ==

= Does BinKit modify my orders, stock, or refunds? =

No. Aside from saving SKU and bin snapshots on newly created order line items (and optional bin coordinates you enter on products), picklist generation is strictly read-only.

= Can BinKit restore historical SKUs for orders placed before installation? =

No. WooCommerce does not natively preserve prior SKUs after catalog renames. BinKit flags pre-install orders that lack a checkout snapshot so your warehouse team can double-check them manually.

= Is this plugin compatible with WooCommerce HPOS? =

Yes. BinKit uses `WC_Order` CRUD methods exclusively and declares `custom_order_tables` compatibility.

== Screenshots ==

1. Warehouse picklist workbench with structured bin coordinates (Zone, Aisle, Rack, Shelf), refund deductions, historical SKU drift badges, and missing-bin review flags.
2. Order lineage and exception detail drawer showing historical vs. current catalog SKUs, per-order ordered/refunded/net math, and warehouse verification guidance.
3. Four-stage pipeline verification drawer summarizing order reads, bundle unpack/prepacked exclusions, partial refund deductions, and flagged exceptions before release.

== Source Code & Build Instructions ==

The compiled admin workbench files in `assets/admin/binkit-admin.js` and `assets/admin/binkit-admin.css` are built from the human-readable TypeScript, React, and CSS source files bundled in the `source/` directory of this plugin (`source/core/`, `source/src/`, `source/package.json`, `source/tsconfig.json`, and `source/vite.wp-free.config.ts`).

To rebuild the compiled assets locally (requires Node.js 24+ and npm):

1. Enter the `source/` directory.
2. Run `npm install` to install React, TypeScript, and Vite build dependencies.
3. Run `npm run build` (which executes `vite build --config vite.wp-free.config.ts`) to regenerate `../assets/admin/binkit-admin.js` and `../assets/admin/binkit-admin.css`.

== Changelog ==

= 0.1.0 =
* Initial release with WooCommerce Product Bundles and WPC Product Bundles support, HPOS compatibility, checkout SKU/bin snapshots, refund deduction, and printable single-order picklists.
