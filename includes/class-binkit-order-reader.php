<?php
/**
 * Read-only WooCommerce HPOS-compatible order reader for BinKit Picklist.
 * Supports WooCommerce Product Bundles and WPC Product Bundles order item meta.
 */

declare(strict_types=1);

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class BinKit_Order_Reader {

	/**
	 * Read recent fulfillable orders via WooCommerce CRUD (fully HPOS safe).
	 *
	 * @param array<string, mixed> $settings BinKit settings including bin field keys.
	 * @param int                  $limit    Max orders to return (1 to 200).
	 * @return array<int, array<string, mixed>>
	 */
	public static function read_orders( array $settings, int $limit = 25 ): array {
		if ( ! function_exists( 'wc_get_orders' ) ) {
			return array();
		}

		$statuses = array( 'processing', 'on-hold' );
		$orders   = wc_get_orders(
			array(
				'status'  => $statuses,
				'limit'   => max( 1, min( 200, $limit ) ),
				'orderby' => 'date',
				'order'   => 'DESC',
				'type'    => 'shop_order',
			)
		);

		$output = array();
		foreach ( $orders as $order ) {
			if ( ! $order instanceof WC_Order ) {
				continue;
			}
			$output[] = self::normalize_order( $order, $settings );
		}

		return $output;
	}

	/**
	 * Convert one WC_Order into the normalized BinKit OrderRecord array.
	 *
	 * @param WC_Order             $order    WooCommerce order.
	 * @param array<string, mixed> $settings Settings with bin meta keys.
	 * @return array<string, mixed>
	 */
	public static function normalize_order( WC_Order $order, array $settings ): array {
		$items      = array();
		$order_date = $order->get_date_created();

		// First pass: map WPC parent product IDs to their order item IDs within this order.
		$wpc_parent_item_by_product = array();
		foreach ( $order->get_items( 'line_item' ) as $item_id => $item ) {
			if ( ! $item instanceof WC_Order_Item_Product ) {
				continue;
			}
			$woosb_ids = $item->get_meta( '_woosb_ids', true );
			if ( ! empty( $woosb_ids ) ) {
				$wpc_parent_item_by_product[ (int) $item->get_product_id() ] = (int) $item_id;
			}
		}

		foreach ( $order->get_items( 'line_item' ) as $item_id => $item ) {
			if ( ! $item instanceof WC_Order_Item_Product ) {
				continue;
			}

			$product        = $item->get_product();
			$product_exists = $product instanceof WC_Product;
			$current_sku    = $product_exists ? trim( (string) $product->get_sku() ) : '';
			$is_virtual     = $product_exists ? $product->is_virtual() : false;
			$is_download    = $product_exists ? $product->is_downloadable() : false;

			$sku_snapshot = trim( (string) $item->get_meta( '_binkit_sku_snapshot', true ) );
			if ( '' === $sku_snapshot ) {
				$sku_snapshot = trim( (string) $item->get_meta( '_picklist_sku_snapshot', true ) );
			}

			$bin_snapshot = trim( (string) $item->get_meta( '_binkit_bin_snapshot', true ) );

			// Detect Woo Product Bundles vs WPC Product Bundles roles.
			$bundle_role      = 'standalone';
			$bundle_engine    = 'none';
			$bundle_group_key = null;
			$parent_item_id   = null;

			$woo_bundled_items = $item->get_meta( '_bundled_items', true );
			$woo_bundled_by    = trim( (string) $item->get_meta( '_bundled_by', true ) );
			$woo_cart_key      = trim( (string) $item->get_meta( '_bundle_cart_key', true ) );
			$wpc_ids           = $item->get_meta( '_woosb_ids', true );
			$wpc_parent_id     = (int) $item->get_meta( '_woosb_parent_id', true );

			if ( ! empty( $woo_bundled_items ) ) {
				$bundle_role      = 'woo_parent';
				$bundle_engine    = 'woo';
				$bundle_group_key = '' !== $woo_cart_key ? $woo_cart_key : (string) $item_id;
			} elseif ( '' !== $woo_bundled_by ) {
				$bundle_role      = 'woo_child';
				$bundle_engine    = 'woo';
				$bundle_group_key = $woo_bundled_by;
			} elseif ( ! empty( $wpc_ids ) ) {
				$bundle_role      = 'wpc_parent';
				$bundle_engine    = 'wpc';
				$bundle_group_key = 'wpc-' . (string) $item->get_product_id();
			} elseif ( $wpc_parent_id > 0 ) {
				$bundle_role      = 'wpc_child';
				$bundle_engine    = 'wpc';
				$bundle_group_key = 'wpc-' . (string) $wpc_parent_id;
				if ( isset( $wpc_parent_item_by_product[ $wpc_parent_id ] ) ) {
					$parent_item_id = $wpc_parent_item_by_product[ $wpc_parent_id ];
				}
			}

			// Always take abs() because WooCommerce refund line quantities are stored negative.
			$refunded_abs = abs( (int) $order->get_qty_refunded_for_item( (int) $item_id ) );

			$kit_mode_override = null;
			if ( $product_exists ) {
				$saved_mode = (string) $product->get_meta( '_binkit_kit_mode', true );
				if ( 'unpack' === $saved_mode || 'prepacked' === $saved_mode ) {
					$kit_mode_override = $saved_mode;
				}
			}

			$bin_coords = $product_exists ? self::extract_product_bin( $product, $settings ) : array(
				'coords' => null,
				'raw'    => null,
			);

			$row = array(
				'id'                    => (int) $item_id,
				'productId'             => (int) $item->get_product_id(),
				'variationId'           => (int) $item->get_variation_id() ?: null,
				'name'                  => (string) $item->get_name(),
				'currentSku'            => $current_sku,
				'historicalSkuSnapshot' => '' !== $sku_snapshot ? $sku_snapshot : null,
				'productExists'         => $product_exists,
				'isVirtual'             => $is_virtual,
				'isDownloadable'        => $is_download,
				'quantity'              => (int) $item->get_quantity(),
				'refundedQty'           => $refunded_abs,
				'bundleRole'            => $bundle_role,
				'bundleEngine'          => $bundle_engine,
				'bundleGroupKey'        => $bundle_group_key,
				'parentItemId'          => $parent_item_id,
				'kitModeOverride'       => $kit_mode_override,
				'bin'                   => $bin_coords['coords'],
				'binRaw'                => $bin_coords['raw'],
				'historicalBinSnapshot' => '' !== $bin_snapshot ? $bin_snapshot : null,
			);

			$items[] = $row;
		}

		$shipping_country = trim( (string) $order->get_shipping_country() );
		$shipping_state   = trim( (string) $order->get_shipping_state() );
		$region           = $shipping_country ? ( $shipping_state ? $shipping_country . '-' . $shipping_state : $shipping_country ) : 'N/A';

		return array(
			'id'             => (int) $order->get_id(),
			'number'         => (string) $order->get_order_number(),
			'status'         => (string) $order->get_status(),
			'createdAt'      => $order_date ? $order_date->date_i18n( 'Y-m-d H:i' ) : '',
			'shippingMethod' => (string) ( $order->get_shipping_method() ?: 'Standard' ),
			'customerRegion' => $region,
			'items'          => $items,
		);
	}

	/**
	 * Read bin coordinates from product (falling back from variation to parent product when unset).
	 *
	 * @param WC_Product           $product  WooCommerce product or variation.
	 * @param array<string, mixed> $settings Settings.
	 * @return array{coords: array<string, string>|null, raw: string|null}
	 */
	public static function extract_product_bin( WC_Product $product, array $settings ): array {
		$mapping = isset( $settings['binMapping'] ) && is_array( $settings['binMapping'] ) ? $settings['binMapping'] : array();

		$zone_key   = ! empty( $mapping['zoneKey'] ) ? (string) $mapping['zoneKey'] : '_binkit_bin_zone';
		$aisle_key  = ! empty( $mapping['aisleKey'] ) ? (string) $mapping['aisleKey'] : '_binkit_bin_aisle';
		$rack_key   = ! empty( $mapping['rackKey'] ) ? (string) $mapping['rackKey'] : '_binkit_bin_rack';
		$shelf_key  = ! empty( $mapping['shelfKey'] ) ? (string) $mapping['shelfKey'] : '_binkit_bin_shelf';
		$single_key = ! empty( $mapping['singleFieldKey'] ) ? (string) $mapping['singleFieldKey'] : '_warehouse_bin';

		$zone  = self::read_meta_with_parent_fallback( $product, $zone_key );
		$aisle = self::read_meta_with_parent_fallback( $product, $aisle_key );
		$rack  = self::read_meta_with_parent_fallback( $product, $rack_key );
		$shelf = self::read_meta_with_parent_fallback( $product, $shelf_key );

		if ( '' !== $zone || '' !== $aisle || '' !== $rack || '' !== $shelf ) {
			return array(
				'coords' => array(
					'zone'  => $zone,
					'aisle' => $aisle,
					'rack'  => $rack,
					'shelf' => $shelf,
				),
				'raw'    => null,
			);
		}

		$raw = self::read_meta_with_parent_fallback( $product, $single_key );
		return array(
			'coords' => null,
			'raw'    => '' !== $raw ? $raw : null,
		);
	}

	/**
	 * Build a compact bin string to persist on checkout order item snapshots.
	 */
	public static function format_product_bin_snapshot( WC_Product $product ): string {
		$parts = array_filter(
			array(
				self::read_meta_with_parent_fallback( $product, '_binkit_bin_zone' ),
				self::read_meta_with_parent_fallback( $product, '_binkit_bin_aisle' ),
				self::read_meta_with_parent_fallback( $product, '_binkit_bin_rack' ),
				self::read_meta_with_parent_fallback( $product, '_binkit_bin_shelf' ),
			)
		);
		if ( ! empty( $parts ) ) {
			return implode( '-', $parts );
		}
		return self::read_meta_with_parent_fallback( $product, '_warehouse_bin' );
	}

	private static function read_meta_with_parent_fallback( WC_Product $product, string $key ): string {
		if ( '' === $key ) {
			return '';
		}
		$val = trim( (string) $product->get_meta( $key, true ) );
		if ( '' !== $val ) {
			return $val;
		}
		if ( $product->is_type( 'variation' ) && $product->get_parent_id() > 0 ) {
			$parent = wc_get_product( $product->get_parent_id() );
			if ( $parent instanceof WC_Product ) {
				return trim( (string) $parent->get_meta( $key, true ) );
			}
		}
		return '';
	}
}
