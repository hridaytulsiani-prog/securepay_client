// Helpers for the dummy Omniware-style payment pages under /demo/payment.
// These pages are for screen recordings only: every value here is a
// placeholder, no backend call is required to render them.
export function readDemoParams(searchParams) {
	const get = (key) => searchParams.get(key) || ''
	return {
		payee: get('name') || 'Rohith Test',
		amount: get('amount') || '2.00',
		mobile: get('mobile') || '9748272754',
		email: get('email') || 'kunalsingh5431@gmail.com',
		invoiceTo: get('invoice_to') || 'Kunal Singh',
		merchantOrderId: get('merchant_order_id') || '',
		sessionId: get('session_id') || '',
	}
}

export function buildDemoQuery(params) {
	const query = new URLSearchParams()
	if (params.payee) query.set('name', params.payee)
	if (params.amount) query.set('amount', params.amount)
	if (params.mobile) query.set('mobile', params.mobile)
	if (params.email) query.set('email', params.email)
	if (params.invoiceTo) query.set('invoice_to', params.invoiceTo)
	if (params.merchantOrderId) query.set('merchant_order_id', params.merchantOrderId)
	if (params.sessionId) query.set('session_id', params.sessionId)
	return query.toString()
}

export function formatRupees(amount) {
	const numeric = Number(amount)
	const value = Number.isFinite(numeric) ? numeric : 0
	return `\u20B9${value.toLocaleString('en-IN', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	})}`
}
