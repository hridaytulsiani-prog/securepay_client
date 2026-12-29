import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import MerchantNav from '../components/MerchantNav'
import BookCallModal from '../components/BookCallModal'
import './HowItWorks.css'

// Keep the MP4 and poster in public/ so they are served as static assets.
const VIDEO_SRC = '/escrosafe-buyer-journey.mp4'
const VIDEO_POSTER = '/escrosafe-buyer-journey.jpg'

// `at` is the second in the video where each step starts.
const steps = [
	{ at: 0, title: 'Your customer checks out as usual', detail: 'They choose Cash on Delivery and place the order. Your checkout stays the way it is.' },
	{ at: 4, title: 'EscroSafe offers a protected way to pay', detail: 'On the order confirmation page they see how their money is protected, and what they save on the COD fee.' },
	{ at: 13.5, title: 'They confirm their order details', detail: 'Merchant, order ID, name, phone and delivery address are shown before any payment is made.' },
	{ at: 17, title: 'They pay with any UPI app', detail: 'A quick scan, and the order is marked paid once the payment is verified.' },
]

const afterPayment = [
	{ title: 'Money held safely', detail: 'It stays with an RBI-regulated payment aggregator while you ship the order.' },
	{ title: 'Shipment tracked', detail: 'We independently track the shipment with the courier to make sure it reaches your customer.' },
	{ title: 'You get paid', detail: '12 hours after delivery is confirmed, your payout is released for settlement to your bank.' },
	{ title: 'Buyer stays covered', detail: 'Not received? Full refund. Our support team helps with any post-delivery issue.' },
]

const timeLabel = (seconds) => `0:${String(Math.floor(seconds)).padStart(2, '0')}`

function HowItWorks() {
	const videoRef = useRef(null)
	const [activeStep, setActiveStep] = useState(0)
	const [bookCallOpen, setBookCallOpen] = useState(false)

	useEffect(() => {
		const previousTitle = document.title
		document.title = 'How it works | EscroSafe'
		return () => { document.title = previousTitle }
	}, [])

	const playFrom = (seconds) => {
		const video = videoRef.current
		if (!video) return
		video.currentTime = seconds
		video.play().catch(() => {})
		video.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
	}

	const syncStep = () => {
		const now = videoRef.current.currentTime
		setActiveStep(steps.reduce((current, step, index) => (now >= step.at ? index : current), 0))
	}

	return (
		<div className="landing-page">
			<MerchantNav />

			<main>
				<section className="hiw-hero">
					<p className="landing-section-kicker">The buyer&apos;s side</p>
					<h1>See what your customer sees.</h1>
					<p>From a Cash on Delivery order to a protected UPI payment, in about 20 seconds.</p>
				</section>

				<figure className="hiw-video">
					<video ref={videoRef} controls muted playsInline preload="metadata" poster={VIDEO_POSTER} onTimeUpdate={syncStep}>
						<source src={VIDEO_SRC} type="video/mp4" />
						Your browser cannot play this video. <a href={VIDEO_SRC}>Download it</a> instead.
					</video>
					<figcaption>Recorded on a demo store with a test checkout. No real payment is made.</figcaption>
				</figure>

				<ol className="hiw-steps" aria-label="Steps shown in the video">
					{steps.map((step, index) => (
						<li key={step.title}>
							<button type="button" className={index === activeStep ? 'is-active' : ''} aria-current={index === activeStep ? 'step' : undefined} onClick={() => playFrom(step.at)}>
								<span className="hiw-time">{timeLabel(step.at)}</span>
								<strong>{step.title}</strong>
								<span>{step.detail}</span>
							</button>
						</li>
					))}
				</ol>

				<section className="landing-section hiw-after" aria-labelledby="hiw-after-heading">
					<p className="landing-section-kicker">After the payment</p>
					<h2 id="hiw-after-heading">Your money moves when your order does.</h2>
					<ul>
						{afterPayment.map((item) => (
							<li key={item.title}><strong>{item.title}</strong><p>{item.detail}</p></li>
						))}
					</ul>
				</section>

				<section className="landing-section hiw-cta" aria-labelledby="hiw-cta-heading">
					<h2 id="hiw-cta-heading">The peace of mind of COD. <span>At the price of UPI.</span></h2>
					<p>Offer it on your COD orders, and see how it works for your store.</p>
					<div>
						<Link className="hiw-button is-solid" to="/register">Get started</Link>
						<button type="button" className="hiw-button" onClick={() => setBookCallOpen(true)}>Book a call</button>
						<Link className="hiw-button" to="/playground">Try the demo</Link>
					</div>
				</section>
			</main>

			<footer className="landing-footer">
				<p>&copy; {new Date().getFullYear()} EscroSafe. All rights reserved.</p>
				<Link to="/terms">Terms and Conditions</Link>
			</footer>
			<BookCallModal open={bookCallOpen} onClose={() => setBookCallOpen(false)} />
		</div>
	)
}

export default HowItWorks
