import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { API_BASE_URL } from '../api/client'
import escrosafeLogo from '../assets/escrosafe-logo.png'

const SUCCESS_REDIRECT_SECONDS = 5

const LABELS = {
	SUCCESS: ['Payment successful', 'Your payment was securely recorded for this order.'],
	PENDING: ['Payment pending', 'The provider is still processing this payment. You can check again.'],
	FAILED: ['Payment failed', 'No successful payment was recorded. You can return and try again.'],
	CANCELLED: ['Payment cancelled', 'The payment was cancelled before completion.'],
	NOT_STARTED: ['Payment not started', 'Return to checkout to begin the payment.'],
}

// A custom website that added the button: the session came from a different origin.
function isOtherSite(value) {
	try {
		const url = new URL(value, window.location.origin)
		return ['http:', 'https:'].includes(url.protocol) && url.origin !== window.location.origin
	} catch {
		return false
	}
}

function buildReturnUrl(value, status, orderId, testMode = false) {
	try {
		const destination = testMode ? (value || '/checkout') : status === 'SUCCESS' && !isOtherSite(value) ? '/create-order' : (value || '/checkout')
		const url = new URL(destination, window.location.origin)
		if (!['http:', 'https:'].includes(url.protocol)) return '/checkout'
		url.searchParams.set(testMode ? 'escrosafe_test_status' : 'payment_status', status.toLowerCase())
		if (orderId) url.searchParams.set('order_id', orderId)
		return url.toString()
	} catch {
		return '/checkout'
	}
}

function PaymentResult() {
	const navigate = useNavigate()
	const [searchParams] = useSearchParams()
	const sessionId = searchParams.get('session_id') || ''
	const [result, setResult] = useState(null)
	const [error, setError] = useState('')
	const [loading, setLoading] = useState(true)
	const [countdown, setCountdown] = useState(SUCCESS_REDIRECT_SECONDS)

	const checkStatus = async () => {
		setLoading(true)
		setError('')
		try {
			const response = await fetch(`${API_BASE_URL}/payments/v1/checkout-sessions/${encodeURIComponent(sessionId)}/payment-status/`, {
				headers: { 'ngrok-skip-browser-warning': 'true' },
			})
			const body = await response.json().catch(() => ({}))
			if (!response.ok) throw new Error(body.error || 'Could not check payment status.')
			setResult(body)
		} catch (requestError) {
			setError(requestError.message || 'Could not check payment status.')
		} finally {
			setLoading(false)
		}
	}

	useEffect(() => {
		const timer = window.setTimeout(() => {
			if (sessionId) checkStatus()
			else { setError('Checkout session is missing.'); setLoading(false) }
		}, 0)
		return () => window.clearTimeout(timer)
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [sessionId])

	const status = result?.status || 'NOT_STARTED'
	const testMode = Boolean(result?.test_mode)
	const isSuccess = status === 'SUCCESS' && !testMode
	// Store buyers have no EscroSafe login, so they must never be sent to
	// /create-order. They go back to the store's product page instead.
	const storeCheckout = Boolean(result?.store_checkout)
	const storeReturnUrl = result?.store_return_url || ''

	const outsideReturnUrl = isSuccess && !storeCheckout && isOtherSite(result?.return_url)
		? buildReturnUrl(result.return_url, status, result?.order_id)
		: ''

	// After a real successful payment, show the details briefly and then
	// go back to the order page on its own.
	useEffect(() => {
		if (!isSuccess || (storeCheckout && !storeReturnUrl)) return undefined
		setCountdown(SUCCESS_REDIRECT_SECONDS)
		const timer = window.setInterval(() => {
			setCountdown((current) => {
				if (current <= 1) {
					window.clearInterval(timer)
					if (storeReturnUrl || outsideReturnUrl) window.location.replace(storeReturnUrl || outsideReturnUrl)
					else navigate('/create-order')
					return 0
				}
				return current - 1
			})
		}, 1000)
		return () => window.clearInterval(timer)
	}, [isSuccess, storeCheckout, storeReturnUrl, outsideReturnUrl, navigate])
	const copy = testMode
		? [`Test payment ${status.toLowerCase().replace('_', ' ')}`, status === 'SUCCESS' ? 'Your custom website integration completed the full EscroSafe test journey successfully.' : 'The simulated result was recorded. No real payment or order was created.']
		: LABELS[status] || ['Payment status received', result?.message || status]
	const returnUrl = isSuccess && storeCheckout
		? storeReturnUrl
		: buildReturnUrl(result?.return_url, status, result?.order_id, testMode)

	return (
		<main className="payment-result-page">
			<section className={`payment-result-card is-${status.toLowerCase()}`}>
				<img src={escrosafeLogo} alt="EscroSafe" />
				{testMode ? <span className="payment-result-test-badge">Test mode · no real payment</span> : null}
				<div className="payment-result-icon" aria-hidden="true">
					{status === 'SUCCESS' ? <svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7" /></svg> : status === 'PENDING' ? '…' : '!'}
				</div>
				<h1>{loading ? 'Checking payment...' : copy[0]}</h1>
				<p>{error || copy[1]}</p>
				{result?.order_id ? <small>Order ID: {result.order_id}</small> : null}
				{isSuccess ? (
					<dl className="payment-result-details">
						{result?.transaction_id ? <div><dt>Transaction ID</dt><dd>{result.transaction_id}</dd></div> : null}
						{result?.amount ? <div><dt>Amount paid</dt><dd>{result.currency || 'INR'} {result.amount}</dd></div> : null}
						{result?.updated_at ? <div><dt>Paid at</dt><dd>{new Date(result.updated_at).toLocaleString('en-IN')}</dd></div> : null}
					</dl>
				) : null}
				{isSuccess && returnUrl ? <p className="payment-result-redirect">{storeCheckout ? 'Back to the shop' : 'Back to your order'} in {countdown} second{countdown === 1 ? '' : 's'}…</p> : null}
				<div className="payment-result-actions">
					{status === 'PENDING' || error ? <button type="button" onClick={checkStatus} disabled={loading}>Check again</button> : null}
					{returnUrl ? <a href={returnUrl}>{testMode ? 'Return to merchant website' : status === 'SUCCESS' ? (storeCheckout ? 'Continue shopping' : 'Back to order now') : 'Back to checkout'}</a> : null}
				</div>
			</section>
		</main>
	)
}

export default PaymentResult
