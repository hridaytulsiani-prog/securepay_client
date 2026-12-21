import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { API_BASE_URL } from '../api/client'
import escrosafeLogo from '../assets/escrosafe-logo.png'

const CHECKOUT_SESSION_TTL_MS = 10 * 60 * 1000

function valueOrDash(value) {
	return value ? String(value) : '-'
}

function formatRemainingTime(milliseconds) {
	const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000))
	const minutes = Math.floor(totalSeconds / 60)
	const seconds = totalSeconds % 60
	return `${minutes}:${String(seconds).padStart(2, '0')}`
}

function formatAmount(amount, currency = 'INR') {
	const numericAmount = Number(amount)
	if (!Number.isFinite(numericAmount)) {
		return amount ? `${currency} ${amount}` : '-'
	}

	if (currency === 'INR') {
		return `₹ ${numericAmount.toLocaleString('en-IN', {
			minimumFractionDigits: 2,
			maximumFractionDigits: 2,
		})}`
	}

	return `${currency} ${numericAmount.toLocaleString('en-IN', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	})}`
}

function clearSecurePayActiveSession(sessionId) {
	try {
		const storagePrefix = 'securepay.activeSession.'
		for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
			const key = window.localStorage.key(index)
			if (!key || !key.startsWith(storagePrefix)) {
				continue
			}

			const session = JSON.parse(window.localStorage.getItem(key) || 'null')
			if (session?.session_id === sessionId) {
				window.localStorage.removeItem(key)
			}
		}
	} catch {
		// Local storage can be unavailable in private or embedded browser contexts.
	}
}

// Decorative stand-in shown blurred behind the "Click to scan & pay" button.
// It is a fixed made-up pattern, not a payment code: the only QR a buyer can
// scan is the one Omniware returns after the button is clicked.
const PLACEHOLDER_SIZE = 25
const PLACEHOLDER_CELLS = (() => {
	const cells = []
	let seed = 7
	const inFinder = (x, y) => (x < 8 && y < 8) || (x >= PLACEHOLDER_SIZE - 8 && y < 8) || (x < 8 && y >= PLACEHOLDER_SIZE - 8)
	for (let y = 0; y < PLACEHOLDER_SIZE; y += 1) {
		for (let x = 0; x < PLACEHOLDER_SIZE; x += 1) {
			seed = (seed * 9301 + 49297) % 233280
			if (!inFinder(x, y) && seed / 233280 > 0.52) cells.push([x, y])
		}
	}
	return cells
})()

function PlaceholderQr() {
	const finder = (x, y) => (
		<g key={`${x}-${y}`}>
			<rect x={x} y={y} width="7" height="7" fill="#1d2b28" />
			<rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
			<rect x={x + 2} y={y + 2} width="3" height="3" fill="#1d2b28" />
		</g>
	)
	return (
		<svg className="qr-placeholder-art" viewBox={`0 0 ${PLACEHOLDER_SIZE} ${PLACEHOLDER_SIZE}`} aria-hidden="true" focusable="false">
			<rect width={PLACEHOLDER_SIZE} height={PLACEHOLDER_SIZE} fill="#fff" />
			{PLACEHOLDER_CELLS.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#1d2b28" />)}
			{finder(0, 0)}
			{finder(PLACEHOLDER_SIZE - 7, 0)}
			{finder(0, PLACEHOLDER_SIZE - 7)}
		</svg>
	)
}

function CheckoutConfirm() {
	const navigate = useNavigate()
	const [searchParams] = useSearchParams()
	const sessionId = searchParams.get('session_id') || ''
	const paymentReady = searchParams.get('payment_ready') === '1'
	const [session, setSession] = useState(null)
	const [redirecting, setRedirecting] = useState(false)

	const [loading, setLoading] = useState(true)
	const [message, setMessage] = useState('')
	const [simulating, setSimulating] = useState('')
	const [remainingMs, setRemainingMs] = useState(CHECKOUT_SESSION_TTL_MS)
	const [intent, setIntent] = useState(null)
	// The QR loads in the background as the page opens (and was usually started
	// before it, on the previous page). The buyer reveals it with the button.
	const [qrRequested, setQrRequested] = useState(false)
	// Session-keyed once-only flag: a plain boolean never resets when the
	// buyer opens a second checkout (?session_id= changes, same tab), which
	// silently skipped every later intent. Keying by session id refires
	// exactly once per session.
	const intentFiredForRef = useRef(null)
	const pollTimerRef = useRef(null)
	const pollCountRef = useRef(0)

	// Omniware LIVE intent flow (Rohith's mail): we show Omniware's UPI
	// intent + QR and wait for the server-to-server callback. The final
	// result is read by polling our own payment-status, never from a
	// browser redirect.

	const customer = session?.customer_snapshot || {}
	const order = session?.order_snapshot || {}
	const merchant = session?.merchant || {}
	const isTestMode = Boolean(session?.test_mode)
	const isPaymentReady = paymentReady || ['created', 'confirmed', 'payment_started'].includes(session?.status)
	const isSessionExpired = session?.status === 'created' && remainingMs <= 0
	const amountLabel = useMemo(() => formatAmount(order.amount, order.currency || 'INR'), [order.amount, order.currency])

	useEffect(() => {
		if (!sessionId) {
			setMessage('Checkout session is missing.')
			setLoading(false)
			return
		}

		fetch(`${API_BASE_URL}/payments/v1/checkout-sessions/${encodeURIComponent(sessionId)}/`, {
			headers: { 'ngrok-skip-browser-warning': 'true' },
		})
			.then(async (response) => {
				const body = await response.json().catch(() => ({}))
				if (!response.ok) {
					throw new Error(body.error || 'Could not load checkout session.')
				}
				if (body.status && body.status !== 'created') {
					clearSecurePayActiveSession(sessionId)
				}
				setSession(body)
			})
			.catch((error) => {
				clearSecurePayActiveSession(sessionId)
				setMessage(error.message || 'Could not load checkout session.')
			})
			.finally(() => setLoading(false))
	}, [sessionId])

	// Live flow: fetch Omniware's UPI intent + QR (v2/getpaymentrequestintenturl)
	// and show it here. The buyer pays in their UPI app; the result arrives
	// on our server callback, which we observe by polling payment-status.
	useEffect(() => {
		if (!sessionId || !session || isTestMode || !isPaymentReady || isSessionExpired) {
			if (window.console && window.console.log) window.console.log('[EscroSafe intent] auto-fire skipped', { hasSession: Boolean(session), isTestMode, isPaymentReady, isSessionExpired, sessionId })
			return undefined
		}
		if (intentFiredForRef.current === sessionId) {
			if (window.console && window.console.log) window.console.log('[EscroSafe intent] already fired for session, skipping', sessionId)
			return undefined
		}
		intentFiredForRef.current = sessionId
		if (window.console && window.console.log) window.console.log('[EscroSafe intent] firing for session', sessionId)
		// Real Omniware flow only: the dummy /demo/payment pages are never
		// auto-opened from here. (The test-mode card below still links to
		// them manually for screen recordings.)
		startIntentPayment()
		return () => stopStatusPolling()
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [isPaymentReady, isSessionExpired, isTestMode, session, sessionId])

	function stopStatusPolling() {
		if (pollTimerRef.current) {
			window.clearInterval(pollTimerRef.current)
			pollTimerRef.current = null
		}
	}

	async function applyStatusBody(body) {
		if (body.status === 'SUCCESS') {
			stopStatusPolling()
			clearSecurePayActiveSession(sessionId)
			navigate(`/checkout/payment-result?session_id=${encodeURIComponent(sessionId)}&status=success`)
			return true
		}
		if (body.status === 'FAILED' || body.status === 'CANCELLED') {
			stopStatusPolling()
			setRedirecting(false)
			setMessage(body.status === 'CANCELLED' ? 'The payment was cancelled before completion.' : (body.message || 'The payment failed. You can try again.'))
			return true
		}
		return false
	}

	// Fully automatic: every tick reads our record (server callback lands
	// here), and every 5th tick (~15s) also reconciles directly with
	// Omniware, so a missed callback still redirects on its own. No button
	// press needed after paying.
	async function pollPaymentStatus() {
		pollCountRef.current += 1
		const reconcileTick = pollCountRef.current % 5 === 0
		const suffix = reconcileTick ? '?refresh=1' : ''
		try {
			const response = await fetch(`${API_BASE_URL}/payments/v1/checkout-sessions/${encodeURIComponent(sessionId)}/payment-status/${suffix}`, {
				headers: { 'ngrok-skip-browser-warning': 'true' },
			})
			const body = await response.json().catch(() => ({}))
			if (!response.ok) return
			// Same async-truthiness trap as above: await the real boolean.
			const settled = await applyStatusBody(body)
			// On a reconcile tick that still cannot confirm, show Omniware's
			// real answer (e.g. IP not whitelisted) instead of waiting blindly.
			// "No record yet" stays silent so a slow UPI settlement doesn't
			// flash noise at the buyer.
			if (!settled && reconcileTick && body.reconcile_note
				&& body.reconcile_note !== 'Omniware has no record of this payment yet') {
				setMessage(`Still waiting: ${body.reconcile_note}`)
			}
		} catch {
			// Poll failures are ignored; the next tick retries.
		}
	}

	// Never spin forever: if the server takes longer than this, fail
	// visibly with a retry instead of hanging on "Loading…".
	const INTENT_TIMEOUT_MS = 45000

	async function fetchWithTimeout(url, options) {
		const controller = new AbortController()
		const timer = window.setTimeout(() => controller.abort(), INTENT_TIMEOUT_MS)
		try {
			return await fetch(url, { ...options, signal: controller.signal })
		} finally {
			window.clearTimeout(timer)
		}
	}

	async function startIntentPayment() {
		setMessage('')
		setRedirecting(true)
		try {
			// If this session already settled (paid in another tab, reloaded
			// after paying), go straight to the outcome instead of minting
			// a fresh attempt that would mask the paid one.
			// Ask for the QR and check "already paid?" at the same time: the
			// server usually has the QR ready already (started when the buyer
			// clicked Pay), so waiting for the status first only added a round trip.
			const intentRequest = fetchWithTimeout(`${API_BASE_URL}/payments/v1/checkout-sessions/${encodeURIComponent(sessionId)}/payment-intent/`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' },
				body: JSON.stringify({}),
			})
			intentRequest.catch(() => {})
			const existing = await fetchWithTimeout(`${API_BASE_URL}/payments/v1/checkout-sessions/${encodeURIComponent(sessionId)}/payment-status/`, {
				headers: { 'ngrok-skip-browser-warning': 'true' },
			})
			const existingBody = await existing.json().catch(() => ({}))
			// applyStatusBody is async: it must be awaited, otherwise its Promise
			// is always truthy and every status check looked "settled".
			if (existing.ok && (await applyStatusBody(existingBody))) return
			const response = await intentRequest
			const body = await response.json().catch(() => ({}))
			if (window.console && window.console.log) window.console.log('[EscroSafe intent] payment-intent answered', { ok: response.ok, hasQr: Boolean(body?.qr_code || body?.upi_intent_url) })
			if (!response.ok) {
				throw new Error(body.error || 'Could not load the payment QR.')
			}
			if (!body.upi_intent_url && !body.qr_code) {
				throw new Error('Could not load the payment QR.')
			}
			setIntent({ upiIntentUrl: body.upi_intent_url || '', qrCode: body.qr_code || '' })
			setRedirecting(false)
			stopStatusPolling()
			pollTimerRef.current = window.setInterval(pollPaymentStatus, 3000)
		} catch (error) {
			setMessage(error.name === 'AbortError' ? 'The payment server took too long. Check the backend is running and try again.' : (error.message || 'Could not load the payment QR.'))
			setRedirecting(false)
		}
	}

	async function simulateTestPayment(outcome) {
		setMessage('')
		setSimulating(outcome)
		try {
			const response = await fetch(`${API_BASE_URL}/payments/v1/checkout-sessions/${encodeURIComponent(sessionId)}/test-outcome/`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' },
				body: JSON.stringify({ outcome }),
			})
			const body = await response.json().catch(() => ({}))
			if (!response.ok) throw new Error(body.error || 'Could not simulate the test payment.')
			clearSecurePayActiveSession(sessionId)
			navigate(`/checkout/payment-result?session_id=${encodeURIComponent(sessionId)}&status=${body.status.toLowerCase()}`)
		} catch (error) {
			setMessage(error.message || 'Could not simulate the test payment.')
			setSimulating('')
		}
	}

	// Watchdog: "Loading the payment QR…" must never stick forever. If the
	// intent request hangs (e.g. dev server jammed behind a slow upstream
	// call), surface a retryable message instead of a frozen loader.
	useEffect(() => {
		if (!session || isTestMode || intent || message) return undefined
		const timer = window.setTimeout(() => {
			setRedirecting(false)
			setMessage('The payment service is taking too long. Check the backend terminal for a hanging request, then try again.')
		}, 60000)
		return () => window.clearTimeout(timer)
	}, [session, isTestMode, intent, message])

	// Status polling runs only after the intent QR is shown: Omniware posts
	// the result to our server callback, and each poll reads that outcome.

	useEffect(() => {
		if (!session?.created_at) {
			setRemainingMs(CHECKOUT_SESSION_TTL_MS)
			return undefined
		}

		const createdAt = new Date(session.created_at).getTime()
		if (!Number.isFinite(createdAt)) {
			setRemainingMs(CHECKOUT_SESSION_TTL_MS)
			return undefined
		}

		const expiresAt = createdAt + CHECKOUT_SESSION_TTL_MS
		const tick = () => setRemainingMs(Math.max(0, expiresAt - Date.now()))
		tick()
		const timer = window.setInterval(tick, 1000)
		return () => window.clearInterval(timer)
	}, [session?.created_at])

	return (
		<section className="checkout-confirm-page">
			<div className="checkout-confirm-shell">
				{loading ? (
					<div className="checkout-confirm-card">
						<p className="checkout-confirm-muted">Loading checkout details...</p>
					</div>
				) : session ? (
					<div className="aggregator-payment-layout">
						<aside className="securepay-webhook-toast" role="status" aria-live="polite">
							<div className="securepay-webhook-toast-head">
								<div>
									<img className="securepay-webhook-toast-logo" src={escrosafeLogo} alt="EscroSafe" />
									<strong>{isTestMode ? 'Test checkout received' : 'New order received'}</strong>
								</div>
								<strong>{amountLabel}</strong>
							</div>
							<dl className="securepay-webhook-toast-details">
								<div><dt>Merchant</dt><dd>{valueOrDash(merchant.name)}</dd></div>
								<div><dt>Order ID</dt><dd>{valueOrDash(order.order_id)}</dd></div>
								<div><dt>Customer</dt><dd>{valueOrDash(customer.name)}</dd></div>
								<div><dt>Phone</dt><dd>{valueOrDash(customer.phone)}</dd></div>
								{customer.address ? (<div className="securepay-webhook-toast-wide"><dt>Delivery</dt><dd>{customer.address}</dd></div>) : null}
							</dl>
							<p className="securepay-webhook-toast-note">If any detail is incorrect, do not proceed with payment.</p>
						</aside>

						<div className="checkout-confirm-card checkout-payment-card">
							<div className="aggregator-payment-box">
								<span>{isTestMode ? 'EscroSafe integration test' : 'Complete your payment'}</span>
								{isTestMode ? (
									<div className="checkout-test-simulator">
										<strong>TEST MODE</strong>
										<h1>No real payment will be made</h1>
										<p>The button, merchant key, mapped order fields and EscroSafe checkout redirect are working. Choose a result to finish this test.</p>
										<div className="checkout-test-actions">
											<button type="button" className="is-success" onClick={() => simulateTestPayment('success')} disabled={Boolean(simulating)}>{simulating === 'success' ? 'Simulating...' : 'Simulate success'}</button>
											<button type="button" onClick={() => simulateTestPayment('failed')} disabled={Boolean(simulating)}>{simulating === 'failed' ? 'Simulating...' : 'Simulate failure'}</button>
											<button type="button" onClick={() => simulateTestPayment('cancelled')} disabled={Boolean(simulating)}>{simulating === 'cancelled' ? 'Simulating...' : 'Simulate cancellation'}</button>
										</div>
										<button
											type="button"
											className="checkout-test-demo-link"
											onClick={() => navigate(sessionId ? `/demo/payment/upi?session_id=${encodeURIComponent(sessionId)}` : '/demo/payment/upi')}
										>
											Open dummy payment page (for recordings)
										</button>
									</div>
								) : intent && qrRequested ? (
									<div className="aggregator-qr-box" role="status">
										<p><strong>Scan with any UPI app to pay</strong></p>
										{intent.qrCode ? (
											<img className="aggregator-qr-image" src={intent.qrCode} alt="UPI payment QR code" />
										) : null}
										{intent.upiIntentUrl ? (
											<a className="so-btn-add" href={intent.upiIntentUrl}>Pay in UPI app</a>
										) : null}
										<p className="oc-muted">Waiting for your payment… this page updates automatically once paid.</p>
									</div>
								) : !intent && !redirecting ? (
									<div className="aggregator-qr-loading" role="status">
										<p>Payment QR could not be loaded.</p>
										<p className="oc-muted">Check your connection and try again.</p>
										<button type="button" className="so-btn-add" onClick={() => { intentFiredForRef.current = null; setMessage(''); setQrRequested(true); startIntentPayment() }}>{message ? 'Try again' : 'Load payment QR'}</button>
									</div>
								) : (
									<div className="qr-placeholder">
										<PlaceholderQr />
										<button type="button" className="qr-reveal-btn" onClick={() => setQrRequested(true)} disabled={qrRequested}>
											Click to scan &amp; pay
										</button>
									</div>
								)}
								{!isTestMode ? <><strong>Payment of {amountLabel}</strong><small>{isSessionExpired ? 'Payment link expired' : `Payment link is valid for ${formatRemainingTime(remainingMs)} minutes`}</small></> : null}

								{!isTestMode ? <p className="aggregator-terms-text">
									By paying, you accept <img className="aggregator-terms-logo" src={escrosafeLogo} alt="EscroSafe" /> <a className="aggregator-terms-link" href="/terms" target="_blank" rel="noreferrer">
										Terms &amp; Conditions
										<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
									</a>
								</p> : null}

								{message ? <p className="checkout-confirm-message">{message}</p> : null}
							</div>
						</div>
					</div>
				) : (
					<div className="checkout-confirm-card">
						<div className="checkout-confirm-empty">
							<h1>Checkout unavailable</h1>
							<p>{message || 'This EscroSafe checkout session could not be loaded.'}</p>
							{/* <Link to="/create-order">Back to test order</Link> */}
						</div>
					</div>
				)}
			</div>
		</section>
	)
}

export default CheckoutConfirm
