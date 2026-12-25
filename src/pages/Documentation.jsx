import { useEffect } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import MerchantNav from '../components/MerchantNav'
import { isAuthenticated } from '../utils/storage'
import paymentArt from '../assets/partner/payment.svg'
import heldArt from '../assets/partner/held.svg'
import paidArt from '../assets/partner/paid.svg'
import refundArt from '../assets/partner/refund.svg'

const EXTENSION_STORE_URL = import.meta.env.VITE_SECUREPAY_EXTENSION_URL || 'https://chromewebstore.google.com/detail/ceipgcbdcajfpledhnnafgodaajgfkog?utm_source=item-share-cb'

const DOC_PAGES = {
	partnership: {
		kicker: 'How your money moves',
		title: 'EscroSafe Process',
		summary: 'Omniware Technologies, an RBI-regulated payment aggregator, is our payment partner. Here is how money moves on a prepaid order: how it is collected, held, paid out to you and refunded.',
	},
	// API documentation hidden for now: /docs/api redirects to the partnership page.
	// api: {
	// 	kicker: 'For your developers',
	// 	title: 'API Documentation (v1)',
	// 	summary: 'Merchant REST endpoints, request fields and error responses.',
	// },
	'chrome-extension': {
		kicker: 'Save time on labels',
		title: 'Chrome Extension Guide',
		summary: 'Shipping label PDFs you download from your courier dashboard upload to EscroSafe on their own.',
	},
}

// How money moves on a prepaid order, one picture per step.
const PARTNER_STEPS = [
	{
		title: 'Your customer pays by UPI',
		text: 'After choosing Cash on Delivery, your customer can pay upfront with any UPI app. The order is marked paid only after the payment is verified.',
		art: paymentArt,
	},
	{
		title: 'The money is held for that order',
		text: 'While you ship, the payment stays with our payment partner. You know the order is paid, and your customer knows the money is protected until delivery.',
		art: heldArt,
	},
	{
		title: 'You get paid after delivery',
		text: 'Your payout is released 12 hours after delivery is confirmed. It is sent on the next working day to your bank account, with no request or follow-up from you.',
		art: paidArt,
	},
	{
		title: 'Refunds are checked first',
		text: 'EscroSafe reviews and verifies every refund request. If your input is needed, we share the details with you. You can challenge a request, and a challenged one gets a closer check before a decision is made.',
		art: refundArt,
	},
]

function Documentation() {
	const { page } = useParams()
	const [searchParams] = useSearchParams()
	
	const isAuthed = isAuthenticated()

	useEffect(() => {
		window.scrollTo(0, 0)
		const previous = document.title
		if (DOC_PAGES[page]) document.title = `${DOC_PAGES[page].title} | EscroSafe`
		return () => { document.title = previous }
	}, [page])

	if (!DOC_PAGES[page]) {
		// Old links looked like /docs?tab=api
		const oldTab = { api: 'api', extension: 'chrome-extension' }[searchParams.get('tab')]
		return <Navigate to={`/docs/${oldTab || 'partnership'}`} replace />
	}

	return (
		<div className="doc-page">
			<MerchantNav className="doc-topbar" signedIn={isAuthed}>
				<Link className="doc-home" to="/">
					<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9l7-6 7 6M5 7.5V17h10V7.5M8.5 17v-5h3v5" /></svg>
					Back to home
				</Link>
			</MerchantNav>

			<main className="doc-container">
				<div className="doc-heading">
					<span className="doc-kicker">{DOC_PAGES[page].kicker}</span>
					<h1>{DOC_PAGES[page].title}</h1>
					<p>{DOC_PAGES[page].summary}</p>
					{page === 'chrome-extension' && (
						<a href={EXTENSION_STORE_URL} target="_blank" rel="noreferrer" className="extension-download">
							<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 3v10M6 9.5l4 4 4-4M4 17h12" /></svg>
							Download the extension
						</a>
					)}
				</div>

				{/* EscroSafe Process */}
				{page === 'partnership' && (
					<section className="doc-content-section">
						<ol className="partner-steps">
							{PARTNER_STEPS.map((step, index) => (
								<li key={step.title}>
									<div>
										<h3><span className="partner-number">{index + 1}</span>{step.title}</h3>
										<p>{step.text}</p>
									</div>
									<img src={step.art} alt="" />
								</li>
							))}
						</ol>
					</section>
				)}

				{/* API Reference */}
				{page === 'api' && (
					<section className="doc-content-section">
						<div className="endpoint-card">
							<div className="endpoint-header">
								<span className="http-badge post">POST</span>
								<code className="endpoint-path">/v1/orders</code>
								<span className="endpoint-title">Create Order</span>
							</div>
							<div className="endpoint-body">
								<p>Creates a new merchant order in EscroSafe and returns payment checkout credentials.</p>
								<h4>Headers</h4>
								<pre className="code-block">
{`Authorization: Bearer <merchant_api_token>
X-Merchant-Id: <merchant_id>
Content-Type: application/json`}
								</pre>

								<h4>Request Fields</h4>
								<table className="doc-table">
									<thead>
										<tr><th>Field</th><th>Type</th><th>Required</th><th>Description</th></tr>
									</thead>
									<tbody>
										<tr><td><code>merchant_order_id</code></td><td>string</td><td>Yes</td><td>Unique order reference ID from merchant system</td></tr>
										<tr><td><code>amount</code></td><td>integer</td><td>Yes</td><td>Order total in <b>paise</b> (₹100 = 10000)</td></tr>
										<tr><td><code>currency</code></td><td>string</td><td>Yes</td><td>Currently <code>INR</code></td></tr>
										<tr><td><code>customer.name</code></td><td>string</td><td>Yes</td><td>Full customer name</td></tr>
										<tr><td><code>customer.email</code></td><td>string</td><td>Yes</td><td>Customer email address</td></tr>
										<tr><td><code>customer.phone</code></td><td>string</td><td>Yes</td><td>10-digit mobile number</td></tr>
										<tr><td><code>shipping.pincode</code></td><td>string</td><td>Yes</td><td>6-digit delivery postal code</td></tr>
										<tr><td><code>return_url</code></td><td>string</td><td>Yes</td><td>Redirect URL after payment flow completes</td></tr>
										<tr><td><code>cancel_url</code></td><td>string</td><td>Yes</td><td>Redirect URL if payment is cancelled</td></tr>
									</tbody>
								</table>

								<h4>Success Response (201 Created)</h4>
								<div className="code-block-wrapper">
									<pre className="code-block">
{`{
  "order_id": "supi_ord_01K2XYZABC",
  "merchant_id": "46",
  "merchant_order_id": "ORD-2026-000123",
  "status": "CREATED",
  "amount": 149900,
  "currency": "INR",
  "payment_id": "supi_pay_01K2XYZDEF",
  "checkout_token": "chk_tkn_eyJhbGciOi...",
  "checkout_url": "https://checkout.secureupi.com/c/chk_tkn_eyJ...",
  "expires_at": "2026-08-13T15:10:00Z"
}`}
									</pre>
								</div>
							</div>
						</div>

						<div className="endpoint-card">
							<div className="endpoint-header">
								<span className="http-badge get">GET</span>
								<code className="endpoint-path">/v1/orders/{'{order_id}'}</code>
								<span className="endpoint-title">Get Order Status</span>
							</div>
							<div className="endpoint-body">
								<p>Retrieves real-time payment status, paid timestamp, and linked courier details for an existing order.</p>
								<h4>Success Response (200 OK)</h4>
								<div className="code-block-wrapper">
									<pre className="code-block">
{`{
  "order_id": "supi_ord_01K2XYZABC",
  "merchant_order_id": "ORD-2026-000123",
  "status": "SUCCESS",
  "amount": 149900,
  "currency": "INR",
  "payment_id": "supi_pay_01K2XYZDEF",
  "paid_at": "2026-08-13T14:45:11Z"
}`}
									</pre>
								</div>
							</div>
						</div>

						<div className="endpoint-card">
							<div className="endpoint-header">
								<span className="http-badge post">POST</span>
								<code className="endpoint-path">/tracking/openapi/pdf/upload/</code>
								<span className="endpoint-title">Open PDF Label Upload API</span>
							</div>
							<div className="endpoint-body">
								<p>Upload shipment-label PDF files directly to EscroSafe for automatic parsing and label validation.</p>
								<h4>Headers & Content-Type</h4>
								<pre className="code-block">
{`Authorization: Bearer <merchant_session_token>
Content-Type: multipart/form-data`}
								</pre>
								<h4>Form Parameters</h4>
								<table className="doc-table">
									<thead>
										<tr><th>Field</th><th>Type</th><th>Required</th><th>Description</th></tr>
									</thead>
									<tbody>
										<tr><td><code>file</code></td><td>file</td><td>Yes</td><td>Courier shipment label PDF (Blue Dart, Delhivery, DTDC, Ekart, Shadowfax, Shiprocket, Xpressbees)</td></tr>
									</tbody>
								</table>

								<h4>Success Response (200 OK)</h4>
								<div className="code-block-wrapper">
									<pre className="code-block">
{`{
  "ok": true,
  "message": "PDF accepted",
  "filename": "bluedart_label_8849.pdf",
  "content_type": "application/pdf",
  "size_bytes": 245678,
  "pages": 1,
  "sha256": "6e8f0a8a3f6d9f7b3a4c8f0e1c2d3b4a5f6e7d8c9b0a1e2f3d4c5b6a7e8f9a0"
}`}
									</pre>
								</div>
							</div>
						</div>

						<div className="endpoint-card">
							<div className="endpoint-header">
								<span className="http-badge post">POST</span>
								<code className="endpoint-path">/v1/orders/{'{order_id}'}/shipping</code>
								<span className="endpoint-title">Link Shipping Details</span>
							</div>
							<div className="endpoint-body">
								<p>Links generated courier AWB and shipment metadata to a paid EscroSafe order.</p>
								<h4>Request Payload</h4>
								<div className="code-block-wrapper">
									<pre className="code-block">
{`{
  "shipment_id": "SHP_77891183565",
  "awb": "77891183565",
  "courier": "bluedart",
  "service_type": "surface",
  "tracking_url": "https://www.bluedart.com/tracking?awb=77891183565"
}`}
									</pre>
								</div>
							</div>
						</div>

						<div className="error-codes-card">
							<h3>Standard Error Response Payload</h3>
							<p>When an error occurs, EscroSafe returns an explicit error code, message, and target field:</p>
							<div className="code-block-wrapper">
								<pre className="code-block">
{`{
  "error": {
    "code": "INVALID_AMOUNT",
    "message": "Amount must be >= 100 paise",
    "field": "amount"
  }
}`}
								</pre>
							</div>
							<table className="doc-table">
								<thead>
									<tr><th>Status Code</th><th>Error Code</th><th>Cause</th></tr>
								</thead>
								<tbody>
									<tr><td><code>400 Bad Request</code></td><td><code>INVALID_PAYLOAD</code></td><td>Malformed JSON or missing parameters</td></tr>
									<tr><td><code>401 Unauthorized</code></td><td><code>INVALID_TOKEN</code></td><td>Missing or expired session/bearer token</td></tr>
									<tr><td><code>403 Forbidden</code></td><td><code>MERCHANT_MISMATCH</code></td><td>Order belongs to another merchant ID</td></tr>
									<tr><td><code>409 Conflict</code></td><td><code>DUPLICATE_ORDER_ID</code></td><td>Merchant order ID already exists</td></tr>
									<tr><td><code>422 Unprocessable</code></td><td><code>ORDER_NOT_PAYABLE</code></td><td>Attempting to link shipping before payment</td></tr>
									<tr><td><code>429 Too Many Requests</code></td><td><code>RATE_LIMIT_EXCEEDED</code></td><td>Exceeded API request quota</td></tr>
								</tbody>
							</table>
						</div>
					</section>
				)}

				{/* Chrome Extension Guide */}
				{page === 'chrome-extension' && (
					<section className="doc-content-section extension-guide">
						<h2>Set it up once</h2>
						<ol>
							<li><strong>Install it.</strong> Open the download link and choose <b>Add to Chrome</b>.</li>
							<li><strong>Log in to EscroSafe</strong> in the same Chrome browser. The extension uses that login, so there is nothing to copy or paste.</li>
							<li><strong>Open the extension</strong> from the puzzle icon in the Chrome toolbar. It shows <b>Ready</b> when it is connected. Keep <b>Auto-upload new PDF downloads</b> ticked.</li>
						</ol>

						<h2>Using it every day</h2>
						<div className="tip-table-wrap">
							<table className="tip-table">
								<thead><tr><th>Situation</th><th>What to do</th></tr></thead>
								<tbody>
									<tr><th scope="row">Downloading a label</th><td>Download the label PDF from your courier dashboard as you normally do. It is uploaded and matched to the order.</td></tr>
									<tr><th scope="row">If your courier opens a print window</th><td>Save the labels as PDFs into one folder. In the extension, choose that folder and click <b>Upload folder PDFs</b>.</td></tr>
									<tr><th scope="row">Checking what was uploaded</th><td><b>Recent downloads</b> in the extension shows each file. If a label was not accepted, the reason is shown next to it.</td></tr>
									<tr><th scope="row">If it says Login needed</th><td>Log in to EscroSafe again, then reopen the extension.</td></tr>
								</tbody>
							</table>
						</div>
					</section>
				)}
			</main>
		</div>
	)
}

export default Documentation
