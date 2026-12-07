<?php
/**
 * Uninstall routine for BinKit Picklist for WooCommerce.
 * Removes plugin settings only; never alters WooCommerce order records.
 */

declare(strict_types=1);

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

delete_option( 'binkit_picklist_settings' );
