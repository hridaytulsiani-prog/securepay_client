import ErrorToast from '../components/ErrorToast'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { API_BASE_URL } from '../api/client'
import demoQr from '../assets/payment-qr.png'
import { buildDemoQuery, readDemoParams } from '../utils/demoPayment'

const DEMO_COUNTDOWN_SECONDS = 119

// Dummy UPI QR step for screen recordings only. Clicking the QR completes a
// mock payment through the backend's own mock-Omniware path (same callback
// machinery as a real payment, so the order flips to paid and shows up on
// the merchant dashboard), then moves to the dummy acknowledgement page.
function DemoPaymentQr() {
	const navigate = useNavigate()
	const [searchParams] = useSearchParams()
	const params = useMemo(() => readDemoParams(searchParams), [searchParams])
	const [secondsLeft, setSecondsLeft] = useState(DEMO_COUNTDOWN_SECONDS)
	const [merchantOrderId, setMerchantOrderId] = useState('')
	const [completing, setCompleting] = useState(false)
	const [prepareError, setPrepareError] = useState('')
	const preparedRef = useRef(false)

	// Read the merchant order id for the receipt (what the real button flow
	// carries into the acknowledgement page). This page is recording-only:
	// a missing session (e.g. a link opened against another backend) must
	// never block the dummy flow, so lookup failures fall back to the
	// URL-provided values instead of showing an error.
	useEffect(() => {
		if (!params.sessionId || preparedRef.current) return undefined
		preparedRef.current = true
		let cancelled = false
		fetch(`${API_BASE_URL}/payments/v1/checkout-sessions/${encodeURIComponent(params.sessionId)}/`, {
			headers: { 'ngrok-skip-browser-warning': 'true' },
		})
			.then((response) => response.json().then((body) => ({ ok: response.ok, body })).catch(() => null))
			.then((result) => {
				if (cancelled || !result) return
				if (!result.ok) {
					if (window.console && window.console.warn) window.console.warn('Demo QR: checkout session not found; continuing with placeholder values.')
					setMerchantOrderId(params.merchantOrderId || '')
					return
				}
				const snapshot = result.body.order_snapshot || {}
				setMerchantOrderId(String(snapshot.order_id || snapshot.merchant_order_id || params.merchantOrderId || ''))
			})
			.catch(() => {
				if (!cancelled) setMerchantOrderId(params.merchantOrderId || '')
			})
		return () => {
			cancelled = true
		}
	}, [params.sessionId, params.merchantOrderId])

	useEffect(() => {
		if (secondsLeft <= 0) return undefined
		const timer = window.setTimeout(() => setSecondsLeft((value) => value - 1), 1000)
		return () => window.clearTimeout(timer)
	}, [secondsLeft])

	const goToSuccess = async () => {
		if (completing) return
		setCompleting(true)
		setPrepareError('')
		// Complete the order through the recording-only backend endpoint (same
		// completion machinery as the real Omniware callback), then show the
		// "Payment successful" page. Test sessions use the simulator endpoint
		// instead, which also creates the dashboard order row; the result
		// page renders those as a test success without any error.
		let receiptOrderId = merchantOrderId || params.merchantOrderId || ''
		try {
			if (params.sessionId) {
				const done = await fetch(`${API_BASE_URL}/payments/v1/checkout-sessions/${encodeURIComponent(params.sessionId)}/demo-complete/`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' },
					body: JSON.stringify({}),
				})
				const body = await done.json().catch(() => null)
				if (!done.ok || !body?.ok || String(body.status).toUpperCase() !== 'SUCCESS') {
					throw new Error(body?.error || 'The order could not be marked paid.')
				}
				receiptOrderId = body.order_id || receiptOrderId
			}
		} catch (error) {
			// demo-complete rejects test sessions (and unknown sessions):
			// fall through to the simulator below instead of stranding the
			// dummy flow.
			if (window.console && window.console.warn) window.console.warn('Demo QR: demo-complete failed; trying test simulator.', error?.message || error)
		}
		if (params.sessionId) {
			try {
				const simulated = await fetch(`${API_BASE_URL}/payments/v1/checkout-sessions/${encodeURIComponent(params.sessionId)}/test-outcome/`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' },
					body: JSON.stringify({ outcome: 'success' }),
				})
				const simulatedBody = await simulated.json().catch(() => null)
				if (!simulated.ok || !simulatedBody?.ok) {
					throw new Error(simulatedBody?.error || 'Test simulator unavailable.')
				}
				receiptOrderId = simulatedBody.order_id || receiptOrderId
			} catch (error) {
				// Recording-only page: never strand the dummy flow on a
				// backend miss. The receipt is still a dummy, so continue.
				if (window.console && window.console.warn) window.console.warn('Demo QR: test simulator failed; continuing to dummy receipt.', error?.message || error)
			}
		}
		if (params.sessionId) {
			// "Payment successful" page: renders the recorded/simulated
			// success for this session (test sessions show the test copy).
			navigate(`/checkout/payment-result?session_id=${encodeURIComponent(params.sessionId)}`)
			return
		}
		navigate(`/demo/payment/success?${buildDemoQuery({ ...params, merchantOrderId: receiptOrderId })}`)
	}

	useEffect(() => {
		if (secondsLeft <= 0) goToSuccess()
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [secondsLeft])

	return (
		<section className="demo-backdrop">
			<div className="demo-qr-card">
				<h2 className="demo-qr-title">Complete your UPI payment</h2>
				<p className="demo-qr-text">
					Scan the QR Code and make the payment with any of the payment
					apps installed on your mobile phone.
				</p>
				<button type="button" className="demo-qr-img" onClick={goToSuccess} title="Simulate successful payment" disabled={completing}>
					<img src={demoQr} alt="Dummy UPI QR code" />
				</button>
				<div className="demo-progress" aria-hidden="true">
					<span
						className="demo-progress-fill"
						style={{ width: `${(secondsLeft / DEMO_COUNTDOWN_SECONDS) * 100}%` }}
					/>
				</div>
				<p className="demo-verify">
					Automatically verifying transaction status with bank, <strong>{secondsLeft}</strong> Sec left.
					Please complete your transaction and wait on this page.
				</p>
				<ErrorToast message={prepareError} onClose={() => setPrepareError('')} />
				<p className="demo-secured demo-secured-qr">Secured By <strong>OMNIWARE</strong></p>
			</div>
		</section>
	)
}

export default DemoPaymentQr
