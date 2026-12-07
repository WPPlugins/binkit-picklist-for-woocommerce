<?php
/**
 * Plugin Name:       BinKit Picklist for WooCommerce
 * Plugin URI:        https://binkit.humancopilotlab.com/wporg/
 * Description:       Read-only warehouse picklist for WooCommerce Product Bundles & WPC Product Bundles with historical SKU snapshots, partial refund deduction, and exception review.
 * Version:           0.1.0
 * Requires at least: 6.5
 * Requires PHP:      8.1
 * Requires Plugins:  woocommerce
 * WC requires at least: 8.2
 * WC tested up to:   11.4
 * Author:            ericqin
 * License:           GPLv2 or later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       binkit-picklist-for-woocommerce
 */

declare(strict_types=1);

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'BINKIT_PICKLIST_VERSION', '0.1.0' );
define( 'BINKIT_PICKLIST_FILE', __FILE__ );
define( 'BINKIT_PICKLIST_DIR', plugin_dir_path( __FILE__ ) );
define( 'BINKIT_PICKLIST_URL', plugin_dir_url( __FILE__ ) );

// Declare WooCommerce High-Performance Order Storage (HPOS) compatibility.
add_action(
	'before_woocommerce_init',
	static function (): void {
		if ( class_exists( \Automattic\WooCommerce\Utilities\FeaturesUtil::class ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility(
				'custom_order_tables',
				__FILE__,
				true
			);
		}
	}
);

require_once BINKIT_PICKLIST_DIR . 'includes/class-binkit-order-reader.php';
require_once BINKIT_PICKLIST_DIR . 'includes/class-binkit-rest-controller.php';

/**
 * Capture immutable SKU and bin coordinate snapshots when new order line items are created.
 * Uses HPOS-compatible CRUD methods only (never direct wp_postmeta writes).
 *
 * @param mixed $item Order line item candidate.
 */
function binkit_capture_line_item_snapshots( $item ): void {
	if ( ! $item instanceof WC_Order_Item_Product ) {
		return;
	}
	$product = $item->get_product();
	if ( ! $product instanceof WC_Product ) {
		return;
	}

	if ( '' === trim( (string) $item->get_meta( '_binkit_sku_snapshot', true ) ) ) {
		$sku = trim( (string) $product->get_sku() );
		if ( '' !== $sku ) {
			$item->update_meta_data( '_binkit_sku_snapshot', sanitize_text_field( $sku ) );
		}
	}

	if ( '' === trim( (string) $item->get_meta( '_binkit_bin_snapshot', true ) ) ) {
		$bin_snapshot = BinKit_Order_Reader::format_product_bin_snapshot( $product );
		if ( '' !== $bin_snapshot ) {
			$item->update_meta_data( '_binkit_bin_snapshot', sanitize_text_field( $bin_snapshot ) );
		}
	}
}

add_action(
	'woocommerce_checkout_create_order_line_item',
	static function ( $item, $cart_item_key, $values, $order ): void {
		binkit_capture_line_item_snapshots( $item );
	},
	20,
	4
);

add_action(
	'woocommerce_before_order_item_object_save',
	static function ( $item ): void {
		if ( $item instanceof WC_Order_Item_Product && 0 === (int) $item->get_id() ) {
			binkit_capture_line_item_snapshots( $item );
		}
	},
	20,
	1
);

/**
 * Product inventory panel fields for physical warehouse bin coordinates and kit assembly mode.
 */
add_action(
	'woocommerce_product_options_inventory_product_data',
	static function (): void {
		echo '<div class="options_group binkit_bin_fields">';
		woocommerce_wp_text_input(
			array(
				'id'          => '_binkit_bin_zone',
				'label'       => __( 'Warehouse Zone', 'binkit-picklist-for-woocommerce' ),
				'placeholder' => 'e.g. B',
				'desc_tip'    => false,
				'description' => __( 'Physical warehouse zone used by BinKit picklists.', 'binkit-picklist-for-woocommerce' ),
			)
		);
		woocommerce_wp_text_input(
			array(
				'id'          => '_binkit_bin_aisle',
				'label'       => __( 'Aisle', 'binkit-picklist-for-woocommerce' ),
				'placeholder' => 'e.g. 02',
			)
		);
		woocommerce_wp_text_input(
			array(
				'id'          => '_binkit_bin_rack',
				'label'       => __( 'Rack', 'binkit-picklist-for-woocommerce' ),
				'placeholder' => 'e.g. R1',
			)
		);
		woocommerce_wp_text_input(
			array(
				'id'          => '_binkit_bin_shelf',
				'label'       => __( 'Shelf', 'binkit-picklist-for-woocommerce' ),
				'placeholder' => 'e.g. S2',
			)
		);
		woocommerce_wp_select(
			array(
				'id'          => '_binkit_kit_mode',
				'label'       => __( 'BinKit Bundle Mode', 'binkit-picklist-for-woocommerce' ),
				'description' => __( 'For bundle parents: choose whether pickers pull individual child SKUs (unpack) or one pre-assembled parent box (prepacked).', 'binkit-picklist-for-woocommerce' ),
				'options'     => array(
					''          => __( 'Use global BinKit default', 'binkit-picklist-for-woocommerce' ),
					'unpack'    => __( 'Assembled at pack (pick child SKUs)', 'binkit-picklist-for-woocommerce' ),
					'prepacked' => __( 'Pre-assembled kit (pick parent SKU only)', 'binkit-picklist-for-woocommerce' ),
				),
			)
		);
		echo '</div>';
	}
);

add_action(
	'woocommerce_admin_process_product_object',
	static function ( WC_Product $product ): void {
		$fields = array(
			'_binkit_bin_zone',
			'_binkit_bin_aisle',
			'_binkit_bin_rack',
			'_binkit_bin_shelf',
		);

		foreach ( $fields as $meta_key ) {
			// phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce is verified by WooCommerce core prior to this hook.
			if ( isset( $_POST[ $meta_key ] ) ) {
				// phpcs:ignore WordPress.Security.NonceVerification.Missing
				$val = sanitize_text_field( wp_unslash( (string) $_POST[ $meta_key ] ) );
				$product->update_meta_data( $meta_key, $val );
			}
		}

		// phpcs:ignore WordPress.Security.NonceVerification.Missing
		if ( isset( $_POST['_binkit_kit_mode'] ) ) {
			// phpcs:ignore WordPress.Security.NonceVerification.Missing
			$mode = sanitize_key( wp_unslash( (string) $_POST['_binkit_kit_mode'] ) );
			if ( in_array( $mode, array( '', 'unpack', 'prepacked' ), true ) ) {
				$product->update_meta_data( '_binkit_kit_mode', $mode );
			}
		}
	}
);

/**
 * Register WooCommerce submenu page for the BinKit Picklist workbench.
 */
add_action(
	'admin_menu',
	static function (): void {
		add_submenu_page(
			'woocommerce',
			__( 'BinKit Picklist', 'binkit-picklist-for-woocommerce' ),
			__( 'BinKit Picklist', 'binkit-picklist-for-woocommerce' ),
			'manage_woocommerce',
			'binkit-picklist',
			static function (): void {
				if ( ! current_user_can( 'manage_woocommerce' ) ) {
					wp_die( esc_html__( 'You do not have permission to access BinKit Picklist.', 'binkit-picklist-for-woocommerce' ) );
				}
				echo '<div class="wrap binkit-wp-wrap"><div id="binkit-admin-root"></div></div>';
			}
		);
	}
);

/**
 * Enqueue built React admin workbench strictly on our plugin screen.
 */
add_action(
	'admin_enqueue_scripts',
	static function ( string $hook_suffix ): void {
		if ( 'woocommerce_page_binkit-picklist' !== $hook_suffix ) {
			return;
		}

		/**
		 * Allow companion extensions to enqueue their own admin workbench assets
		 * on the BinKit Picklist screen.
		 *
		 * @param bool $handled Whether an extension enqueued custom admin assets.
		 */
		if ( (bool) apply_filters( 'binkit_picklist_enqueue_custom_admin_assets', false ) ) {
			return;
		}

		$css_path = BINKIT_PICKLIST_DIR . 'assets/admin/binkit-admin.css';
		$js_path  = BINKIT_PICKLIST_DIR . 'assets/admin/binkit-admin.js';

		if ( file_exists( $css_path ) ) {
			wp_enqueue_style(
				'binkit-admin',
				BINKIT_PICKLIST_URL . 'assets/admin/binkit-admin.css',
				array(),
				BINKIT_PICKLIST_VERSION
			);
		}

		if ( file_exists( $js_path ) ) {
			wp_enqueue_script(
				'binkit-admin',
				BINKIT_PICKLIST_URL . 'assets/admin/binkit-admin.js',
				array( 'wp-element', 'react', 'react-dom' ),
				BINKIT_PICKLIST_VERSION,
				true
			);

			wp_localize_script(
				'binkit-admin',
				'BINKIT_WP_BOOT',
				array(
					'restUrl'  => esc_url_raw( rest_url( 'binkit/v1/' ) ),
					'nonce'    => wp_create_nonce( 'wp_rest' ),
					'version'  => BINKIT_PICKLIST_VERSION,
					'settings' => BinKit_REST_Controller::get_settings(),
					'adminUrl' => esc_url_raw( admin_url( 'admin.php?page=binkit-picklist' ) ),
				)
			);
		}
	}
);

add_action(
	'rest_api_init',
	static function (): void {
		$controller = new BinKit_REST_Controller();
		$controller->register_routes();
	}
);
