<?php
/**
 * Marks a WooCommerce order paid once EscroSafe confirms it.
 *
 * The store asks EscroSafe itself (server to server). Nothing in the buyer's return address is trusted.
 * It asks when the buyer lands on "Order received", and again on a schedule in case they never return.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class EscroSafe_Payment_Check {

	const CRON_HOOK    = 'escrosafe_check_order';
	const MAX_ATTEMPTS = 12;

	public static function init() {
		// Before the page is drawn, so "Order received" already shows the new status.
		add_action( 'template_redirect', array( __CLASS__, 'on_order_received' ) );
		add_action( self::CRON_HOOK, array( __CLASS__, 'on_schedule' ), 10, 2 );
		add_action( 'woocommerce_before_thankyou', array( __CLASS__, 'thankyou_notice' ) );
	}

	/** Returns true when the order is paid. */
	public static function check( $order ) {
		if ( ! $order || 'escrosafe' !== $order->get_payment_method() ) {
			return false;
		}
		if ( $order->is_paid() ) {
			return true;
		}

		$session_id = (string) $order->get_meta( '_escrosafe_session_id' );
		$settings   = EscroSafe_Settings::get();
		if ( '' === $session_id || '' === $settings['api_url'] ) {
			return false;
		}

		$response = wp_remote_get(
			untrailingslashit( $settings['api_url'] ) . '/payments/v1/checkout-sessions/' . rawurlencode( $session_id ) . '/payment-status/?refresh=1',
			array( 'timeout' => 15 )
		);
		if ( is_wp_error( $response ) || 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return false;
		}

		$body = json_decode( wp_remote_retrieve_body( $response ), true );
		if ( ! is_array( $body ) || 'SUCCESS' !== ( $body['status'] ?? '' ) || ! empty( $body['test_mode'] ) ) {
			return false;
		}

		// The payment must be for this order and this amount.
		$same_order  = (string) ( $body['order_id'] ?? '' ) === (string) $order->get_order_number();
		$same_amount = abs( (float) ( $body['amount'] ?? 0 ) - (float) $order->get_total() ) < 0.01;
		if ( ! $same_order || ! $same_amount ) {
			if ( ! $order->get_meta( '_escrosafe_mismatch' ) ) {
				$order->update_meta_data( '_escrosafe_mismatch', 'yes' );
				$order->add_order_note( 'EscroSafe: a payment was reported for a different order number or amount. Check it in the EscroSafe dashboard before shipping.' );
				$order->save();
			}
			return false;
		}

		$transaction = sanitize_text_field( (string) ( $body['transaction_id'] ?? '' ) );
		$order->add_order_note( 'EscroSafe: payment confirmed. Transaction: ' . $transaction );
		$order->payment_complete( $transaction ); // Moves the order to Processing.
		return true;
	}

	public static function on_order_received() {
		if ( ! function_exists( 'is_order_received_page' ) || ! is_order_received_page() ) {
			return;
		}
		$order = wc_get_order( absint( get_query_var( 'order-received' ) ) );
		if ( $order ) {
			self::check( $order );
		}
	}

	public static function thankyou_notice( $order_id ) {
		$order = wc_get_order( $order_id );
		if ( ! $order || 'escrosafe' !== $order->get_payment_method() || $order->is_paid() ) {
			return;
		}
		$pay_url = (string) $order->get_meta( '_escrosafe_checkout_url' );
		echo '<p class="woocommerce-info">We have not received a payment confirmation yet. If you have paid, refresh this page in a minute.';
		if ( $pay_url ) {
			echo ' If not, <a href="' . esc_url( $pay_url ) . '">pay with EscroSafe</a>.';
		}
		echo '</p>';
	}

	public static function schedule( $order_id, $attempt = 1 ) {
		if ( $attempt > self::MAX_ATTEMPTS ) {
			return;
		}
		// 1, 2, 3 ... minutes apart: about 78 minutes in total.
		wp_schedule_single_event( time() + $attempt * MINUTE_IN_SECONDS, self::CRON_HOOK, array( (int) $order_id, (int) $attempt ) );
	}

	public static function on_schedule( $order_id, $attempt ) {
		$order = wc_get_order( $order_id );
		if ( $order && $order->has_status( 'on-hold' ) && ! self::check( $order ) ) {
			self::schedule( $order_id, $attempt + 1 );
		}
	}
}
