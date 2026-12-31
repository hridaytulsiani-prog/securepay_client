import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { API_BASE_URL } from '../api/client'
import { resetAnalyticsChoice } from '../ga'
import MerchantNav from '../components/MerchantNav'
import BookCallModal from '../components/BookCallModal'
import TermsModal from '../components/TermsModal'
import MerchantFlowDiagram from '../components/MerchantFlowDiagram'
import blueDartLogo from '../assets/couriers/blue-dart-landing.png'
import delhiveryLogo from '../assets/couriers/delhivery-landing.png'
import dtdcLogo from '../assets/couriers/dtdc-landing.png'
import ekartLogo from '../assets/couriers/ekart-landing.png'
import shadowfaxLogo from '../assets/couriers/shadowfax-landing.png'
import sequelLogo from '../assets/couriers/sequel-landing.png'
import shiprocketLogo from '../assets/couriers/shiprocket-landing.png'
import xpressbeesLogo from '../assets/couriers/xpressbees-landing.png'

const outcomeItems = [
	{
		label: 'Fewer',
		detail: 'RTOs',
		tone: 'orange',
		icon: (
			<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M27 15c0-6-4.500-9.500-10-9.500h-6V1L2 8.500 11 16v-4.500h6c2.800 0 4.500 1.600 4.500 3.500z" fill="#d86d35" /><path d="M9 20.500l8 4v7l-8-4z" fill="#c8894a" /><path d="M17 24.500l8-4v7l-8 4z" fill="#a96f36" /><path d="M9 20.500l8-4 8 4-8 4z" fill="#e3ab6c" /></svg>
		),
	},
	{
		label: 'Payment secured',
		detail: 'upfront',
		wrap: true,
		tone: 'blue',
		icon: (
			<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 5 7.5v8C5 22 9.5 26.8 16 29z" fill="#5a9fc0" /><path d="M16 3l11 4.5v8C27 22 22.5 26.8 16 29z" fill="#3d7f9f" /><path d="m10.5 15.5 4 4 7-7.5-2.2-2-4.8 5.2-1.9-1.8z" fill="#fff" /></svg>
		),
	},
	{
		label: 'Lower',
		detail: 'COD costs',
		tone: 'gold',
		icon: (
			<svg viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="17.5" cy="17" rx="12" ry="12.5" fill="#b98420" /><circle cx="15" cy="16" r="12.5" fill="#eab84e" /><circle cx="15" cy="16" r="9.5" fill="#f6d27f" /><path d="M10.5 10h9v2h-2.7c.4.5.7 1.1.8 1.8h1.9v2h-1.9c-.4 2-2 3.2-4.2 3.4l4.4 4.3h-2.8L10.5 19v-1.7h2.2c1.4 0 2.4-.5 2.7-1.5h-4.9v-2h4.9c-.3-1.1-1.3-1.8-2.7-1.8h-2.2z" fill="#7a5410" /></svg>
		),
	},
	{
		label: 'Less working',
		detail: 'capital tied up',
		wrap: true,
		tone: 'green',
		icon: (
			<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 9l17-5.5 2.5 7.5z" fill="#8fcfae" /><rect x="3" y="9" width="24" height="19" rx="3" fill="#2f8a65" /><path d="M27 9H6a3 3 0 0 0 0 5h21z" fill="#236b4e" /><rect x="19" y="16" width="11" height="8" rx="2.5" fill="#57b08a" /><circle cx="23.5" cy="20" r="1.8" fill="#fff" /></svg>
		),
	},
]

const courierPartners = [
	{ key: 'blue_dart', label: 'Blue Dart', logo: blueDartLogo },
	{ key: 'xpressbees', label: 'Xpressbees', logo: xpressbeesLogo },
	{ key: 'dtdc', label: 'DTDC', logo: dtdcLogo },
	{ key: 'shadowfax', label: 'Shadowfax', logo: shadowfaxLogo },
	{ key: 'ekart', label: 'Ekart', logo: ekartLogo },
	{ key: 'delhivery', label: 'Delhivery', logo: delhiveryLogo },
	{ key: 'shiprocket', label: 'Shiprocket', logo: shiprocketLogo },
	{ key: 'sequel', label: 'Sequel', logo: sequelLogo },
]

const omniwareRoles = [
	{ title: 'Collect prepaid payments by UPI', detail: 'After choosing Cash on Delivery, your buyer can pay upfront using any UPI app. Omniware processes the payment securely, and the order is marked paid only after it is verified, so you can pack and ship with confidence.' },
	{ title: 'Your order money is held safely', detail: 'While you ship the order, the money stays with the payment aggregator. Your buyer knows the payment is protected until delivery, and you know it has already been paid.' },
	{ title: 'Get settled to your bank', detail: '12 hours after delivery is confirmed, your payout is released for settlement. Omniware sends it on the next working day to your bank account, so your money reaches you without manual follow-ups.' },
	{ title: 'Verified refunds, with your say', detail: 'When a buyer asks for a refund, EscroSafe first reviews and verifies the request. If your input is needed, we pass it on to you with the details. You also have the option to challenge it, and a challenged request goes through a closer security check before a decision is made.' },
]

const SUPPORT_EMAIL = 'partnerships@escrosafe.com'

function LandingPage() {
	const [bookCallOpen, setBookCallOpen] = useState(false)
	const [termsOpen, setTermsOpen] = useState(false)
	const closeTerms = useCallback(() => setTermsOpen(false), [])
	const [helpForm, setHelpForm] = useState({ name: '', email: '', message: '', website: '' })
	const [helpStatus, setHelpStatus] = useState({ state: 'idle', text: '' })
	const updateHelp = (field) => (event) => setHelpForm((current) => ({ ...current, [field]: event.target.value }))

	// Arriving from another page with /#contact: scroll to that section once it exists.
	useEffect(() => {
		const id = window.location.hash.slice(1)
		if (!id) return undefined
		// Short wait so images above have taken their space; jump directly, not smooth-scroll.
		const timer = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'instant' }), 300)
		return () => window.clearTimeout(timer)
	}, [])

	// After a successful send, keep the confirmation for 10 seconds, then empty the form and bring the button back
	// (same behaviour as the customer page), so another question can be sent.
	useEffect(() => {
		if (helpStatus.state !== 'sent') return undefined
		const timer = window.setTimeout(() => {
			setHelpForm({ name: '', email: '', message: '', website: '' })
			setHelpStatus({ state: 'idle', text: '' })
		}, 10000)
		return () => window.clearTimeout(timer)
	}, [helpStatus.state])

	// Sent to the public contact endpoint (POST /adminpanel/contact/) with source "merchant", so it shows up in the
	// admin app under "Merchant queries" instead of the customer "Messages" list.
	const submitHelp = async (event) => {
		event.preventDefault()
		if (helpStatus.state === 'sending' || helpStatus.state === 'sent') return
		setHelpStatus({ state: 'sending', text: '' })
		try {
			const response = await fetch(`${API_BASE_URL}/adminpanel/contact/`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					name: helpForm.name.trim(),
					email: helpForm.email.trim(),
					message: helpForm.message.trim(),
					source: 'merchant',
					website: helpForm.website,
				}),
			})
			const data = await response.json().catch(() => null)
			if (!response.ok) throw new Error((data && data.error) || 'Could not send your message. Please try again.')
			setHelpStatus({ state: 'sent', text: 'Thanks! Your message has been sent. We will get back to you within one working day.' })
		} catch (error) {
			setHelpStatus({ state: 'error', text: error.message || 'Could not send your message. Please try again.' })
		}
	}

	return (
		<div className="landing-page">
			<MerchantNav />

			<main>
				<section className="landing-hero">
					<div className="landing-copy">
						<p className="landing-kicker">For your COD orders</p>
						<h1>
							<span>Your customers get the</span>{' '}
							<span>confidence of COD. You</span>{' '}
							<span>get the economics of prepaid.</span>
						</h1>
						<p className="landing-description">
							<span>After a customer chooses COD, EscroSafe offers them a protected way to</span>{' '}
							<span>pay online, reducing RTOs, COD costs, and cash tied up in failed deliveries.</span>
						</p>
						<div className="landing-hero-actions">
							<Link className="landing-primary-button" to="/register"><svg className="landing-btn-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="8" cy="6.5" r="3" /><path d="M2.5 16.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" /><path d="M16 6v5M13.5 8.5h5" /></svg>Get started</Link>
							<p className="landing-hero-question">
								Have a question?{' '}
								<button type="button" onClick={() => setBookCallOpen(true)}>Schedule a call with our team</button>
							</p>
						</div>
						<div className="landing-outcome-row" aria-label="EscroSafe prepaid order outcomes">
							{outcomeItems.map((item) => (
								<div className={`landing-outcome-item is-${item.tone}`} key={item.detail}>
									<span className="landing-outcome-icon">{item.icon}</span>
									<span className={`landing-outcome-text${item.wrap ? ' is-wrapped' : ''}`}>
										{item.wrap ? <><span>{item.label}</span><span>{item.detail}</span></> : `${item.label} ${item.detail}`}
									</span>
								</div>
							))}
						</div>
					</div>

					<div className="landing-workspace-visual landing-merchant-flow" aria-label="How EscroSafe works for merchants">
						<MerchantFlowDiagram />
					</div>
				</section>

				<section className="landing-partner-band" aria-label="EscroSafe delivery partners">
					<div className="landing-partner-copy">
						<span>Built around your existing delivery flow</span>
						<strong>
							<span>One prepaid flow across</span>{' '}
							<span>the couriers you already use.</span>
						</strong>
					</div>
					<div className="landing-partner-connect" aria-hidden="true">
						<svg viewBox="0 0 32 32">
							<circle cx="9" cy="16" r="3" />
							<circle cx="23" cy="8" r="3" />
							<circle cx="23" cy="24" r="3" />
							<path d="m11.7 14.6 8.6-5.2" />
							<path d="m11.7 17.4 8.6 5.2" />
						</svg>
					</div>
					<div className="landing-partner-logos">
						{courierPartners.map((courier) => (
							<span className={`landing-courier-logo logo-${courier.key}`} key={courier.key}>
								<img src={courier.logo} alt={`${courier.label} logo`} />
							</span>
						))}
					</div>
				</section>

				{/* <section className="landing-proof-strip" aria-label="EscroSafe merchant benefits">
					<div><span>Prepaid confidence</span><strong>Sell beyond COD</strong></div>
					<div><span>Buyer seriousness</span><strong>Filter casual orders</strong></div>
					<div><span>Fulfilment focus</span><strong>Ship with confidence</strong></div>
					<div><span>Merchant control</span><strong>One clear view</strong></div>
				</section> */}

				<section className="landing-section landing-omniware-section" aria-labelledby="omniware-heading">
					<div className="landing-section-copy">
						<p className="landing-section-kicker">Our payment aggregator</p>
						<h2 id="omniware-heading"><span>Payments Powered by</span> <span>Omniware Technologies.</span></h2>
						<p>EscroSafe works with Omniware Technologies, an RBI-regulated payment aggregator, to move money on every prepaid order. EscroSafe tracks the order, Omniware handles the payment.</p>
					</div>
					<div className="landing-flow-grid">
						{omniwareRoles.map((role, index) => (
							<div key={role.title}>
								<span>{String(index + 1).padStart(2, '0')}</span>
								<strong>{role.title}</strong>
								<p>{role.detail}</p>
							</div>
						))}
					</div>
				</section>

				<section className="landing-section landing-flow-section">
					<div className="landing-section-copy">
						<p className="landing-section-kicker">Why merchants use EscroSafe</p>
						<h2>
							<span>Make prepaid orders</span>{' '}
							<span>feel safer for both sides.</span>
						</h2>
						<p>EscroSafe gives merchants a trust layer for prepaid checkout: buyers commit upfront, merchants fulfill with confidence, and teams get a clearer view of every paid order.</p>
					</div>
					<div className="landing-flow-grid">
						<div><span>01</span><strong>Encourage prepaid orders</strong><p>Give serious buyers a protected prepaid flow instead of depending only on COD.</p></div>
						<div><span>02</span><strong>Reduce unserious buyers</strong><p>Use prepaid commitment and delivery visibility to lower fake orders, refusals, and avoidable follow-ups.</p></div>
						<div><span>03</span><strong>Reduce wasted shipping</strong><p>Focus fulfilment effort on paid buyers with clearer shipment visibility from order to delivery.</p></div>
					</div>
				</section>

				<section className="landing-section landing-call-section" id="book-call" aria-labelledby="call-heading">
					<div className="landing-call-intro">
						<p className="landing-section-kicker">One-to-one walkthrough</p>
						<h2 id="call-heading"><span>Talk to us</span> <span>before you start.</span></h2>
						<p className="landing-call-lede">Have questions about EscroSafe on your COD orders? Get clear answers from our team.</p>
						<button type="button" onClick={() => setBookCallOpen(true)}><svg className="landing-btn-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12.5" rx="2" /><path d="M3 8.5h14M7 3v3M13 3v3" /></svg> Book a call</button>
					</div>
					<ol className="landing-call-steps">
						<li><svg className="call-art is-pick" viewBox="0 0 120 80" aria-hidden="true"><rect x="22" y="8" width="76" height="66" rx="6" className="paper" /><path d="M22 26h76M40 4v10M80 4v10" className="line" /><g className="dots"><circle cx="36" cy="40" r="4" /><circle cx="52" cy="40" r="4" /><circle cx="68" cy="40" r="4" /><circle cx="84" cy="40" r="4" /><circle cx="36" cy="59" r="4" /><circle cx="52" cy="59" r="4" /><circle cx="84" cy="59" r="4" /></g><circle cx="68" cy="59" r="8" className="pick" /></svg><strong>Pick a time</strong><p>Choose a date and time that suits you.</p></li>
						<li><svg className="call-art is-mail" viewBox="0 0 120 80" aria-hidden="true"><g className="mail"><rect x="24" y="18" width="72" height="50" rx="6" className="paper" /><path d="M26 22l34 25 34-25" className="line" /></g><g className="tick"><circle cx="94" cy="20" r="13" /><path d="M88 20l4 4 8-8" /></g></svg><strong>We confirm</strong><p>You get the confirmation by email.</p></li>
						<li><svg className="call-art is-talk" viewBox="0 0 120 80" aria-hidden="true"><rect x="4" y="4" width="112" height="72" rx="6" className="paper" /><rect x="10" y="10" width="72" height="47" rx="3" className="screen" /><path d="M17 20h34M17 28h56M17 35h46" className="share" /><rect x="17" y="42" width="26" height="9" rx="2" className="share-btn" /><g className="tile is-one"><rect x="86" y="10" width="24" height="22" rx="3" /><circle cx="98" cy="18" r="4" /><path d="M90 30c1-8 15-8 16 0" /></g><g className="tile is-two"><rect x="86" y="35" width="24" height="22" rx="3" /><circle cx="98" cy="43" r="4" /><path d="M90 55c1-8 15-8 16 0" /></g><circle cx="46" cy="67" r="5" className="ctl" /><circle cx="60" cy="67" r="5" className="ctl" /><circle cx="74" cy="67" r="5" className="end" /><path d="M46 65v3M44 68c1 2 3 2 4 0M57 65.500h4v3h-4zM61 67l2-1.500v3z M71.500 68c1.500-2 3.500-2 5 0" className="ctl-mark" /></svg><strong>We walk you through</strong><p>See how it works for your store.</p></li>
					</ol>
				</section>

				<section className="landing-section landing-help-section" id="contact">
					<div className="landing-section-copy landing-help-intro">
						<p className="landing-section-kicker">Still have a question?</p>
						<h2>Ask us anything.</h2>
						<p className="landing-help-lede">
							<span>Not a merchant yet, or stuck somewhere? Send us a message and a real person</span>{' '}
							<span>will get back to you.</span>
						</p>
						<ul className="landing-help-cards">
							<li>
								<span className="landing-help-icon is-blue"><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="7" width="26" height="19" rx="3" fill="#5a9fc0" /><path d="M3 24l10-9h6l10 9a3 3 0 01-3 2H6a3 3 0 01-3-2z" fill="#3d7f9f" /><path d="M3.500 8.500a3 3 0 012.5-1.500h20a3 3 0 012.5 1.500L16 19z" fill="#8cc3da" /></svg></span>
								<div><strong>Email us</strong><a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></div>
							</li>
							<li>
								<span className="landing-help-icon is-amber"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="17" cy="17" r="13" fill="#b98420" /><circle cx="15.500" cy="16" r="13" fill="#eab84e" /><circle cx="15.500" cy="16" r="9.500" fill="#fdf1d3" /><path d="M14.300 9h2.4v6.500l4.5 2.700-1.2 2-5.700-3.400z" fill="#7a5410" /></svg></span>
								<div><strong>We reply quickly</strong><span>Expect an answer within one working day.</span></div>
							</li>
							<li>
								<span className="landing-help-icon is-green"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 4h18a4 4 0 014 4v12a4 4 0 01-4 4H14l-8 6v-6.300A4 4 0 013 20V8a4 4 0 014-4z" fill="#2f8a65" /><path d="M29 14v6a4 4 0 01-4 4H14l-8 6v-6.300c6 .8 19-1 23-9.700z" fill="#236b4e" /><path d="M11.800 11.500c.3-2.4 2-3.7 4.300-3.7 2.500 0 4.300 1.5 4.3 3.700 0 1.8-1 2.6-2 3.300-.8.6-1.100 1-1.100 2h-2.600c0-1.800.7-2.6 1.700-3.3.8-.6 1.3-1 1.300-1.9 0-.9-.7-1.5-1.7-1.5-1 0-1.6.6-1.800 1.700z" fill="#fff" /><circle cx="16" cy="19.500" r="1.7" fill="#fff" /></svg></span>
								<div><strong>New to EscroSafe?</strong><span>Ask how it works and how to get started.</span></div>
							</li>
						</ul>
					</div>

					<form className="landing-help-form" onSubmit={submitHelp}>
						<label>Your name
							<input type="text" required maxLength={120} value={helpForm.name} onChange={updateHelp('name')} placeholder="Full name" autoComplete="name" />
						</label>
						<label>Email
							<input type="email" required value={helpForm.email} onChange={updateHelp('email')} placeholder="you@example.com" autoComplete="email" />
						</label>
						<label className="is-wide">Your message
							<textarea required rows={5} maxLength={1900} value={helpForm.message} onChange={updateHelp('message')} placeholder="How can we help?" />
						</label>
						<input className="landing-help-hp" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={helpForm.website} onChange={updateHelp('website')} />
						<button type="submit" className="landing-help-send" disabled={helpStatus.state === 'sending' || helpStatus.state === 'sent'}>
							{helpStatus.state === 'sending' ? 'Sending...' : helpStatus.state === 'sent' ? 'Message sent' : 'Send message'}
						</button>
						{helpStatus.text ? <p className={`landing-help-status is-${helpStatus.state}`} role="status">{helpStatus.text}</p> : null}
					</form>
				</section>

			</main>
			<footer className="landing-footer">
				<p>&copy; {new Date().getFullYear()} EscroSafe. All rights reserved.</p>
				<button type="button" onClick={() => setTermsOpen(true)}>Terms and Conditions</button>
				<Link to="/privacy">Privacy Policy</Link>
				{import.meta.env.VITE_GA_ID ? <button type="button" onClick={resetAnalyticsChoice}>Cookie settings</button> : null}
			</footer>
			{termsOpen && <TermsModal onClose={closeTerms} />}
			<BookCallModal open={bookCallOpen} onClose={() => setBookCallOpen(false)} />
		</div>
	)
}

export default LandingPage
