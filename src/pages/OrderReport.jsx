// Merchant order report: opened by clicking an Order ID, AWB or customer in
// the merchant Dashboard (all orders + returned orders). Top tiles carry the
// order facts in one horizontal line; below, the EscroSafe conversation about
// this order (with an Open chat jump into Customer Issues) sits beside the
// customer report with its mail counts — the merchant counterpart of the
// admin's issue order report, without admin-internal notes.
import ErrorToast from '../components/ErrorToast'
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { getMerchantOrderReport } from '../api/orderReport'
import { CourierLogoCell } from '../components/CourierLogo'

function formatMoney(value) {
	const parsed = Number(value)
	if (value === '' || value === null || value === undefined || Number.isNaN(parsed)) return '-'
	return `₹ ${parsed.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatDateTime(value) {
	if (!value) return '-'
	const parsed = new Date(value)
	return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function formatDay(value) {
	if (!value) return '-'
	const parsed = new Date(value)
	return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function pretty(value) {
	return String(value || '-').replace(/[_-]+/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function pillClass(value, kind) {
	const normalized = String(value || '').toUpperCase()
	if (kind === 'delivery') {
		if (normalized.includes('DELIVERED') && !normalized.includes('RTO')) return 'status-success'
		if (['FAILED', 'CANCEL', 'RTO', 'DAMAGED', 'LOST', 'UNDELIVERED'].some((term) => normalized.includes(term))) return 'status-failed'
		return 'status-pending'
	}
	if (['PAID', 'SUCCESS', 'COMPLETED', 'SETTLED', 'RELEASED'].some((term) => normalized.includes(term))) return 'status-success'
	if (['FAILED', 'CANCELLED', 'REFUNDED', 'REJECTED'].some((term) => normalized.includes(term))) return 'status-failed'
	return 'status-pending'
}

// One forwarded customer report counts as one mail plus every message in its thread.
function mailCount(ticket) {
	return (ticket.messages?.length || 0) + 1
}

export default function OrderReport() {
	const { orderId } = useParams()
	const [params] = useSearchParams()
	const location = useLocation()
	const awbHint = params.get('awb') || ''
	// The clicked table row travels in the Link state, so the report renders
	// even when the shipments search misses (dummy / snapshot orders).
	const fallbackShipment = location.state?.shipment || null
	const [state, setState] = useState({ loading: true, report: null, error: '' })
	const [errorDismissed, setErrorDismissed] = useState(false)

	useEffect(() => {
		let active = true
		setState({ loading: true, report: null, error: '' })
		getMerchantOrderReport(orderId, awbHint, fallbackShipment)
			.then((report) => {
				if (active) setState({ loading: false, report, error: '' })
			})
			.catch((requestError) => {
				if (active) setState({ loading: false, report: null, error: requestError.message || 'Order report could not be loaded.' })
			})
		return () => { active = false }
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [orderId, awbHint])

	// Customer-name links carry #customer so the page lands on the customer panel.
	useEffect(() => {
		if (!state.loading && location.hash === '#customer') {
			const timer = window.setTimeout(() => {
				document.getElementById('order-report-customer')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
			}, 60)
			return () => window.clearTimeout(timer)
		}
		return undefined
	}, [state.loading, location.hash])

	const report = state.report
	const shipment = report?.shipment
	const customerIssues = report?.customerIssues || []
	const automatedMails = report?.automatedMails || []
	const hasContent = Boolean(shipment) || customerIssues.length > 0 || automatedMails.length > 0
	const displayAwb = shipment ? (shipment.awb || '-') : (awbHint || '-')

	return (
		<section className="dashboard-page order-report-page">
			<div className="order-report-top">
				<Link className="issue-btn" to="/dashboard">← Back to orders</Link>
				<button type="button" className="issue-btn" onClick={() => window.print()} disabled={!report}>Print report</button>
			</div>
			<h2 className="dashboard-title">Order report</h2>
			<p className="muted-text">Order ID: <strong className="mono-text">{orderId}</strong><span> · AWB: <strong className="mono-text">{state.loading && !shipment ? (awbHint || '…') : displayAwb}</strong></span></p>

			{state.loading ? <p className="support-empty">Building the report…</p> : null}
			<ErrorToast message={errorDismissed ? '' : state.error} onClose={() => setErrorDismissed(true)} />
			{!state.loading && !state.error && !hasContent ? <p className="support-empty">This order was not found in your shipments.</p> : null}

			{shipment ? (
				<div className="oc-tiles is-five order-report-tiles">
					<div className="oc-tile"><span>Order type</span><strong>{report.orderType}</strong></div>
					<div className="oc-tile"><span>Customer</span><strong>{shipment.customerName || '-'}{shipment.customerPhone ? ` · ${shipment.customerPhone}` : ''}</strong></div>
					<div className="oc-tile"><span>Order date</span><strong>{formatDateTime(shipment.orderDate)}</strong></div>
					<div className="oc-tile oc-courier-tile"><span>Courier</span><strong><CourierLogoCell courier={shipment.courier} /></strong></div>
					<div className="oc-tile"><span>Payment</span><strong><span className={`status-pill ${pillClass(shipment.paymentStatus)}`}>{pretty(shipment.paymentStatus || 'NA')}</span></strong></div>
					<div className="oc-tile"><span>Delivery status</span><strong><span className={`status-pill ${pillClass(shipment.deliveryStatus, 'delivery')}`}>{shipment.deliveryStatus ? pretty(shipment.deliveryStatus) : 'No shipment'}</span></strong></div>
					<div className="oc-tile"><span>Amount</span><strong>{formatMoney(shipment.amount)}</strong></div>
				</div>
			) : null}

			{!state.loading && !state.error && hasContent ? (
				<>
					{shipment?.returnShipment ? (
						<>
							<h3 className="oc-return-title">Return Order</h3>
							<div className="oc-tiles is-five order-report-tiles">
								<div className="oc-tile oc-courier-tile"><span>Return courier</span><strong><CourierLogoCell courier={shipment.returnShipment.courier} /></strong></div>
								<div className="oc-tile"><span>Return AWB</span><strong className="mono-text">{shipment.returnShipment.awb || '-'}</strong></div>
								<div className="oc-tile"><span>Return status</span><strong><span className={`status-pill ${pillClass(shipment.returnShipment.status, 'delivery')}`}>{pretty(shipment.returnShipment.status) || 'No return shipment'}</span></strong></div>
								<div className="oc-tile"><span>Pickup date</span><strong>{formatDay(shipment.returnShipment.pickupDate) || '-'}</strong></div>
								<div className="oc-tile"><span>Delivered date</span><strong>{formatDay(shipment.returnShipment.deliveredAt) || '-'}</strong></div>
							</div>
						</>
					) : null}
					<div className="ir-cards">
						<div className="ir-col-stack">
							<section className="ir-ticket">
								<div className="ir-ticket-head">
									<h2>EscroSafe</h2>
									{customerIssues[0] ? <span className="ir-badge is-new">{customerIssues[0].status_label}</span> : null}
								</div>
								{customerIssues.length === 0 ? (
									<p className="sr-empty">No EscroSafe conversation for this order yet.</p>
								) : (
									customerIssues.map((ticket) => (
										<div key={ticket.id} className="ir-ticket-item">
											<p className="ir-ticket-who">{ticket.reference} · {ticket.issue_type_label}</p>
											{(ticket.messages || []).length === 0 ? <p className="sr-empty">No messages yet.</p> : null}
											{(ticket.messages || []).map((message) => (
												<blockquote className="ir-quote" key={message.id}>
													{message.body}
													<footer>{message.sender_name || message.sender} · {formatDateTime(message.created_at)}</footer>
												</blockquote>
											))}
											<p className="open-chat-row"><Link className="issue-btn issue-btn-small" to={`/customer-issues?issue=${ticket.id}`}>Open chat →</Link></p>
										</div>
									))
								)}
							</section>
						</div>

						<div className="ir-col-stack" id="order-report-customer">
							{customerIssues.length === 0 ? (
								<section className="ir-ticket">
									<div className="ir-ticket-head"><h2>Customer</h2></div>
									<p className="sr-empty">The customer has not raised a ticket for this order.</p>
								</section>
							) : null}
							{customerIssues.map((ticket) => (
								<section className="ir-ticket" key={ticket.id}>
									<div className="ir-ticket-head">
										<h2>Customer</h2>
										<span className="ir-badge is-new">{mailCount(ticket)} mails</span>
									</div>
									<p className="ir-ticket-who">{ticket.customer_name} · {ticket.reference}</p>
									<p className="ir-ticket-issue">{ticket.issue_type_label}</p>
									{ticket.description ? <p className="ir-ticket-quote">“{ticket.description}”</p> : null}
									<div className="sr-block">
										<h4>Communication history</h4>
										{(ticket.messages || []).length === 0 ? <p className="sr-empty">No messages yet.</p> : null}
										{(ticket.messages || []).map((message) => (
											<blockquote className="ir-quote" key={message.id}>
												{message.body}
												<footer>{message.sender_name || message.sender} · {formatDateTime(message.created_at)}</footer>
											</blockquote>
										))}
									</div>
								</section>
							))}
							{customerIssues.length > 0 && automatedMails.length === 0 ? (
								<section className="ir-ticket">
									<div className="ir-ticket-head"><h2>Automated mails</h2></div>
									<p className="sr-empty">No mails sent to the customer for this order yet.</p>
								</section>
							) : null}
							{automatedMails.length > 0 ? (
								<section className="ir-ticket">
									<div className="ir-ticket-head">
										<h2>Automated mails</h2>
										<span className="ir-badge is-new">{automatedMails.length}</span>
									</div>
									{automatedMails.map((note) => (
										<blockquote className="ir-quote" key={note.id}>
											<strong>{note.subject || note.title}</strong>
											{note.to ? <><br /><small>To: {note.to}</small></> : null}
											{note.body || note.message ? <><br /><span className="mail-body">{note.body || note.message}</span></> : null}
											<footer>{note.issue_reference ? `Issue ${note.issue_reference} · ` : ''}{note.sent_at ? formatDateTime(note.sent_at) : formatDateTime(note.created_at)}</footer>
										</blockquote>
									))}
								</section>
							) : null}
						</div>
					</div>
				</>
			) : null}
		</section>
	)
}
