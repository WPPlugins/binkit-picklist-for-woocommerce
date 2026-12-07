<?php
/**
 * WordPress REST API endpoints for BinKit Picklist (capability-gated to manage_woocommerce).
 */

declare(strict_types=1);

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class BinKit_REST_Controller {

	private const OPTION_KEY = 'binkit_picklist_settings';

	public function register_routes(): void {
		register_rest_route(
			'binkit/v1',
			'/orders',
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => array( $this, 'handle_get_orders' ),
				'permission_callback' => array( $this, 'check_permission' ),
				'args'                => array(
					'limit' => array(
						'type'              => 'integer',
						'default'           => 25,
						'sanitize_callback' => 'absint',
					),
				),
			)
		);

		register_rest_route(
			'binkit/v1',
			'/settings',
			array(
				array(
					'methods'             => WP_REST_Server::READABLE,
					'callback'            => array( $this, 'handle_get_settings' ),
					'permission_callback' => array( $this, 'check_permission' ),
				),
				array(
					'methods'             => WP_REST_Server::CREATABLE,
					'callback'            => array( $this, 'handle_save_settings' ),
					'permission_callback' => array( $this, 'check_permission' ),
				),
			)
		);
	}

	public function check_permission(): bool {
		return current_user_can( 'manage_woocommerce' );
	}

	public function handle_get_orders( WP_REST_Request $request ): WP_REST_Response {
		$limit    = (int) $request->get_param( 'limit' );
		$settings = self::get_settings();
		$orders   = BinKit_Order_Reader::read_orders( $settings, $limit );

		return new WP_REST_Response(
			array(
				'orders' => $orders,
			),
			200
		);
	}

	public function handle_get_settings(): WP_REST_Response {
		return new WP_REST_Response( self::get_settings(), 200 );
	}

	public function handle_save_settings( WP_REST_Request $request ): WP_REST_Response {
		$body = $request->get_json_params();
		if ( ! is_array( $body ) ) {
			return new WP_REST_Response( array( 'error' => 'Invalid settings payload.' ), 400 );
		}

		$clean = self::sanitize_settings( $body );
		update_option( self::OPTION_KEY, $clean, false );

		return new WP_REST_Response( $clean, 200 );
	}

	/**
	 * @return array<string, mixed>
	 */
	public static function get_settings(): array {
		$defaults = array(
			'defaultKitMode'         => 'unpack',
			'skuReconciliationMode'  => 'preserve_historical',
			'deductRefunds'          => true,
			'excludeVirtual'         => true,
			'unassignedBinPlacement' => 'top',
			'parentSkuModeOverrides' => array(),
			'binMapping'             => array(
				'preset'         => 'binkit_4part',
				'zoneKey'        => '_binkit_bin_zone',
				'aisleKey'       => '_binkit_bin_aisle',
				'rackKey'        => '_binkit_bin_rack',
				'shelfKey'       => '_binkit_bin_shelf',
				'singleFieldKey' => '_warehouse_bin',
			),
		);

		$saved = get_option( self::OPTION_KEY, array() );
		if ( ! is_array( $saved ) ) {
			return $defaults;
		}

		return array_replace_recursive( $defaults, $saved );
	}

	/**
	 * @param array<string, mixed> $raw Raw input settings.
	 * @return array<string, mixed>
	 */
	private static function sanitize_settings( array $raw ): array {
		$current = self::get_settings();

		if ( isset( $raw['defaultKitMode'] ) && in_array( $raw['defaultKitMode'], array( 'unpack', 'prepacked' ), true ) ) {
			$current['defaultKitMode'] = $raw['defaultKitMode'];
		}
		if ( isset( $raw['skuReconciliationMode'] ) && in_array( $raw['skuReconciliationMode'], array( 'preserve_historical', 'merge_current' ), true ) ) {
			$current['skuReconciliationMode'] = $raw['skuReconciliationMode'];
		}
		if ( isset( $raw['deductRefunds'] ) ) {
			$current['deductRefunds'] = (bool) $raw['deductRefunds'];
		}
		if ( isset( $raw['excludeVirtual'] ) ) {
			$current['excludeVirtual'] = (bool) $raw['excludeVirtual'];
		}
		if ( isset( $raw['unassignedBinPlacement'] ) && in_array( $raw['unassignedBinPlacement'], array( 'top', 'bottom' ), true ) ) {
			$current['unassignedBinPlacement'] = $raw['unassignedBinPlacement'];
		}

		if ( isset( $raw['parentSkuModeOverrides'] ) && is_array( $raw['parentSkuModeOverrides'] ) ) {
			$clean_overrides = array();
			foreach ( $raw['parentSkuModeOverrides'] as $sku => $mode ) {
				$clean_sku = sanitize_text_field( (string) $sku );
				if ( '' !== $clean_sku && in_array( $mode, array( 'unpack', 'prepacked' ), true ) ) {
					$clean_overrides[ $clean_sku ] = $mode;
				}
			}
			$current['parentSkuModeOverrides'] = $clean_overrides;
		}

		if ( isset( $raw['binMapping'] ) && is_array( $raw['binMapping'] ) ) {
			$preset = sanitize_key( (string) ( $raw['binMapping']['preset'] ?? 'binkit_4part' ) );
			if ( ! in_array( $preset, array( 'binkit_4part', 'pickscan_4part', 'single_warehouse_bin', 'custom' ), true ) ) {
				$preset = 'binkit_4part';
			}
			$current['binMapping'] = array(
				'preset'         => $preset,
				'zoneKey'        => sanitize_key( (string) ( $raw['binMapping']['zoneKey'] ?? '_binkit_bin_zone' ) ),
				'aisleKey'       => sanitize_key( (string) ( $raw['binMapping']['aisleKey'] ?? '_binkit_bin_aisle' ) ),
				'rackKey'        => sanitize_key( (string) ( $raw['binMapping']['rackKey'] ?? '_binkit_bin_rack' ) ),
				'shelfKey'       => sanitize_key( (string) ( $raw['binMapping']['shelfKey'] ?? '_binkit_bin_shelf' ) ),
				'singleFieldKey' => sanitize_key( (string) ( $raw['binMapping']['singleFieldKey'] ?? '_warehouse_bin' ) ),
			);
		}

		return $current;
	}
}
