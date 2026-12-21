import { useState } from 'react'

// One animated box for the merchant landing hero: what EscroSafe does with a COD order (about 32 seconds).
const SCENE_MS = 5500
// The checkout and upload demos are longer. Their CSS keyframes (mfs-demo-*, mfs-up-*) are timed as percentages of this.
const DEMO_MS = 7000
const SHIP_MS = 8500
// Where the demo's second page starts, for a visitor who clicks through instead of watching.
const NEXT_PAGE_MS = 3200

const scenes = [
	{ id: 'cod', tab: 'COD today', title: 'With COD, a refused parcel costs you.', text: 'You ship, the customer refuses it, and you pay shipping both ways without making a sale.', badge: 'Refused at the door' },
	{ id: 'offer', tab: 'COD chosen', title: 'Your COD checkout stays the same.', text: "After a customer places a COD order, the thank you page invites them to pay by EscroSafe Secure UPI. If they don't, it stays COD.", badge: "Your customer's checkout" },
	{ id: 'pay', tab: 'They pay', title: 'Paid before you ship.', text: 'Your customer pays by Secure UPI. An RBI-regulated payment aggregator holds the money safely until delivery.', badge: 'Order paid' },
	{ id: 'ship', tab: 'You ship', title: 'Upload the label. We track it.', text: "Upload your shipping label PDF and send the parcel. We track it, and once it's delivered your payout process starts.", badge: 'Upload and tracking' },
	{ id: 'paid', tab: 'You get paid', title: 'Delivered? The money is yours.', text: '12 hours after delivery we release your payout, and it reaches your bank the next working day.', badge: 'Delivery confirmed' },
]

// Checkout, then the order page. A drawn pointer clicks through it; a visitor can click too.
// Offer wording is the same as the box our Shopify app adds to the order (thank you) page.
function OfferDemo({ onNextPage, onPay }) {
	return (
		<div className="mfs-demo">
			<div className="mfs-page mfs-page-checkout">
				<p className="mfs-page-title"><strong>Checkout</strong><span>&#8377;1,398</span></p>
				<button type="button" className="mfs-option is-online" tabIndex={-1}><i />Credit/Debit card</button>
				<button type="button" className="mfs-option is-chosen" onClick={onNextPage}><i />Cash on Delivery (COD)</button>
				<button type="button" className="mfs-place" onClick={onNextPage}>Place order</button>
			</div>
			<div className="mfs-page mfs-page-order">
				<div className="mfs-thanks">
					<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M7.5 12.5l3 3 6-6.5" /></svg>
					<p><strong>Thank you for your order!</strong><span>Order #1010 &middot; Cash on Delivery &middot; &#8377;1,398</span></p>
				</div>
				<div className="mfs-offer">
					<strong>Pay online now and save &#8377;99</strong>
					<p>Your money is protected by EscroSafe. Pay securely with any UPI app.</p>
					<button type="button" className="mfs-offer-btn" onClick={onPay}>Pay via EscroSafe Secure UPI</button>
					<small>Prefer cash? Do nothing. Your order stays COD.</small>
				</div>
			</div>
			<svg className="mfs-cursor" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="3" r="7" /><path d="M5 3v16l4.2-4 2.8 6.2 3-1.4-2.8-6h5.8z" /></svg>
		</div>
	)
}

// Upload and details read from the PDF; the scene then changes to the parcel travelling to the customer. The label is a made-up miniature: never put a real one here.
function ShipDemo() {
	return (
		<div className="mfs-up">
			<div className="mfs-up-drop">
				<div className="mfs-up-label">
					<b>Shiprocket</b>
					<p><strong>Ship To</strong>Priya Sharma<br />Pune 411001</p>
					<p className="mfs-up-awb">Blue Dart Air<strong>AWB 90000012345</strong><i /></p>
					<p><strong>Order #1010</strong>PREPAID &#8377;1,299</p>
				</div>
			</div>
			<div className="mfs-up-info">
				<p className="mfs-up-file">label.pdf uploaded</p>
				<span className="mfs-up-bar"><i /></span>
				<dl>
					<div><dt>Courier</dt><dd>Blue Dart</dd></div>
					<div><dt>AWB</dt><dd>90000012345</dd></div>
					<div><dt>Order</dt><dd>#1010</dd></div>
				</dl>
			</div>
		</div>
	)
}

const icons = {
	store: <path d="M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 01-6 0 3 3 0 01-6 0 3 3 0 01-6 0zM10 20v-5h4v5" />,
	safe: <path d="M12 3 5 6v5.5c0 4.3 2.9 7.6 7 9.5 4.1-1.9 7-5.2 7-9.5V6zM9 11h6v5H9zM10.2 11V9.5a1.8 1.8 0 013.6 0V11" />,
	unlocked: <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 016.7-1.4M12 14.5v2" />,
	customer: <path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20c0-3.6 3.4-6 7.5-6s7.5 2.4 7.5 6" />,
}

function Node({ icon, label, active }) {
	return (
		<div className={`mfs-node${active ? ' is-active' : ''}`}>
			<span><svg viewBox="0 0 24 24" aria-hidden="true">{icons[icon]}</svg></span>
			<strong>{label}</strong>
		</div>
	)
}

function MerchantFlowDiagram() {
	const [step, setStep] = useState(0)
	const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
	// How far into the checkout demo to start: 0, or NEXT_PAGE_MS after a visitor clicks on the first page.
	const [skip, setSkip] = useState(0)
	const scene = scenes[step]
	const goTo = (index) => {
		setSkip(0)
		setStep(index)
	}

	return (
		<div className={`mfs is-${scene.id}${playing ? '' : ' is-paused'}`} style={{ '--skip': `-${skip}ms` }}>
			<div className="mfs-head">
				<span>How it works for you</span>
				<button type="button" onClick={() => setPlaying((value) => !value)}>
					<svg viewBox="0 0 12 12" aria-hidden="true"><path d={playing ? 'M2 1h3v10H2zM7 1h3v10H7z' : 'M2 1l9 5-9 5z'} /></svg>
					{playing ? 'Pause' : 'Play'}
				</button>
			</div>

			<div className="mfs-stage" aria-hidden={scene.id !== 'offer'}>
				<span className="mfs-badge" key={step}>{scene.badge}</span>
				{scene.id === 'offer' && <OfferDemo key={skip} onNextPage={() => setSkip(NEXT_PAGE_MS)} onPay={() => goTo(step + 1)} />}
				{scene.id === 'ship' && <ShipDemo />}
				<div className="mfs-money">&#8377;1,299</div>
				<div className="mfs-nodes">
					<Node icon="store" label="Your store" active={scene.id === 'ship' || scene.id === 'paid'} />
					<Node icon={scene.id === 'cod' ? 'unlocked' : 'safe'} label={scene.id === 'cod' ? 'No security' : 'Held safely'} active={scene.id === 'pay' || scene.id === 'ship'} />
					<Node icon="customer" label="Customer" active={scene.id === 'cod' || scene.id === 'pay'} />
				</div>
				<div className="mfs-road">
					<ol className="mfs-stops" key={scene.id}>
						<li>Dispatched</li>
						<li>In transit</li>
						<li>{scene.id === 'cod' ? 'Refused' : 'Delivered'}</li>
					</ol>
					<i className="mfs-arrow is-left" />
					<i className="mfs-arrow is-right" />
					<svg className="mfs-parcel" viewBox="0 0 32 32" key={step}>
						<path d="M4 10l12 6v13L4 23z" fill="#c8894a" />
						<path d="M16 16l12-6v13l-12 6z" fill="#a96f36" />
						<path d="M4 10l12-6 12 6-12 6z" fill="#e3ab6c" />
						<path d="M8.6 7.7l2.8-1.4 12 6v5.7l-2.8 1.4v-5.7z" fill="#f8e7cc" />
					</svg>
				</div>
			</div>

			<div className="mfs-caption" key={step}>
				<h3>{scene.title}</h3>
				<p>{scene.text}</p>
			</div>

			<div className="mfs-tabs">
				{scenes.map((item, index) => (
					<button type="button" key={item.tab} className={`${index === step ? 'is-current' : ''}${index < step ? ' is-done' : ''}`} aria-current={index === step ? 'step' : undefined} onClick={() => goTo(index)}>
						{/* The bar is the timer: pausing it also holds the next scene, and play resumes from the same point. */}
						<i><b key={index === step ? skip : 0} style={{ animationDuration: `${item.id === 'offer' ? DEMO_MS : item.id === 'ship' ? SHIP_MS : SCENE_MS}ms`, animationDelay: index === step ? `-${skip}ms` : undefined }} onAnimationEnd={index === step ? () => goTo((index + 1) % scenes.length) : undefined} /></i>
						{item.tab}
					</button>
				))}
			</div>
		</div>
	)
}

export default MerchantFlowDiagram
