// Starts the EscroSafe checkout session (and with it the payment QR) from /cart as soon as all
// six order fields are filled, so the QR is already being made while the buyer clicks
// "Proceed to buy" -> "Pay with EscroSafe" -> "Click to scan & pay".
//
// The session is created with the same order id and the same source_url the /checkout page
// sends, so the SDK there finds and reuses it instead of starting a second one.
import { API_BASE_URL } from '../api/client'

const SESSION_URL = import.meta.env.VITE_SECUREPAY_SESSION_API_URL || `${API_BASE_URL || window.location.origin}/payments/v1/checkout-sessions/`

let lastSentKey = ''

// Returns the six values only when every one is usable, else null.
export function readyOrderFields({ merchantOrderId, customerName, customerPhone, customerEmail, customerAddress }, amount) {
	const fields = {
		order_id: String(merchantOrderId || '').trim(),
		amount: Number(amount) > 0 ? Number(amount).toFixed(2) : '',
		name: String(customerName || '').trim(),
		phone: String(customerPhone || '').trim(),
		email: String(customerEmail || '').trim(),
		address: String(customerAddress || '').trim(),
	}
	const phoneOk = fields.phone.replace(/\D/g, '').length >= 10
	const emailOk = /^\S+@\S+\.\S+$/.test(fields.email)
	if (!fields.order_id || !fields.amount || !fields.name || !phoneOk || !emailOk || !fields.address) {
		return null
	}
	return fields
}

export function prewarmCheckoutSession(merchantKey, fields) {
	if (!merchantKey || !fields) {
		return
	}
	// Same details already sent: nothing new to start.
	const key = JSON.stringify([merchantKey, fields])
	if (key === lastSentKey) {
		return
	}
	lastSentKey = key
	fetch(SESSION_URL, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' },
		body: JSON.stringify({
			merchant_key: merchantKey,
			customer: { name: fields.name, phone: fields.phone, email: fields.email, address: fields.address, pincode: '', city: '', state: '', country: '' },
			order: { order_id: fields.order_id, amount: fields.amount, currency: 'INR' },
			page: { title: document.title, url: `${window.location.origin}/checkout`, origin: window.location.origin },
			source_origin: window.location.origin,
			source_url: `${window.location.origin}/checkout`,
			sdk_version: 'cart-prewarm',
		}),
	}).catch(() => {
		// Silent: the normal Pay with EscroSafe click creates the session if this did not.
		lastSentKey = ''
	})
}
