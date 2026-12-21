import { API_BASE_URL, buildJsonHeaders, handleApiResponse } from './client'
import { getForwardedCustomerIssues } from './customerIssues'

// Mails the flow sent TO the customer about this order (return acceptance,
// return pickup arranged, ...). Served by the new merchant-scoped
// MerchantOrderCustomerMailsView; unknown orders simply have no mails.
async function fetchCustomerMails(orderKey) {
	if (!orderKey) return []
	try {
		const response = await fetch(`${API_BASE_URL}/payments/v1/orders/${encodeURIComponent(orderKey)}/customer-mails/`, {
			method: 'GET',
			headers: buildJsonHeaders(),
		})
		const data = await handleApiResponse(response)
		return Array.isArray(data?.mails) ? data.mails : []
	} catch {
		return []
	}
}

function normalizeShipment(record) {
	const awb = record.awb || record.shipment_id__awb || record.awb_number || record.id || ''
	const orderId = record.merchant_order_id || record.order?.merchant_order_id || record.order_id || record.secureupi_order_id || record.pa_order_id || ''
	return {
		awb,
		orderId,
		courier: record.courier || record.shipment_id__courier || '',
		deliveryStatus: record.normalized_status || record.current_status || record.delivery_status || record.shipment_id__status || record.status || '',
		paymentStatus: record.order_status || record.payment_status || record.order?.order_status || '',
		paymentState: record.payment_state || record.order?.payment_state || '',
		amount: record.order_amount ?? record.amount ?? record.order?.order_amount ?? '',
		currency: record.order_currency || 'INR',
		orderDate: record.order_date || record.created_at || record.createdAt || record.order?.order_date || record.order?.created_at || '',
		customerName: record.customer?.name || record.customer_info__customer_name || record.customer_name || record.order?.customer_name || '',
		customerPhone: record.customer?.phone || record.customer_info__customer_phone || record.customer_phone || record.order?.customer_phone || '',
		customerEmail: record.customer?.email || record.customer_info__customer_email || '',
		paOrderId: record.pa_order_id || record.order?.pa_order_id || '',
		phonepePaymentId: record.phonepe_payment_id || record.order?.phonepe_payment_id || record.pa_payment_id || '',
		settlementStatus: record.settlement_record__status || record.settlement?.status || '',
		settlementRef: record.settlement_record__bank_reference || record.settlement?.bank_reference || '',
		settlementAmount: record.settlement_record__net_amount ?? record.settlement?.net_amount ?? '',
		returnShipment: record.return_shipment || null,
	}
}

async function fetchShipmentRows(params) {
	const response = await fetch(`${API_BASE_URL}/payments/v1/shipments/?${params.toString()}`, {
		method: 'GET',
		headers: buildJsonHeaders(),
	})
	const data = await handleApiResponse(response)
	const rows = Array.isArray(data) ? data : data?.results || data?.shipments || []
	return rows.map(normalizeShipment)
}

function pickRow(normalized, orderKey, awbHint) {
	const needle = String(orderKey || '').trim().toLowerCase()
	const awbNeedle = String(awbHint || '').trim().toLowerCase()
	return (
		normalized.find((row) => awbNeedle && String(row.awb || '').toLowerCase() === awbNeedle) ||
		normalized.find((row) => needle && String(row.orderId || '').toLowerCase() === needle) ||
		normalized.find((row) => needle && String(row.paOrderId || '').toLowerCase() === needle) ||
		normalized[0] ||
		null
	)
}

async function fetchShipmentRow(orderKey, awbHint) {
	const params = new URLSearchParams({ limit: '500' })
	if (orderKey) params.set('q', orderKey)
	try {
		return pickRow(await fetchShipmentRows(params), orderKey, awbHint)
	} catch {
		return null
	}
}

// Return-order facts only ride along on the returned_only list, so a second
// lookup decides Normal vs Return order even when the main row has no return data.
async function fetchReturnRow(orderKey) {
	const params = new URLSearchParams({ limit: '500', returned_only: '1' })
	if (orderKey) params.set('q', orderKey)
	try {
		const rows = await fetchShipmentRows(params)
		const needle = String(orderKey || '').trim().toLowerCase()
		return rows.find((row) => needle && (String(row.orderId || '').toLowerCase() === needle || String(row.paOrderId || '').toLowerCase() === needle)) || null
	} catch {
		return null
	}
}

// Rows already on screen (Dashboard tables, issue modals) travel inside the
// Link state, so dummy / snapshot orders still render when the search misses.
function coerceShipment(input) {
	if (!input || typeof input !== 'object') return null
	const shipment = { ...input }
	if (!shipment.returnShipment && (shipment.returnAwb || shipment.returnCourier || shipment.returnStatus)) {
		shipment.returnShipment = {
			awb: shipment.returnAwb || '',
			courier: shipment.returnCourier || '',
			status: shipment.returnStatus || '',
			pickupDate: shipment.returnPickupDate || '',
			deliveredAt: shipment.returnDeliveredAt || '',
		}
	}
	if (!shipment.orderId) return null
	return shipment
}

// Merchant-scoped order report: the same order facts the Dashboard row shows,
// the EscroSafe conversation about the order, and the forwarded customer
// reports with their automated mails — the merchant counterpart of the
// admin's issue order report.
export async function getMerchantOrderReport(orderKey, awbHint = '', fallbackShipment = null) {
	const keys = new Set(
		[String(orderKey || ''), String(awbHint || '')].map((value) => String(value).trim().toLowerCase()).filter(Boolean),
	)
	const [shipment, forwardedPayload] = await Promise.all([
		fetchShipmentRow(orderKey, awbHint),
		getForwardedCustomerIssues().catch(() => ({ results: [] })),
	])
	const forwarded = Array.isArray(forwardedPayload?.results) ? forwardedPayload.results : []
	let resolved = shipment || coerceShipment(fallbackShipment)
	if (resolved && !resolved.returnShipment) {
		const ret = await fetchReturnRow(resolved.orderId || orderKey)
		if (ret?.returnShipment) resolved = { ...resolved, returnShipment: ret.returnShipment }
	}
	if (resolved) {
		keys.add(String(resolved.orderId || '').trim().toLowerCase())
		keys.add(String(resolved.paOrderId || '').trim().toLowerCase())
		keys.add(String(resolved.awb || '').trim().toLowerCase())
	}
	const automatedMails = await fetchCustomerMails(resolved?.orderId || orderKey)
	return {
		shipment: resolved,
		orderType: resolved?.returnShipment ? 'Return order' : 'Normal order',
		customerIssues: forwarded.filter((issue) => keys.has(String(issue.order_id || '').trim().toLowerCase())),
		// Mails sent TO the customer about this order (return acceptance,
		// return pickup arranged, ...) — not mails the merchant received.
		automatedMails,
	}
}
