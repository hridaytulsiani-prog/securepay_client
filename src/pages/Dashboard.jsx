// Merchant's own shipments/orders dashboard — the counterpart to
// securepay-admin's OrdersPage, but scoped to the logged-in merchant only
// (backed by payments.api.v1.generate_order.ShipmentListView).
import ErrorToast from '../components/ErrorToast'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { API_BASE_URL, buildAuthHeaders } from '../api/client'
import { getCourierPreferences } from '../api/merchant'
import { refreshAuthSessionCookie } from '../utils/storage'
import { CourierLogoCell } from '../components/CourierLogo'
import { normalizeCourierName } from '../utils/courierLogos'
import { COURIERS } from '../constants/couriers'
import RaiseIssueModal from '../components/RaiseIssueModal'

// Arrays (rather than a single hardcoded path) so loadShipments/trackShipment
// can try each candidate in turn — a defensive pattern from when the backend
// route was still being finalized. Only one entry each today.
const SHIPMENT_LIST_PATHS = [
	'/payments/v1/shipments/'
]

const DASHBOARD_FETCH_LIMIT = 500

function formatMoney(value) {
	const parsed = Number(value)
	if (Number.isNaN(parsed)) {
		return ''
	}

	return `₹ ${parsed.toLocaleString('en-IN', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	})}`
}

function getStatusClass(paymentStatus) {
	const normalized = String(paymentStatus || '').toUpperCase()

	if (['PAID', 'SUCCESS', 'COMPLETED', 'SUCCESSFUL'].includes(normalized)) {
		return 'status-badge status-paid'
	}

	if (['PENDING', 'INITIATED', 'PROCESSING', 'IN_PROGRESS'].includes(normalized)) {
		return 'status-badge status-pending'
	}

	return 'status-badge status-failed'
}

function formatStatusText(status) {
	const value = String(status || '').trim()
	if (!value) {
		return '-'
	}

	return value
		.replace(/[_-]+/g, ' ')
		.toLowerCase()
		.replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function formatOrderDate(value) {
	if (!value) {
		return '-'
	}

	const parsed = new Date(value)
	if (Number.isNaN(parsed.getTime())) {
		return String(value)
	}

	return parsed.toLocaleString('en-IN', {
		dateStyle: 'medium',
		timeStyle: 'short',
	})
}

function formatChipText(status) {
	return formatStatusText(status).toUpperCase()
}

function getDeliveryStatusClass(status) {
	const normalized = String(status || '').toUpperCase().replace(/[^A-Z0-9]+/g, '_')

	if (!normalized) {
		return 'status-badge status-neutral'
	}

	if (normalized.includes('DELIVERED')) {
		return 'status-badge status-paid'
	}

	if (normalized.includes('RETURN') || normalized.includes('CANCEL') || normalized.includes('FAILED')) {
		return 'status-badge status-failed'
	}

	if (
		normalized.includes('TRANSIT') ||
		normalized.includes('SHIPPED') ||
		normalized.includes('PICKED') ||
		normalized.includes('DISPATCH') ||
		normalized.includes('OUT_FOR_DELIVERY')
	) {
		return 'status-badge status-shipping'
	}

	return 'status-badge status-pending'
}

// Order report link for one dashboard row: the report page resolves the order
// from the shipments search, so the AWB rides along only to disambiguate.
function orderReportLink(shipment, awbOverride = '') {
	const orderId = String(shipment.orderId || '').trim()
	if (!orderId) return null
	const awb = String(awbOverride || shipment.awb || '').trim()
	return `/orders/${encodeURIComponent(orderId)}${awb ? `?awb=${encodeURIComponent(awb)}` : ''}`
}

function getDateOnly(value) {
	if (!value) {
		return ''
	}

	const text = String(value)
	if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
		return text.slice(0, 10)
	}

	const parsed = new Date(value)
	if (Number.isNaN(parsed.getTime())) {
		return ''
	}

	return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`
}

function matchesDeliveryStatus(status, selectedStatus) {
	if (!selectedStatus) {
		return true
	}

	const normalized = String(status || '').toUpperCase().replace(/[^A-Z0-9]+/g, '_')
	if (selectedStatus === 'RTO') {
		return normalized.includes('RTO') || normalized.includes('RETURN')
	}

	return normalized === selectedStatus || normalized.includes(selectedStatus)
}

// Backend responses vary in shape depending on which endpoint answered
// (flat ShipmentListView rows vs. a nested {order, shipment} shape) — this
// normalizes both into one consistent row shape for the table below.
function normalizeShipment(record) {
	const awb = record.awb || record.shipment_id__awb || record.awb_number || record.id || ''
	const orderId = record.merchant_order_id || record.order?.merchant_order_id || record.order_id || record.secureupi_order_id || record.pa_order_id || ''
	const courier = record.courier || record.shipment_id__courier || ''
	const deliveryStatus =
		record.normalized_status ||
		record.current_status ||
		record.delivery_status ||
		record.shipment_id__status ||
		record.status ||
		''
	const paymentProvider = record.payment_provider || record.order?.payment_provider || '-'
	const phonepeOrderId = record.phonepe_order_id || record.order?.phonepe_order_id || record.pa_order_id || ''
	const phonepePaymentId =
		record.phonepe_payment_id ||
		record.order?.phonepe_payment_id ||
		record.pa_payment_id ||
		record.payment_id ||
		''
	const paymentStatus = record.order_status || record.payment_status || record.order?.order_status || ''
	const paymentState = record.payment_state || record.order?.payment_state || ''
	const paidHeld = ['FUNDS_HELD', 'PAYMENT_CAPTURED'].indexOf(String(paymentState || "").toUpperCase()) !== -1;
	const hasShipment = Boolean(awb || courier);
	let effectiveDeliveryStatus = deliveryStatus;
	if (!effectiveDeliveryStatus && paidHeld) effectiveDeliveryStatus = 'Waiting delivery';
	// A shipment exists but the courier has not reported a scan yet: show the
	// parcel as moving instead of echoing the payment state. Real courier
	// statuses (in transit, out for delivery, delivered) always take precedence.
	if (effectiveDeliveryStatus && effectiveDeliveryStatus.toUpperCase() === 'PAID' && hasShipment) effectiveDeliveryStatus = 'In transit';
	const amount = record.order_amount || record.amount || record.order?.order_amount || ''
	const orderDate =
		record.order_date ||
		record.created_at ||
		record.createdAt ||
		record.order?.order_date ||
		record.order?.created_at ||
		''
	const customerName =
		record.customer?.name ||
		record.customer_info__customer_name ||
		record.customer_name ||
		record.order?.customer_name ||
		''
	const customerPhone =
		record.customer?.phone ||
		record.customer_info__customer_phone ||
		record.customer_phone ||
		record.order?.customer_phone ||
		''
	const history = record.history || record.shipment_history || []
	const histText = Array.isArray(history)
		? history
				.slice(-5)
				.map((item) => `${item.ts || item.time || ''} ${item.status || ''}${item.note ? ` : ${item.note}` : ''}`)
				.join('\n')
		: ''

	const returnShipment = record.return_shipment || null
	const returnAwb = (returnShipment && returnShipment.awb) || ''
	const returnCourier = (returnShipment && returnShipment.courier) || ''
	const returnStatus = (returnShipment && returnShipment.status) || ''
	const returnPickupDate = (returnShipment && returnShipment.pickup_date) || ''
	const returnDeliveredAt = (returnShipment && returnShipment.delivered_at) || ''

	const settlementStatus = record.settlement_record__status || record.settlement?.status || '';
	const settlementRef = record.settlement_record__bank_reference || record.settlement?.bank_reference || '';
	const settlementAmount = record.settlement_record__net_amount ?? record.settlement?.net_amount ?? '';
	const settlementEligible = record.settlement_record__eligible_at || record.settlement?.eligible_at || '';
	const settlementText = !settlementStatus
		? ''
		: settlementStatus === 'SETTLED'
			? `Settled${settlementAmount !== '' && settlementAmount !== null ? ` · ₹${settlementAmount}` : ''}${settlementRef ? ` · ref ${settlementRef}` : ''}`
			: settlementStatus === 'PROCESSING'
				? 'Split sent · settling next working day'
				: settlementStatus === 'PENDING' && settlementEligible
					? `Split due ${formatOrderDate(settlementEligible)}`
					: settlementStatus === 'PENDING'
						? 'Waiting delivery'
						: settlementStatus.charAt(0) + settlementStatus.slice(1).toLowerCase();

	return {
		awb,
		orderId,
		paymentProvider,
		phonepeOrderId,
		phonepePaymentId,
		paymentStatus,
		paymentState,
		amount,
		orderDate,
		courier,
		deliveryStatus: effectiveDeliveryStatus,
		returnAwb,
		returnCourier,
		returnStatus,
		returnPickupDate,
		returnDeliveredAt,
		customerName,
		customerPhone,
		histText,
		settlementText,
	}
}

// An order needs action when its shipment is still missing entirely: no
// AWB and no courier means no shipping-label PDF has been attached yet.
// That is what the dashboard's "Action required" tab lists.
function isMissingShipment(shipment) {
	return !String(shipment.awb || '').trim() && !String(shipment.courier || '').trim()
}

function Dashboard() {
	const [shipments, setShipments] = useState([])
	const [query, setQuery] = useState('')
	const [dateFrom, setDateFrom] = useState('')
	const [dateTo, setDateTo] = useState('')
	const [courierFilter, setCourierFilter] = useState('')
	const [courierOptions, setCourierOptions] = useState(COURIERS)
	const [deliveryStatusFilter, setDeliveryStatusFilter] = useState('')
	const [pageSize, setPageSize] = useState('25')
	const [currentPage, setCurrentPage] = useState(1)
	const [orderTab, setOrderTab] = useState('all')
	const [returnShipments, setReturnShipments] = useState([])
	const [isLoading, setIsLoading] = useState(true)
	const [error, setError] = useState('')
	const [dashboardToast, setDashboardToast] = useState(null)
	const [trackingKey, setTrackingKey] = useState('')
	// Orders ticked in the table (by the Order ID shown in the table) to raise an issue about with EscroSafe.
	const [selectedOrderIds, setSelectedOrderIds] = useState([])
	const [isIssueOpen, setIsIssueOpen] = useState(false)
	// Order id currently being deleted (disables its Delete button).
	const [deletingOrderId, setDeletingOrderId] = useState('')

	const fetchJson = useCallback(async (pathWithQuery) => {
		const response = await fetch(`${API_BASE_URL}${pathWithQuery}`, {
			method: 'GET',
			headers: buildAuthHeaders(),
			credentials: 'same-origin',
		})

		if (response.ok) {
			refreshAuthSessionCookie()
			return { ok: true, data: await response.json() }
		}

		const text = await response.text().catch(() => '')
		return {
			ok: false,
			status: response.status,
			text,
		}
	}, [])

	const showDashboardToast = useCallback((message, tone = 'warning') => {
		setDashboardToast(null)
		window.setTimeout(() => setDashboardToast({ message, tone }), 0)
	}, [])

	useEffect(() => {
		if (!dashboardToast?.message) {
			return undefined
		}

		const toastTimerId = window.setTimeout(() => {
			setDashboardToast(null)
		}, 4200)

		return () => window.clearTimeout(toastTimerId)
	}, [dashboardToast])

	const fetchShipmentRows = useCallback(async () => {
		const params = new URLSearchParams({ limit: String(DASHBOARD_FETCH_LIMIT) })
		if (query.trim()) {
			params.set('q', query.trim())
		}
		if (orderTab === 'returned') {
			params.set('returned_only', '1')
		}

		const queryString = params.toString()

		for (const path of SHIPMENT_LIST_PATHS) {
			const candidate = `${path}${queryString ? `?${queryString}` : ''}`

			try {
				const result = await fetchJson(candidate)
				if (result.ok) {
					const payload = result.data
					return Array.isArray(payload) ? payload : payload.results || payload.shipments || []
				}

			} catch (requestError) {
				throw new Error(requestError.message || 'Request failed while fetching shipments.')
			}
		}

		throw new Error('No shipments endpoint found / error')
	}, [fetchJson, query, orderTab])

	const loadShipments = useCallback(async () => {
		setIsLoading(true)
		setError('')

		try {
			const rows = await fetchShipmentRows()
			setShipments(rows)
		} catch (requestError) {
			setShipments([])
			setError(requestError.message || 'No shipments endpoint found / error')
		} finally {
			setIsLoading(false)
		}
	}, [fetchShipmentRows])

	const deleteOrder = useCallback(
		async (shipment) => {
			const orderId = shipment.orderId
			if (!orderId) return
			if (!window.confirm(`Delete order ${orderId} permanently? Its payment records will be removed too. This cannot be undone.`)) return
			setDeletingOrderId(orderId)
			try {
				const response = await fetch(`${API_BASE_URL}/payments/v1/orders/${encodeURIComponent(orderId)}/delete/`, {
					method: 'POST',
					headers: buildAuthHeaders(),
					credentials: 'same-origin',
				})
				const data = await response.json().catch(() => ({}))
				if (!response.ok) throw new Error(data.error || 'Could not delete the order.')
				refreshAuthSessionCookie()
				setSelectedOrderIds((current) => current.filter((id) => id !== orderId))
				setShipments((current) => current.filter((row) => normalizeShipment(row).orderId !== orderId))
				showDashboardToast(`Order ${orderId} deleted.`, 'success')
			} catch (requestError) {
				showDashboardToast(requestError.message || 'Could not delete the order.', 'error')
			} finally {
				setDeletingOrderId('')
			}
		},
		[showDashboardToast],
	)

	const trackShipmentStatus = useCallback(
		async (shipment) => {
			const rowKey = shipment.awb || shipment.orderId
			if (!rowKey) {
				return
			}

			setTrackingKey(rowKey)
			setError('')

			try {
				const rows = await fetchShipmentRows()
				const latestRows = rows.map((row) => normalizeShipment(row))
				const latest = latestRows.find((row) => {
					return (
						(shipment.awb && row.awb === shipment.awb) ||
						(shipment.orderId && row.orderId === shipment.orderId)
					)
				})

				setShipments(rows)

				if (!latest) {
					showDashboardToast('We could not find the latest tracking details for this order right now. Please try again shortly.', 'warning')
					return
				}

				const previousStatus = formatStatusText(shipment.deliveryStatus)
				const latestStatus = formatStatusText(latest.deliveryStatus)
				if (previousStatus === latestStatus) {
					showDashboardToast(`No new courier update yet. This shipment is currently marked ${latestStatus}. Please check again after some time.`, 'warning')
					return
				}

				showDashboardToast(`Tracking refreshed. Shipment status changed from ${previousStatus} to ${latestStatus}.`, 'success')
			} catch (requestError) {
				showDashboardToast('Tracking refresh is temporarily unavailable. Please try again in a few minutes.', 'warning')
			} finally {
				setTrackingKey('')
			}
		},
		[fetchShipmentRows, showDashboardToast],
	)

	const trackReturnStatus = useCallback(
		async (shipment) => {
			const rowKey = shipment.returnAwb || shipment.orderId
			if (!rowKey) {
				return
			}

			setTrackingKey(rowKey)
			setError('')

			try {
				const rows = await fetchShipmentRows()
				const latestRows = rows.map((row) => normalizeShipment(row))
				const latest = latestRows.find((row) => {
					return (
						(shipment.returnAwb && row.returnAwb === shipment.returnAwb) ||
						(shipment.orderId && row.orderId === shipment.orderId)
					)
				})

				setShipments(rows)

				if (!latest) {
					showDashboardToast('We could not find the latest return tracking details for this order right now. Please try again shortly.', 'warning')
					return
				}

				const previousStatus = formatStatusText(shipment.returnStatus)
				const latestStatus = formatStatusText(latest.returnStatus)
				if (previousStatus === latestStatus) {
					showDashboardToast(`No new courier update yet. This return is currently marked ${latestStatus}. Please check again after some time.`, 'warning')
					return
				}

				showDashboardToast(`Return tracking refreshed. Status changed from ${previousStatus} to ${latestStatus}.`, 'success')
			} catch (requestError) {
				showDashboardToast('Tracking refresh is temporarily unavailable. Please try again in a few minutes.', 'warning')
			} finally {
				setTrackingKey('')
			}
		},
		[fetchShipmentRows, showDashboardToast],
	)

	useEffect(() => {
		const timerId = window.setTimeout(() => {
			void loadShipments()
		}, 0)

		return () => {
			window.clearTimeout(timerId)
		}
	}, [loadShipments])

	useEffect(() => {
		getCourierPreferences()
			.then((data) => {
				const onboardedKeys = data.courier_preferences?.couriers
				if (!Array.isArray(onboardedKeys) || onboardedKeys.length === 0) {
					return
				}

				const matched = COURIERS.filter((item) => onboardedKeys.includes(item.key))
				if (matched.length === 0) {
					return
				}

				setCourierOptions(matched)
				setCourierFilter((current) => (current && !matched.some((item) => item.label === current) ? '' : current))
			})
			.catch(() => {
				// Keep the default courier list if merchant preferences cannot load.
			})
	}, [])

	// Return-linked orders (accepted wrong-item / damaged returns) — fetched
	// once so the All orders table can mark each row's Order Type and the
	// Action required tab can also catch return labels that were never
	// uploaded, not just missing forward shipments.
	useEffect(() => {
		let active = true
		const params = new URLSearchParams({ limit: String(DASHBOARD_FETCH_LIMIT) })
		if (query.trim()) {
			params.set('q', query.trim())
		}
		params.set('returned_only', '1')

		const loadReturnShipments = async () => {
			for (const path of SHIPMENT_LIST_PATHS) {
				try {
					const result = await fetchJson(`${path}?${params.toString()}`)
					if (result.ok) {
						if (active) {
							const payload = result.data
							setReturnShipments(Array.isArray(payload) ? payload : payload.results || payload.shipments || [])
						}
						return
					}
				} catch {
					// Try the next candidate path.
				}
			}
			if (active) {
				setReturnShipments([])
			}
		}

		void loadReturnShipments()
		return () => {
			active = false
		}
	}, [fetchJson, query])

	const normalizedRows = useMemo(() => shipments.map((item) => normalizeShipment(item)), [shipments])
	const rowMatchesFilters = useCallback((shipment) => {
		const selectedCourier = normalizeCourierName(courierFilter)
		const shipmentDate = getDateOnly(shipment.orderDate)
		const inDateRange =
			(!dateFrom || (shipmentDate && shipmentDate >= dateFrom)) &&
			(!dateTo || (shipmentDate && shipmentDate <= dateTo))
		const hasCourier = !selectedCourier || normalizeCourierName(shipment.courier) === selectedCourier

		return inDateRange && hasCourier && matchesDeliveryStatus(shipment.deliveryStatus, deliveryStatusFilter)
	}, [courierFilter, dateFrom, dateTo, deliveryStatusFilter])

	const filteredRows = useMemo(() => (
		normalizedRows
			.map((shipment, sourceIndex) => ({ ...shipment, sourceIndex }))
			.filter((shipment) => rowMatchesFilters(shipment))
	), [normalizedRows, rowMatchesFilters])

	const normalizedReturnRows = useMemo(() => returnShipments.map((item) => normalizeShipment(item)), [returnShipments])

	const returnOrderKeys = useMemo(() => {
		const keys = new Set()
		normalizedReturnRows.forEach((shipment) => {
			const orderKey = String(shipment.orderId || '').trim().toLowerCase()
			const awbKey = String(shipment.awb || '').trim().toLowerCase()
			if (orderKey) {
				keys.add(`order:${orderKey}`)
			}
			if (awbKey) {
				keys.add(`awb:${awbKey}`)
			}
		})
		return keys
	}, [normalizedReturnRows])

	const getOrderType = useCallback((shipment) => {
		const orderKey = String(shipment.orderId || '').trim().toLowerCase()
		const awbKey = String(shipment.awb || '').trim().toLowerCase()
		if ((orderKey && returnOrderKeys.has(`order:${orderKey}`)) || (awbKey && returnOrderKeys.has(`awb:${awbKey}`))) {
			return 'Return order'
		}
		return 'Normal order'
	}, [returnOrderKeys])

	const forwardMissingRows = useMemo(() => filteredRows.filter((shipment) => isMissingShipment(shipment)), [filteredRows])

	// Return orders whose return shipment label is still missing, mapped onto
	// the main-table row shape so both lists share one Action required table.
	const returnMissingRows = useMemo(() => {
		const listedOrderIds = new Set(
			forwardMissingRows.map((shipment) => String(shipment.orderId || '').trim().toLowerCase()).filter(Boolean),
		)
		return normalizedReturnRows
			.map((shipment, index) => ({
				...shipment,
				sourceIndex: 1000000 + index,
				awb: shipment.returnAwb || '',
				courier: shipment.returnCourier || '',
				deliveryStatus: shipment.returnStatus || shipment.deliveryStatus,
				orderDate: shipment.returnPickupDate || shipment.orderDate,
			}))
			.filter((shipment) => {
				const orderKey = String(shipment.orderId || '').trim().toLowerCase()
				if (orderKey && listedOrderIds.has(orderKey)) {
					return false
				}
				return rowMatchesFilters(shipment) && isMissingShipment(shipment)
			})
	}, [normalizedReturnRows, forwardMissingRows, rowMatchesFilters])

	const visibleFilteredRows = useMemo(() => (
		orderTab === 'action' ? [...forwardMissingRows, ...returnMissingRows] : filteredRows
	), [filteredRows, forwardMissingRows, returnMissingRows, orderTab])
	const actionRequiredCount = useMemo(() => (
		forwardMissingRows.length + returnMissingRows.length
	), [forwardMissingRows, returnMissingRows])
	const totalPages = Math.max(1, Math.ceil(visibleFilteredRows.length / Number(pageSize)))
	const visibleRows = useMemo(() => {
		const rowsPerPage = Number(pageSize)
		const startIndex = (currentPage - 1) * rowsPerPage
		return visibleFilteredRows.slice(startIndex, startIndex + rowsPerPage).map((shipment, index) => ({
			...shipment,
			absoluteIndex: shipment.sourceIndex ?? startIndex + index,
		}))
	}, [currentPage, visibleFilteredRows, pageSize])

	const selectableIds = useMemo(() => visibleRows.map((shipment) => shipment.orderId).filter(Boolean), [visibleRows])
	const allVisibleSelected = selectableIds.length > 0 && selectableIds.every((id) => selectedOrderIds.includes(id))
	const toggleOrder = (orderId) =>
		setSelectedOrderIds((current) => (current.includes(orderId) ? current.filter((id) => id !== orderId) : [...current, orderId]))
	const toggleAllVisible = () =>
		setSelectedOrderIds((current) =>
			allVisibleSelected
				? current.filter((id) => !selectableIds.includes(id))
				: Array.from(new Set([...current, ...selectableIds])),
		)
	const pageNumbers = useMemo(() => {
		return Array.from({ length: totalPages }, (_, index) => index + 1)
	}, [totalPages])
	const dashboardStats = useMemo(() => {
		return visibleFilteredRows.reduce(
			(summary, shipment) => {
				const paymentStatus = String(shipment.paymentStatus || '').toUpperCase()
				const deliveryStatus = String(shipment.deliveryStatus || '').toUpperCase()
				const amount = Number(shipment.amount)

				if (['PAID', 'SUCCESS', 'COMPLETED', 'SUCCESSFUL'].includes(paymentStatus)) {
					summary.prepaidOrders += 1
				}

				if (['PENDING', 'INITIATED', 'PROCESSING', 'IN_PROGRESS'].includes(paymentStatus)) {
					summary.pendingOrders += 1
				}

				if (deliveryStatus && !['DELIVERED', 'CANCELLED', 'RETURNED'].includes(deliveryStatus)) {
					summary.activeShipments += 1
				}

				if (!Number.isNaN(amount)) {
					summary.totalValue += amount
				}

				return summary
			},
			{ prepaidOrders: 0, pendingOrders: 0, activeShipments: 0, totalValue: 0 },
		)
	}, [visibleFilteredRows])

	useEffect(() => {
		setCurrentPage(1)
	}, [courierFilter, dateFrom, dateTo, deliveryStatusFilter, pageSize, query])

	useEffect(() => {
		if (currentPage > totalPages) {
			setCurrentPage(totalPages)
		}
	}, [currentPage, totalPages])

	return (
		<section className="dashboard-page">
			{dashboardToast?.message ? (
				<div className={`page-toast page-toast-${dashboardToast.tone || 'warning'}`} role="status" aria-live="polite">
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm.9 13.5h-1.8v-1.8h1.8Zm0-3.6h-1.8V7.5h1.8Z" />
					</svg>
					<div>
						<strong>Tracking checked</strong>
						<span>{dashboardToast.message}</span>
					</div>
				</div>
			) : null}

			<div className="dashboard-overview">
				<div className="dashboard-hero">
					<div>
						<p className="dashboard-eyebrow">
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d="M5.5 4h13A2.5 2.5 0 0 1 21 6.5v10A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5v-10A2.5 2.5 0 0 1 5.5 4Zm2 2A1.5 1.5 0 0 0 6 7.5V9h12V7.5A1.5 1.5 0 0 0 16.5 6h-9ZM6 11v5.5A.5.5 0 0 0 6.5 17h11a.5.5 0 0 0 .5-.5V11h-4v1.25a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V11H6Z" />
							</svg>
							Merchant workspace
						</p>
						<h2 className="dashboard-title">Prepaid order overview</h2>
						<p>Monitor prepaid orders, payment value, and delivery progress in one merchant-friendly workspace.</p>
					</div>
				</div>

				<div className="dashboard-stat-grid">
					<div className="dashboard-stat-card">
						<span>
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d="M7 3.5h10A2.5 2.5 0 0 1 19.5 6v12a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 18V6A2.5 2.5 0 0 1 7 3.5Zm1.25 4.25a.75.75 0 0 0 0 1.5h7.5a.75.75 0 0 0 0-1.5h-7.5Zm0 3.5a.75.75 0 0 0 0 1.5h7.5a.75.75 0 0 0 0-1.5h-7.5Zm0 3.5a.75.75 0 0 0 0 1.5h4.75a.75.75 0 0 0 0-1.5H8.25Z" />
							</svg>
							Total orders
						</span>
						<strong>{visibleFilteredRows.length}</strong>
					</div>
					<div className="dashboard-stat-card">
						<span>
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm4.56 6.44-5.25 5.25a1 1 0 0 1-1.42 0l-2.45-2.45a1 1 0 1 1 1.42-1.42l1.74 1.75 4.54-4.55a1 1 0 1 1 1.42 1.42Z" />
							</svg>
							Paid orders
						</span>
						<strong>{dashboardStats.prepaidOrders}</strong>
					</div>
					<div className="dashboard-stat-card">
						<span>
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d="M12 3a9 9 0 1 0 9 9 9.01 9.01 0 0 0-9-9Zm.85 9.15 2.86 1.71a.9.9 0 0 1-.92 1.54l-3.3-1.98a.9.9 0 0 1-.44-.77V7.8a.9.9 0 0 1 1.8 0v4.35Z" />
							</svg>
							Payments pending
						</span>
						<strong>{dashboardStats.pendingOrders}</strong>
					</div>
					<div className="dashboard-stat-card">
						<span>
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d="M7.5 4.5h9a1 1 0 0 1 0 2h-2.12c.42.45.73.99.89 1.6h1.23a1 1 0 1 1 0 2h-1.23c-.41 1.58-1.76 2.76-3.71 3.05l4.11 4.74a1 1 0 0 1-1.51 1.31l-5.5-6.35A1 1 0 0 1 9.42 11h1.58c1.05 0 1.87-.34 2.22-.9H7.5a1 1 0 1 1 0-2h5.72c-.35-.56-1.17-.9-2.22-.9H7.5a1 1 0 0 1 0-2Z" />
							</svg>
							Payment value
						</span>
						<strong>{formatMoney(dashboardStats.totalValue) || '₹ 0.00'}</strong>
					</div>
				</div>
			</div>

			<div className="card table-card">
				<div className="dashboard-table-toolbar">
					<div className="table-head">
						<h3>
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d="M6.5 3.5h11A2.5 2.5 0 0 1 20 6v12a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18V6a2.5 2.5 0 0 1 2.5-2.5Zm2 4a1 1 0 0 0 0 2h7a1 1 0 1 0 0-2h-7Zm0 3.5a1 1 0 1 0 0 2h7a1 1 0 1 0 0-2h-7Zm0 3.5a1 1 0 1 0 0 2h4.5a1 1 0 1 0 0-2H8.5Z" />
							</svg>
							{orderTab === 'returned' ? 'Returned orders' : orderTab === 'action' ? 'Action required' : 'Order details'}
						</h3>
					</div>

					<div className="dashboard-controls merchant-order-controls">
						<label className="dashboard-search">
							<span>Search payments</span>
							<div className="dashboard-search-box">
								<svg viewBox="0 0 24 24" aria-hidden="true">
									<circle cx="11" cy="11" r="7" />
									<path d="m16 16 4 4" />
								</svg>
								<input
									type="text"
									value={query}
									onChange={(event) => setQuery(event.target.value)}
									onKeyUp={(event) => {
										if (event.key === 'Enter') {
											void loadShipments()
										}
									}}
									placeholder="order id, awb, customer, courier"
								/>
							</div>
						</label>

						<label>
							<span>From date</span>
							<input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
						</label>

						<label>
							<span>To date</span>
							<input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
						</label>

						<label>
							<span>Courier</span>
							<select value={courierFilter} onChange={(event) => setCourierFilter(event.target.value)}>
								<option value="">All couriers</option>
								{courierOptions.map((item) => (
									<option value={item.label} key={item.key}>
										{item.label}
									</option>
								))}
							</select>
						</label>

						<label>
							<span>Delivery status</span>
							<select value={deliveryStatusFilter} onChange={(event) => setDeliveryStatusFilter(event.target.value)}>
								<option value="">All statuses</option>
								<option value="CREATED">Created</option>
								<option value="IN_TRANSIT">In transit</option>
								<option value="OUT_FOR_DELIVERY">Out for delivery</option>
								<option value="DELIVERED">Delivered</option>
								<option value="RTO">RTO / Returned</option>
								<option value="CANCELLED">Cancelled</option>
							</select>
						</label>

						<label>
							<span>Rows</span>
							<select value={pageSize} onChange={(event) => setPageSize(event.target.value)}>
								<option value="25">25</option>
								<option value="50">50</option>
								<option value="100">100</option>
							</select>
						</label>

						<button type="button" className="dashboard-refresh-btn" onClick={() => void loadShipments()} disabled={isLoading}>
							{isLoading ? 'Refreshing...' : 'Refresh'}
						</button>
					</div>
				</div>

				<ErrorToast message={error} onClose={() => setError('')} />

				<div className="order-view-tabs" role="tablist" aria-label="Order views">
					<button
						type="button"
						role="tab"
						aria-selected={orderTab === 'all'}
						className={`order-view-tab${orderTab === 'all' ? ' is-active' : ''}`}
						onClick={() => { setOrderTab('all'); setCurrentPage(1) }}
					>
						All orders
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={orderTab === 'returned'}
						className={`order-view-tab${orderTab === 'returned' ? ' is-active' : ''}`}
						onClick={() => { setOrderTab('returned'); setCurrentPage(1) }}
					>
						Returned orders
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={orderTab === 'action'}
						className={`order-view-tab${orderTab === 'action' ? ' is-active' : ''}`}
						onClick={() => { setOrderTab('action'); setCurrentPage(1) }}
					>
						Action required{actionRequiredCount > 0 ? ` (${actionRequiredCount})` : ''}
					</button>
				</div>

				{selectedOrderIds.length > 0 ? (
					<div className="issue-selection-bar" role="status">
						<span>
							<strong>{selectedOrderIds.length}</strong> {selectedOrderIds.length === 1 ? 'order' : 'orders'} selected
						</span>
						<div className="issue-selection-actions">
							<button type="button" onClick={() => setSelectedOrderIds([])}>Clear</button>
							<button type="button" className="issue-btn-primary" onClick={() => setIsIssueOpen(true)}>Report an issue</button>
						</div>
					</div>
				) : (
					<p className="issue-selection-hint">
					{orderTab === 'action'
						? 'These orders have no shipment attached yet — no AWB or courier, which means the shipping-label PDF is still missing. Upload it from the Upload Label page.'
						: 'Tick orders to report an issue with them, for example a delivered order showing another status, or a delayed payment.'}
				</p>
				)}

				{orderTab === 'returned' ? (
				<div className="shipments-scroll returned-orders-scroll">
					<table className="shipments-table returned-orders-table" aria-label="Returned orders">
						<thead>
							<tr>
								<th>AWB</th>
								<th>Order ID</th>
								<th>Pickup Date</th>
								<th>Amount</th>
								<th>Courier</th>
								<th>Delivery Status</th>
								<th>Customer</th>
								<th>Tracking</th>
							</tr>
						</thead>
						<tbody>
							{filteredRows.length === 0 && !isLoading ? (
								<tr>
									<td colSpan="8" className="empty-cell">
										No returned orders found
									</td>
								</tr>
							) : null}
							{visibleRows.map((shipment) => (
								<tr key={'return-' + (shipment.returnAwb || 'row') + '-' + shipment.orderId}>
									<td className="mono-text">{orderReportLink(shipment, shipment.returnAwb) ? <Link className="order-link" to={orderReportLink(shipment, shipment.returnAwb)} state={{ shipment }} title="Open order report">{shipment.returnAwb || '-'}</Link> : (shipment.returnAwb || '-')}</td>
									<td className="mono-text">{orderReportLink(shipment, shipment.returnAwb) ? <Link className="order-link" to={orderReportLink(shipment, shipment.returnAwb)} state={{ shipment }} title="Open order report">{shipment.orderId || '-'}</Link> : (shipment.orderId || '-')}</td>
									<td className="order-date-cell">{formatOrderDate(shipment.returnPickupDate)}</td>
									<td className="amount-cell">{shipment.amount !== '' ? formatMoney(shipment.amount) : '-'}</td>
									<td>
										<CourierLogoCell courier={shipment.returnCourier} />
									</td>
									<td>
										<span className={getDeliveryStatusClass(shipment.returnStatus)}>
											{formatChipText(shipment.returnStatus)}
										</span>
									</td>
									<td>
										{orderReportLink(shipment, shipment.returnAwb) && shipment.customerName ? <Link className="order-link" to={`${orderReportLink(shipment, shipment.returnAwb)}#customer`} state={{ shipment }} title="Open order report">{shipment.customerName}</Link> : (shipment.customerName || '-')}
										<br />
										<span className="muted-text small-text">{shipment.customerPhone || ''}</span>
									</td>
									<td>
										{(shipment.returnAwb || shipment.orderId) ? (
											<button type="button" className="tracking-btn" onClick={() => void trackReturnStatus(shipment)} disabled={trackingKey === (shipment.returnAwb || shipment.orderId)}>
												{trackingKey === (shipment.returnAwb || shipment.orderId) ? 'Checking...' : 'Track'}
											</button>
										) : (
											'-'
										)}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				) : (
				<div className="shipments-scroll">
						<table className="shipments-table merchant-orders-table" aria-label="Shipments table">
						<thead>
							<tr>
								<th className="issue-check-cell">
									<input
										type="checkbox"
										aria-label="Select all orders on this page"
										checked={allVisibleSelected}
										disabled={selectableIds.length === 0}
										onChange={toggleAllVisible}
									/>
								</th>
								<th>AWB</th>
								<th>Order ID</th>
								<th>Order Type</th>
								<th>Order date</th>
								<th>Payment Result</th>
								<th>Current Stage</th>
								<th>Amount</th>
								<th>Courier</th>
								<th>Delivery Status</th>
								<th>Customer</th>
								<th>Tracking</th>
								<th>Delete</th>
							</tr>
						</thead>
						<tbody>
							{visibleFilteredRows.length === 0 && !isLoading ? (
								<tr>
									<td colSpan="13" className="empty-cell">
										{orderTab === 'action' ? 'No action required — every order has its shipping label attached.' : 'No payment orders found'}
									</td>
								</tr>
							) : null}

							{visibleRows.map((shipment) => (
								<tr key={`${shipment.orderId || 'row'}-${shipment.awb || 'noawb'}-${shipment.absoluteIndex}`} className={selectedOrderIds.includes(shipment.orderId) ? 'is-selected' : ''}>
									<td className="issue-check-cell">
										<input
											type="checkbox"
											aria-label={`Select order ${shipment.orderId || ''}`}
											checked={Boolean(shipment.orderId) && selectedOrderIds.includes(shipment.orderId)}
											disabled={!shipment.orderId}
											onChange={() => toggleOrder(shipment.orderId)}
										/>
									</td>
									<td className="mono-text">{orderReportLink(shipment) ? <Link className="order-link" to={orderReportLink(shipment)} state={{ shipment }} title="Open order report">{shipment.awb || '-'}</Link> : (shipment.awb || '-')}</td>
									<td className="mono-text">{orderReportLink(shipment) ? <Link className="order-link" to={orderReportLink(shipment)} state={{ shipment }} title="Open order report">{shipment.orderId || '-'}</Link> : (shipment.orderId || '-')}</td>
									<td>
										<span className={getOrderType(shipment) === 'Return order' ? 'status-badge status-pending' : 'status-badge status-neutral'}>
											{getOrderType(shipment)}
										</span>
									</td>
									<td className="order-date-cell">{formatOrderDate(shipment.orderDate)}</td>
									<td>
										<span className={getStatusClass(shipment.paymentStatus)}>
											{String(shipment.paymentStatus || '-').toUpperCase()}
										</span>
									</td>
									<td>
										<span className="status-badge status-pending">
											{formatChipText(shipment.paymentState)}
										</span>
									</td>
									<td className="amount-cell">{shipment.amount !== '' ? formatMoney(shipment.amount) : '-'}</td>
									<td>
										<CourierLogoCell courier={shipment.courier} />
									</td>
									<td>
										<span className={getDeliveryStatusClass(shipment.deliveryStatus)}>
											{formatChipText(shipment.deliveryStatus)}
										</span>
									</td>
									<td>
										{orderReportLink(shipment) && shipment.customerName ? <Link className="order-link" to={`${orderReportLink(shipment)}#customer`} state={{ shipment }} title="Open order report">{shipment.customerName}</Link> : (shipment.customerName || '-')}
										<br />
										<span className="muted-text small-text">{shipment.customerPhone || ''}</span>
									</td>
									<td>
										{(shipment.awb || shipment.orderId) ? (
											<button
												type="button"
												className="tracking-btn"
												onClick={() => void trackShipmentStatus(shipment)}
												disabled={trackingKey === (shipment.awb || shipment.orderId)}
											>
												{trackingKey === (shipment.awb || shipment.orderId) ? 'Checking...' : 'Track'}
											</button>
										) : (
											'-'
										)}
									</td>
								<td>
									{shipment.orderId ? (
										<button type="button" className="danger-btn" onClick={() => void deleteOrder(shipment)} disabled={deletingOrderId === shipment.orderId}>
											{deletingOrderId === shipment.orderId ? 'Deleting...' : 'Delete'}
										</button>
									) : (
										'-'
									)}
								</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>

				)}
				<div className="shipments-pager">
					<span className="muted-text small-text">
						Showing {visibleRows.length} of {visibleFilteredRows.length} {orderTab === 'returned' ? 'return orders' : orderTab === 'action' ? 'orders needing a label' : 'payment orders'}.
					</span>
					<div className="pagination-controls" aria-label="Payment order pagination">
						<button type="button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage === 1}>
							Previous
						</button>
						{pageNumbers.map((pageNumber) => (
							<button
								type="button"
								className={pageNumber === currentPage ? 'is-active' : ''}
								onClick={() => setCurrentPage(pageNumber)}
								key={pageNumber}
							>
								{pageNumber}
							</button>
						))}
						<button type="button" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={currentPage === totalPages}>
							Next
						</button>
					</div>
				</div>
			</div>

			{isIssueOpen ? (
				<RaiseIssueModal
					initialOrders={selectedOrderIds}
					onClose={() => setIsIssueOpen(false)}
					onCreated={() => setSelectedOrderIds([])}
				/>
			) : null}
		</section>
	)
}

export default Dashboard

