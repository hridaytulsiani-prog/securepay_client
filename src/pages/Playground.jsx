import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import MerchantNav from '../components/MerchantNav'
import './playground.css'
import headphonesPhoto from '../assets/demo/headphones.jpg'
import watchPhoto from '../assets/demo/watch.jpg'
import backpackPhoto from '../assets/demo/backpack.jpg'

// Public walk-through for merchants. Everything lives in React state: no API calls, no login, no real
// money. Keep it that way, so a visitor can never touch real orders or customers.

const COD_CHARGE = 50
const PRODUCTS = [
	{ id: 'headphones', name: 'Wireless headphones', price: 1299, photo: headphonesPhoto },
	{ id: 'watch', name: 'Smart watch', price: 2499, photo: watchPhoto },
	{ id: 'backpack', name: 'Laptop backpack', price: 899, photo: backpackPhoto },
]
const TRACKING = ['Label uploaded', 'Picked up', 'In transit', 'Out for delivery', 'Delivered']
const DELIVERED = TRACKING.length - 1
const COURIER = 'Blue Dart'
// The tracking page starts at pickup: title, what happened, and a 24x24 icon path for each stop.
const STOPS = [
	['Picked up', 'Courier collected the parcel from you', 'M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9'],
	['In transit', 'On the way to Kolkata', 'M2 6h11v10H2zM13 10h5l3 3v3h-8M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
	['Out for delivery', 'Delivery agent is on the way', 'M12 22s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'],
	['Delivered', 'Parcel reached the customer', 'M3 11l9-8 9 8M5 10v10h14V10M9 15l2 2 4-4'],
]
const STEPS = ['Place order', 'Payment', 'Upload label', 'Tracking', 'Payout']
const ORDERED = ['thanks', 'pay', 'paying', 'paid']
// The prepaid discount the sample merchant has set.
const DISCOUNT_PERCENT = 5

const rupees = (value) => `₹${value.toLocaleString('en-IN')}`
const today = () => new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
const awbFor = (no) => `9000${no}234`

// Earlier sample orders, so the dashboard looks like a working store when the new one arrives.
const past = (no, buyer, date, amount, courier, stage, outcome) => ({ no, buyer, date, amount, paid: true, awb: awbFor(no), courier, stage, outcome })
const PAST_ORDERS = [
	past(1004, 'Rohan Das', '22 Dec', 2374, 'Delhivery', 2, ''),
	past(1003, 'Meera Nair', '21 Dec', 854, 'Blue Dart', DELIVERED, 'released'),
	past(1002, 'Imran Ali', '20 Dec', 1234, 'DTDC', DELIVERED, 'released'),
	past(1001, 'Sneha Patil', '18 Dec', 2374, 'Delhivery', DELIVERED, 'released'),
]

// outcome: '', 'released' or 'refunded'.
function moneyOf(order) {
	if (order.outcome === 'released') return ['Paid to you', 'good']
	if (order.outcome === 'refunded') return ['Refunded', 'bad']
	return order.paid ? ['Held safely', 'held'] : ['Cash due', 'plain']
}

// A picture that looks like a UPI QR but holds no data, so a visitor cannot scan it into a payment.
const QR_SIZE = 33
const QR_PATH = (() => {
	// The three corner squares (and their white margin) are drawn separately, as is the centre badge.
	const inCorner = (x, y) => (x < 8 && y < 8) || (x > QR_SIZE - 9 && y < 8) || (x < 8 && y > QR_SIZE - 9)
	const inCentre = (x, y) => x > 11 && x < 21 && y > 11 && y < 21
	let seed = 7
	let path = ''
	for (let y = 0; y < QR_SIZE; y += 1) {
		for (let x = 0; x < QR_SIZE; x += 1) {
			// A fixed pseudo-random sequence, so the picture is the same on every visit.
			seed = (seed * 48271) % 2147483647
			if (seed % 100 < 48 && !inCorner(x, y) && !inCentre(x, y)) path += `M${x} ${y}h1v1h-1z`
		}
	}
	return path
})()

function SampleQr() {
	return (
		<svg className="pg-qr" viewBox={`-2 -2 ${QR_SIZE + 4} ${QR_SIZE + 4}`} role="img" aria-label="Sample QR code, not scannable">
			<path d={QR_PATH} fill="currentColor" shapeRendering="crispEdges" />
			{[[0, 0], [QR_SIZE - 7, 0], [0, QR_SIZE - 7]].map(([x, y]) => (
				<g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
					<rect x="0.5" y="0.5" width="6" height="6" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1" />
					<rect x="2" y="2" width="3" height="3" rx="0.7" fill="currentColor" />
				</g>
			))}
			<rect x="12.5" y="12.5" width="8" height="8" rx="1.8" fill="currentColor" />
			<text x="16.5" y="17.6" textAnchor="middle" fontSize="3" fontWeight="700" fill="#fff">UPI</text>
		</svg>
	)
}

function Playground() {
	const [orders, setOrders] = useState(PAST_ORDERS)
	// What is on screen: 'buy' (your store), or a dashboard page: 'orders', 'upload', 'track'.
	const [view, setView] = useState('buy')
	// The store page: 'shop', 'cart', 'checkout', 'thanks', 'pay', 'paying' or 'paid'.
	const [screen, setScreen] = useState('shop')
	// The payment method picked at checkout: '', 'card' or 'cod'.
	const [method, setMethod] = useState('')
	const [productId, setProductId] = useState(PRODUCTS[0].id)
	// Label upload: 'idle', 'reading' or 'accepted'.
	const [upload, setUpload] = useState('idle')

	// The newest order is the one being walked through.
	const current = orders[0]
	const product = PRODUCTS.find((item) => item.id === productId)
	const codTotal = product.price + COD_CHARGE
	const payNow = product.price - Math.round((product.price * DISCOUNT_PERCENT) / 100)
	const storeDone = screen === 'paid'
	const shipped = Boolean(current?.awb)
	const delivered = current?.stage === DELIVERED
	const closed = Boolean(current?.outcome)

	const change = (patch) => setOrders((list) => list.map((order, index) => (index === 0 ? { ...order, ...patch } : order)))

	useEffect(() => {
		if (screen !== 'paying') return undefined
		const timer = window.setTimeout(() => {
			setOrders((list) => list.map((order, index) => (index === 0 ? { ...order, paid: true, amount: payNow } : order)))
			setScreen('paid')
		}, 1400)
		return () => window.clearTimeout(timer)
	}, [screen, payNow])

	useEffect(() => {
		if (screen !== 'paid' || view !== 'buy') return undefined
		const timer = window.setTimeout(() => setView('orders'), 2800)
		return () => window.clearTimeout(timer)
	}, [screen, view])

	// Reading the label, then "accepted", then back to the table where the new details fill in.
	useEffect(() => {
		if (upload === 'idle') return undefined
		const timer = window.setTimeout(() => {
			if (upload === 'reading') {
				setUpload('accepted')
				return
			}
			setOrders((list) => list.map((order, index) => (index === 0 ? { ...order, awb: awbFor(order.no), courier: COURIER, stage: 0 } : order)))
			setUpload('idle')
			setView('orders')
		}, upload === 'reading' ? 1800 : 1200)
		return () => window.clearTimeout(timer)
	}, [upload])

	// The parcel moves only while the visitor is watching the tracking page.
	const moving = view === 'track' && shipped && !delivered && !closed
	useEffect(() => {
		if (!moving) return undefined
		const timer = window.setInterval(() => {
			setOrders((list) => list.map((order, index) => (index === 0 && order.stage < DELIVERED ? { ...order, stage: order.stage + 1 } : order)))
		}, 1600)
		return () => window.clearInterval(timer)
	}, [moving])

	const placeOrder = () => {
		const no = Math.max(...orders.map((order) => order.no)) + 1
		setOrders((list) => [{ no, buyer: 'Asha Verma', date: today(), amount: codTotal, paid: false, awb: '', courier: '', stage: -1, outcome: '' }, ...list])
		setScreen('thanks')
	}
	// Back to the first screen with the same sample data.
	const restart = () => {
		setOrders(PAST_ORDERS)
		setMethod('')
		setScreen('shop')
		setView('buy')
		window.scrollTo({ top: 0, behavior: 'smooth' })
	}

	// One instruction at a time.
	let step = 0
	let text = ''
	if (view === 'buy') {
		step = ORDERED.includes(screen) ? 1 : 0
		text = {
			shop: 'First, shop as your customer. Add any product to the cart.',
			cart: 'The product is in the cart. Click “Proceed to checkout”.',
			checkout: 'Select “Cash on Delivery”, then click “Complete order”.',
			thanks: 'Your Cash on Delivery order is confirmed. Pay online with EscroSafe to save money.',
			pay: 'This is the EscroSafe payment page. Click “Complete sample payment”.',
			paying: 'Confirming your payment…',
			paid: 'Payment successful. Your merchant dashboard opens next.',
		}[screen]
	} else if (current) {
		if (!shipped) {
			step = 2
			text = view === 'upload' ? `Click “Upload label” to add the shipping label for order #${current.no}.` : 'You are now the merchant, and the new order has arrived. Click “Upload Label” in the menu.'
		} else if (view === 'orders' && !closed) {
			step = 3
			text = 'The label is accepted and the courier details are filled in. Click “Track Order” in the menu.'
		} else if (!closed) {
			step = delivered ? 4 : 3
			text = delivered ? 'The parcel is delivered. Did the customer receive it?' : 'Your parcel is on the way. Tracking updates on its own.'
		} else {
			step = 4
			text = {
				released: `Done! The payment for this ${rupees(current.amount)} order is on its way to your bank account.`,
				refunded: 'The customer did not receive the order, so their payment has been refunded.',
			}[current.outcome]
		}
	}

	const nav = [
		['orders', 'Dashboard', true],
		['upload', 'Upload Label', Boolean(current) && storeDone && !shipped],
		['track', 'Track Order', shipped],
	]
	const nextPage = !current || !storeDone ? '' : !shipped ? 'upload' : view === 'orders' && !closed ? 'track' : ''

	const table = (
		<table className="pg-table">
			<thead><tr><th>Order ID</th><th>Date</th><th>Customer</th><th>Amount</th><th>AWB</th><th>Courier</th><th>Delivery status</th><th>Payment</th></tr></thead>
			<tbody>
				{orders.map((order, index) => {
					const [money, tone] = moneyOf(order)
					const status = order.outcome === 'refunded' ? 'Not received' : order.stage < 0 ? 'Awaiting label' : TRACKING[order.stage]
					return (
						<tr key={order.no} className={index === 0 && !order.awb ? 'is-arriving' : undefined}>
							<td data-label="Order ID">#{order.no}</td>
							<td data-label="Date">{order.date}</td>
							<td data-label="Customer">{order.buyer}</td>
							<td data-label="Amount"><span className="pg-cell" key={order.amount}>{rupees(order.amount)}</span></td>
							<td data-label="AWB"><span className={`pg-cell${order.awb ? (index ? '' : ' is-new') : ' is-empty'}`} key={order.awb}>{order.awb || '—'}</span></td>
							<td data-label="Courier"><span className={`pg-cell is-second${order.courier ? (index ? '' : ' is-new') : ' is-empty'}`} key={order.courier}>{order.courier || '—'}</span></td>
							<td data-label="Delivery status"><span className={`pg-cell is-third${order.stage < 0 ? ' is-empty' : index ? '' : ' is-new'}`} key={status}>{status}</span></td>
							<td data-label="Payment"><span className={`pg-money is-${tone}`} key={money}>{money}</span></td>
						</tr>
					)
				})}
			</tbody>
		</table>
	)

	return (
		<div className="landing-page pg">
			<MerchantNav />

			<main className="pg-main">
				<header className="pg-head">
					<p className="pg-kicker">Live demo &middot; sample data, no real money</p>
					<ol className="pg-progress">
						{STEPS.map((label, index) => (
							<li key={label} className={index === step ? 'is-current' : index < step ? 'is-done' : ''} aria-current={index === step ? 'step' : undefined}>{label}</li>
						))}
					</ol>
					<div className="pg-coach" key={text} aria-live="polite">
						<p>{text}</p>
					</div>
				</header>

				<div className={`pg-stage${view !== 'buy' ? ' is-board' : ' is-store'}`}>
					{view === 'buy' && (
						<section className="pg-tablet" aria-label="Your store, as a customer sees it">
							<div className="pg-screen">
								<div className="pg-address">
									<i /><i /><i />
									<span>{['pay', 'paying', 'paid'].includes(screen) ? 'merchant.escrosafe.com/checkout' : `yourstore.myshopify.com${{ shop: '', cart: '/cart', checkout: '/checkout' }[screen] ?? '/thank-you'}`}</span>
								</div>

								{!['pay', 'paying', 'paid'].includes(screen) && (
									<div className="pg-store">
										<strong>Your Store</strong>
										<span className="pg-cart" key={screen === 'shop' ? 0 : 1}>Cart ({screen === 'cart' || screen === 'checkout' ? 1 : 0})</span>
									</div>
								)}

								<div className="pg-view" key={screen === 'paying' ? 'pay' : screen}>
									{screen === 'shop' && (
										<>
											<h3>Featured products</h3>
											<div className="pg-products">
												{PRODUCTS.map((item) => (
													<div key={item.id} className="pg-product">
														<img className="pg-thumb" src={item.photo} alt="" />
														<span>{item.name}</span>
														<b>{rupees(item.price)}</b>
														<button type="button" className="pg-button" onClick={() => { setProductId(item.id); setScreen('cart') }}>Add to cart</button>
													</div>
												))}
											</div>
										</>
									)}

									{screen === 'cart' && (
										<div className="pg-narrow">
											<h3>Your cart</h3>
											<div className="pg-row">
												<img className="pg-thumb" src={product.photo} alt="" />
												<span>{product.name}<small>Quantity: 1</small></span>
												<b>{rupees(product.price)}</b>
											</div>
											<p className="pg-line"><span>Subtotal</span><b>{rupees(product.price)}</b></p>
											<button type="button" className="pg-button" onClick={() => setScreen('checkout')}>Proceed to checkout</button>
											<button type="button" className="pg-text-button" onClick={() => setScreen('shop')}>Continue shopping</button>
										</div>
									)}

									{screen === 'checkout' && (
										<div className="pg-split">
											<div>
												<h3>Delivery</h3>
												<p className="pg-address-box">Asha Verma<br />12 Park Street, Kolkata 700003<br />+91 90000 00000</p>
												<h3>Payment</h3>
												<label className="pg-method"><input type="radio" name="pg-method" checked={method === 'card'} onChange={() => setMethod('card')} />Credit or debit card</label>
												<label className="pg-method"><input type="radio" name="pg-method" checked={method === 'cod'} onChange={() => setMethod('cod')} />Cash on Delivery (COD)</label>
												{method === 'card' && <p className="pg-warn">This demo follows a COD order. Please choose Cash on Delivery.</p>}
												<button type="button" className="pg-button" disabled={method !== 'cod'} onClick={placeOrder}>Complete order</button>
											</div>
											<aside>
												<div className="pg-row">
													<img className="pg-thumb" src={product.photo} alt="" />
													<span>{product.name}<small>Quantity: 1</small></span>
													<b>{rupees(product.price)}</b>
												</div>
												<p className="pg-line"><span>Subtotal</span><b>{rupees(product.price)}</b></p>
												<p className="pg-line"><span>COD charge</span><b>{rupees(COD_CHARGE)}</b></p>
												<p className="pg-line is-total"><span>Total</span><b>{rupees(codTotal)}</b></p>
											</aside>
										</div>
									)}

									{screen === 'thanks' && (
										<div className="pg-narrow">
											<div className="pg-thanks">
												<Tick />
												<div>
													<p>Order #{current.no}</p>
													<h3>Thank you, Asha!</h3>
												</div>
											</div>
											<p className="pg-sub">Your order is confirmed as Cash on Delivery: {rupees(current.amount)}.</p>
											<div className="pg-offer">
														<img src="/escrosafe-logo.png" alt="EscroSafe" />
														<strong>Pay online now and save {rupees(codTotal - payNow)}</strong>
														<p>Your money is protected. The seller is paid only once your order reaches you.</p>
														<button type="button" className="pg-button" onClick={() => setScreen('pay')}>Pay via EscroSafe Secure UPI</button>
														<small>Prefer cash? No action needed. Your order stays Cash on Delivery.</small>
													</div>
										</div>
									)}

									{(screen === 'pay' || screen === 'paying') && (
										<div className="pg-checkout">
											<div className="pg-card">
												<div className="pg-card-head">
													<span><img src="/escrosafe-logo.png" alt="EscroSafe" /><strong>New order received</strong></span>
													<strong>{rupees(payNow)}</strong>
												</div>
												<dl>
													<div><dt>Merchant</dt><dd>Your Store</dd></div>
													<div><dt>Order ID</dt><dd>#{current.no}</dd></div>
													<div><dt>Customer</dt><dd>{current.buyer}</dd></div>
													<div><dt>Phone</dt><dd>90000 00000</dd></div>
													<div className="is-wide"><dt>Delivery</dt><dd>12 Park Street, Kolkata 700003, India</dd></div>
												</dl>
												<p>If any detail is incorrect, do not proceed with payment.</p>
											</div>

											<div className="pg-card pg-pay">
												<span className="pg-pay-title">Complete your payment</span>
												<div className={`pg-qr-card${screen === 'paying' ? ' is-scanning' : ''}`}>
													<p>Scan with any UPI app to pay</p>
													<SampleQr />
													<small>Sample QR code. It cannot be scanned.</small>
												</div>
												<button type="button" className="pg-button" disabled={screen === 'paying'} onClick={() => setScreen('paying')}>
													{screen === 'paying' ? <><i className="pg-spinner" />Confirming payment</> : 'Complete sample payment'}
												</button>
											</div>
										</div>
									)}

									{screen === 'paid' && (
										<div className="pg-success" role="status">
											<Tick />
											<h3>Payment successful</h3>
											<p>Your payment of {rupees(current.amount)} for order #{current.no} has been received.</p>
											<p className="pg-sub">The money is held securely until your order reaches you.</p>
										</div>
									)}
								</div>
							</div>
														</section>
					)}

					{view !== 'buy' && current && (
						<section className="pg-window" aria-label="Your dashboard">
							<nav className="pg-side" aria-label="Dashboard menu">
								<img src="/escrosafe-logo.png" alt="" />
								{nav.map(([id, label, enabled]) => (
									<button type="button" key={id} disabled={!enabled} className={`${view === id ? 'is-active' : ''}${nextPage === id ? ' is-next' : ''}`} onClick={() => {
										if (id === 'track' && current.stage === 0) change({ stage: 1 })
										setView(id)
									}}>
										{label}
										{nextPage === id && view !== id && <svg className="pg-pointer" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3v16l4.2-4 2.8 6.2 3-1.4-2.8-6h5.8z" /></svg>}
									</button>
								))}
							</nav>

							<div className="pg-page" key={view}>
								{view === 'orders' && (
									<>
										<h2>Prepaid order overview</h2>
										{table}
									</>
								)}

								{view === 'upload' && (
									<>
										<h2>Upload shipping label</h2>
										<p className="pg-sub">Order #{current.no} &middot; {current.buyer} &middot; {rupees(current.amount)}</p>
										<div className={`pg-upload is-${upload}`}>
											<div className="pg-label" aria-hidden="true">
												<div className="pg-label-top"><b>{COURIER}</b><span>PREPAID</span></div>
												<small>SHIP TO</small>
												<p><strong>{current.buyer}</strong><br />12 Park Street, Kolkata 700003</p>
												<small>FROM</small>
												<p>Your Store</p>
												<i />
												<p className="pg-label-awb">AWB {awbFor(current.no)}</p>
											</div>
											<div className="pg-upload-side">
												<div className="pg-file">
													<span>PDF</span>
													<div><strong>label-{current.no}.pdf</strong><small>Sample courier label, 86 KB</small></div>
												</div>
												{upload === 'idle' ? (
													<p className="pg-sub">Download the label from your courier and upload it here. The details are read from it, so you type nothing.</p>
												) : (
													<dl className="pg-found" role="status">
														{[['Courier', COURIER], ['AWB number', awbFor(current.no)], ['Order ID', `#${current.no}`]].map(([name, value]) => (
															<div key={name}><dt>{name}</dt><dd>{value}</dd></div>
														))}
													</dl>
												)}
												{upload === 'idle' && <button type="button" className="pg-button" onClick={() => setUpload('reading')}>Upload label</button>}
												{upload === 'reading' && <p className="pg-reading">Reading the label…</p>}
												{upload === 'accepted' && <div className="pg-accepted" role="status"><Tick /><strong>Label accepted</strong></div>}
											</div>
										</div>
									</>
								)}

								{view === 'track' && (
									<>
										<h2>Track order #{current.no}</h2>
										<p className="pg-sub">{current.courier} &middot; AWB {current.awb}</p>
										<ol className="pg-stops" style={{ '--at': Math.max(0, current.stage - 1) / (STOPS.length - 1) }}>
											{STOPS.map(([title, detail, icon], index) => {
												const lost = current.outcome === 'refunded' && index === STOPS.length - 1
												return (
												<li key={title} className={lost ? 'is-lost' : index + 1 < current.stage || delivered ? 'is-done' : index + 1 === current.stage ? 'is-now' : ''}>
													<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d={lost ? 'M6 6l12 12M18 6L6 18' : icon} /></svg></span>
													<strong>{lost ? 'Not received' : title}</strong>
													<small>{lost ? 'Customer did not get the parcel' : detail}</small>
												</li>
											)
											})}
										</ol>
										{delivered && !closed && (
											<div className="pg-ends">
												<button type="button" className="pg-button" onClick={() => { change({ outcome: 'released' }); setView('orders') }}>
													Yes, release my payout
												</button>
												<button type="button" className="pg-button is-secondary" onClick={() => { change({ outcome: 'refunded' }); setView('orders') }}>
													No, it was not received
												</button>
											</div>
										)}
										{delivered && !closed && <p className="pg-sub">Payout is released 12 hours after delivery. The demo skips the wait.</p>}
									</>
								)}
							</div>
						</section>
					)}
				</div>

				{closed && (
					<div className="pg-finish">
						<button type="button" className="pg-button" onClick={restart}>Run the demo again</button>
						<Link to="/register">Get started with your own store</Link>
					</div>
				)}
			</main>
		</div>
	)
}

function Tick() {
	return <svg className="pg-tick" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" /><path d="M14 25l7 7 14-15" /></svg>
}

export default Playground
