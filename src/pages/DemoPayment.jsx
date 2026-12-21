import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { API_BASE_URL } from '../api/client'
import { buildDemoQuery, formatRupees, readDemoParams } from '../utils/demoPayment'

// Dummy Omniware-style payment-method page for screen recordings only.
// No real payment happens here: picking a method and pressing Pay moves to
// the dummy UPI QR step at /demo/payment/upi.
function DemoPayment() {
	const navigate = useNavigate()
	const [searchParams] = useSearchParams()
	const initial = useMemo(() => readDemoParams(searchParams), [searchParams])
	const [payee, setPayee] = useState(initial.payee)
	const [amount, setAmount] = useState(initial.amount)
	const [method, setMethod] = useState('upi')

	// When opened from a real checkout (?session_id=...&demo=1), reuse the
	// session's merchant name and order amount so the recording looks real.
	useEffect(() => {
		if (!initial.sessionId) return undefined
		let cancelled = false
		fetch(`${API_BASE_URL}/payments/v1/checkout-sessions/${encodeURIComponent(initial.sessionId)}/`, {
			headers: { 'ngrok-skip-browser-warning': 'true' },
		})
			.then((response) => response.json().then((body) => ({ ok: response.ok, body })).catch(() => null))
			.then((result) => {
				if (!result || !result.ok || cancelled) return
				if (result.body?.merchant?.name) setPayee(result.body.merchant.name)
				const paise = result.body?.order_snapshot?.amount
				if (Number.isFinite(paise)) setAmount((paise / 100).toFixed(2))
			})
			.catch(() => {})
		return () => {
			cancelled = true
		}
	}, [initial.sessionId])

	const goToQr = () => {
		navigate(`/demo/payment/upi?${buildDemoQuery({
			payee,
			amount,
			mobile: initial.mobile,
			email: initial.email,
			invoiceTo: initial.invoiceTo,
			sessionId: initial.sessionId,
		})}`)
	}

	const methods = [
		{ key: 'upi', title: 'UPI', sub: 'PhonePe, Gpay, BHIM & more', icon: 'upi' },
		{ key: 'card', title: 'Card', sub: 'Visa, Mastercard, Rupay & more', icon: 'card' },
		{ key: 'netbanking', title: 'Net Banking', sub: 'Choose your bank to complete payment', icon: 'netbanking' },
	]

	return (
		<section className="demo-page">
			<div className="demo-card">
				<header className="demo-pay-head">
					<div>
						<span>Paying to</span>
						<strong>{payee}</strong>
					</div>
					<span className="demo-dots" aria-hidden="true">•••</span>
				</header>

				<h2 className="demo-pay-title">How would you like to pay?</h2>

				<div className="demo-methods" role="radiogroup" aria-label="Payment methods">
					{methods.map((option) => (
						<button
							key={option.key}
							type="button"
							role="radio"
							aria-checked={method === option.key}
							className={`demo-method${method === option.key ? ' is-selected' : ''}`}
							onClick={() => setMethod(option.key)}
						>
							<span className="demo-radio" aria-hidden="true">{method === option.key ? '✓' : ''}</span>
							<span className="demo-method-ico" aria-hidden="true">
								{option.icon === 'upi' ? (
									<svg viewBox="0 0 24 24"><path d="M13 2 5 13.5h5L10 22l8-11.5h-5z" /></svg>
								) : option.icon === 'card' ? (
									<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18" /></svg>
								) : (
									<svg viewBox="0 0 24 24"><path d="M3 10l9-6 9 6" /><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" /></svg>
								)}
							</span>
							<span className="demo-method-text">
								<strong>{option.title}</strong>
								<small>{option.sub}</small>
							</span>
						</button>
					))}
				</div>

				<div className="demo-amount">
					<h3>Amount Payable</h3>
					<div className="demo-amount-row"><span>Base Price</span><span>{formatRupees(amount)}</span></div>
					<div className="demo-amount-row"><span>GST</span><span>₹0</span></div>
					<div className="demo-total"><span>Total</span><strong>{formatRupees(amount)}</strong></div>
				</div>

				<button type="button" className="demo-pay-btn" onClick={goToQr}>
					Pay {formatRupees(amount)}
				</button>

				<p className="demo-secured">Secured by <strong>OMNIWARE</strong></p>
				<div className="demo-badges" aria-hidden="true">
					<span className="demo-badge">3D SECURE</span>
					<span className="demo-badge">Verified by VISA</span>
					<span className="demo-badge">Mastercard SecureCode</span>
					<span className="demo-badge">SafeKey</span>
					<span className="demo-badge">RuPay</span>
					<span className="demo-badge">PCI DSS</span>
				</div>
			</div>
		</section>
	)
}

export default DemoPayment
