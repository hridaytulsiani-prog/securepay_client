import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { API_BASE_URL } from '../api/client'
import { formatRupees, readDemoParams } from '../utils/demoPayment'

function randomDigits(length) {
	let value = ''
	for (let index = 0; index < length; index += 1) {
		value += String(Math.floor(Math.random() * 10))
	}
	return value
}

function formatTimestamp(date) {
	const pad = (part) => String(part).padStart(2, '0')
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

// Dummy transaction acknowledgement page for screen recordings only.
function DemoPaymentSuccess() {
	const navigate = useNavigate()
	const [searchParams] = useSearchParams()
	const initial = useMemo(() => readDemoParams(searchParams), [searchParams])
	const [payee, setPayee] = useState(initial.payee)
	const [amount, setAmount] = useState(initial.amount)
	const params = { ...initial, payee, amount }
	const [secondsLeft, setSecondsLeft] = useState(5)

	// When landing here straight from the button (?session_id=...), reuse
	// the session's merchant name and order amount for a realistic receipt.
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

	// Recording flow: hold the receipt on screen for 5 seconds, then go
	// back to the order page on its own.
	useEffect(() => {
		if (secondsLeft <= 0) {
			navigate(params.merchantOrderId
				? `/create-order?payment_status=success&order_id=${encodeURIComponent(params.merchantOrderId)}`
				: '/create-order')
			return undefined
		}
		const timer = window.setTimeout(() => setSecondsLeft((value) => value - 1), 1000)
		return () => window.clearTimeout(timer)
	}, [secondsLeft, navigate, params.merchantOrderId])
	const details = useMemo(() => ({
		bankRef: `63344${randomDigits(7)}`,
		txnRef: `FEUPIQ71CF${randomDigits(6)}`,
		timestamp: formatTimestamp(new Date()),
		receiptRef: randomDigits(8),
	}), [])

	const rows = [
		{ label: 'Transaction Status', value: <span className="demo-status-success">SUCCESS</span> },
		{ label: 'Bank reference number', value: details.bankRef },
		{ label: 'Transaction reference number', value: details.txnRef },
		{ label: 'Payment Timestamp', value: details.timestamp },
		{ label: 'Payment Mode', value: 'UPI' },
		{ label: 'Payment Channel', value: 'Unified Payments Interface QR' },
		{ label: 'Receipt reference number', value: details.receiptRef },
		{ label: 'Invoice addressed to', value: params.invoiceTo },
		{ label: 'Total Invoice Amount', value: params.amount },
		{ label: 'Transaction Amount', value: params.amount },
		{ label: 'Convenience Fee (with GST)', value: '0.00' },
		{ label: 'Mobile', value: params.mobile },
		{ label: 'Email', value: `${params.email} (Payment confirmation will be sent on this e-mail id)` },
	]

	return (
		<section className="demo-ack-page">
			<div className="demo-ack-card">
				<header className="demo-ack-top">
					<div className="demo-ack-merchant">
						<span className="demo-test-badge">TEST</span>
						<strong>{params.payee.toUpperCase()}</strong>
					</div>
					<p className="demo-ack-amount">TRANSACTION AMOUNT: <strong>{formatRupees(params.amount)}</strong></p>
				</header>

				<p className="demo-redirect-note" role="status">
					Back to order in <strong>{secondsLeft}s</strong>…
				</p>
				<h2 className="demo-ack-title">Transaction acknowledgement</h2>
				<p className="demo-ack-thanks">
					Thank you. Your payment has been successfully received with the following details.
					Please quote your transaction reference number for any queries relating to this request.
				</p>

				<dl className="demo-ack-rows">
					{rows.map((row) => (
						<div className="demo-ack-row" key={row.label}>
							<dt>{row.label}</dt>
							<dd>{row.value}</dd>
						</div>
					))}
				</dl>

				<div className="demo-success-actions">
					<button type="button" className="demo-receipt-btn" onClick={() => window.print()}>
						View Receipt
					</button>
					{params.merchantOrderId ? (
						<button
							type="button"
							className="demo-back-btn"
							onClick={() => navigate(`/create-order?payment_status=success&order_id=${encodeURIComponent(params.merchantOrderId)}`)}
						>
							Back to order
						</button>
					) : null}
				</div>
			</div>
		</section>
	)
}

export default DemoPaymentSuccess
