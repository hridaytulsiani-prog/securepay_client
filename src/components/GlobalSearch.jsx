// Topbar search for the merchant app: orders (order ID, AWB, courier, customer,
// status, payment ID), forwarded customer issues and app pages in one box.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getForwardedCustomerIssues } from '../api/customerIssues'
import { API_BASE_URL, buildJsonHeaders, handleApiResponse } from '../api/client'

// Large enough to cover a merchant's whole order history, not just the latest page.
const ORDER_FETCH_LIMIT = 10000
const MAX_ORDERS = 50
const MAX_ISSUES = 10
const STALE_AFTER_MS = 60000

async function fetchShipments(extra = '') {
	const response = await fetch(`${API_BASE_URL}/payments/v1/shipments/?limit=${ORDER_FETCH_LIMIT}${extra}`, {
		method: 'GET',
		headers: buildJsonHeaders(),
	})
	const data = await handleApiResponse(response)
	return Array.isArray(data) ? data : data?.results || []
}

function pretty(value) {
	return String(value || '').replace(/[_-]+/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase())
}

// Each word typed must appear somewhere. The space-free copy lets "bluedart"
// find "Blue Dart" and the other way round.
function buildHaystack(values) {
	const text = values.filter(Boolean).join(' ').toLowerCase()
	return `${text} ${values.filter(Boolean).map((value) => String(value).toLowerCase().replace(/[^a-z0-9]+/g, '')).join(' ')}`
}

function toOrder(row, returnShipment) {
	const orderId = row.merchant_order_id || row.pa_order_id || ''
	const awb = row.shipment_id__awb || ''
	const courier = row.shipment_id__courier || ''
	const customerName = row.customer_info__customer_name || ''
	const customerPhone = row.customer_info__customer_phone || ''
	const deliveryStatus = row.shipment_id__status || ''
	return {
		orderId,
		awb,
		courier,
		customerName,
		customerPhone,
		deliveryStatus,
		// Same shape the order report accepts through Link state.
		shipment: {
			orderId,
			awb,
			courier,
			customerName,
			customerPhone,
			deliveryStatus,
			paymentStatus: row.order_status || '',
			paymentState: row.payment_state || '',
			amount: row.order_amount ?? '',
			orderDate: row.order_date || '',
		},
		haystack: buildHaystack([
			row.merchant_order_id, row.pa_order_id, row.pa_payment_id, awb, courier, customerName, customerPhone,
			row.customer_info__customer_email, pretty(deliveryStatus), pretty(row.order_status),
			row.order_amount, row.settlement_record__bank_reference, returnShipment?.awb, returnShipment?.courier,
		]),
	}
}

async function loadSearchData() {
	const [rows, returned, issues] = await Promise.allSettled([
		fetchShipments(),
		fetchShipments('&returned_only=1'),
		getForwardedCustomerIssues(),
	])
	const returns = new Map(
		(returned.status === 'fulfilled' ? returned.value : []).map((row) => [row.merchant_order_id, row.return_shipment]),
	)
	return {
		orders: (rows.status === 'fulfilled' ? rows.value : []).map((row) => toOrder(row, returns.get(row.merchant_order_id))),
		issues: (issues.status === 'fulfilled' ? issues.value?.results || [] : []).map((issue) => ({
			...issue,
			haystack: buildHaystack([
				issue.reference, issue.order_id, issue.customer_name, issue.issue_type_label, issue.status_label,
			]),
		})),
		failed: rows.status === 'rejected' || issues.status === 'rejected',
	}
}

const ORDER_ICON = (
	<svg viewBox="0 0 24 24" aria-hidden="true">
		<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" />
		<path d="m3 8 9 5 9-5M12 13v8" />
	</svg>
)

const ISSUE_ICON = (
	<svg viewBox="0 0 24 24" aria-hidden="true">
		<path d="M12 4 2.5 20h19L12 4Z" />
		<path d="M12 10v4m0 3.5v.5" />
	</svg>
)

export default function GlobalSearch({ pages }) {
	const navigate = useNavigate()
	const inputRef = useRef(null)
	const loadedAtRef = useRef(0)
	const [query, setQuery] = useState('')
	const [isFocused, setIsFocused] = useState(false)
	const [highlightedIndex, setHighlightedIndex] = useState(0)
	const [data, setData] = useState(null)

	const trimmed = query.trim()
	const showResults = isFocused && trimmed.length > 0

	const refresh = () => {
		if (Date.now() - loadedAtRef.current < STALE_AFTER_MS) return
		loadedAtRef.current = Date.now()
		loadSearchData().then((next) => {
			// A failed load is retried on the next focus instead of being cached.
			if (next.failed) loadedAtRef.current = 0
			setData(next)
		})
	}

	const { results, hiddenOrders } = useMemo(() => {
		const tokens = trimmed.toLowerCase().split(/\s+/).filter(Boolean)
		if (tokens.length === 0) return { results: [], hiddenOrders: 0 }
		const matches = (haystack) => tokens.every((token) => haystack.includes(token))

		const orders = (data?.orders || []).filter((order) => matches(order.haystack))
		const orderResults = orders.slice(0, MAX_ORDERS).map((order) => ({
			key: `order-${order.orderId}-${order.awb}`,
			group: 'Orders',
			icon: ORDER_ICON,
			title: order.orderId,
			detail: [order.customerName, order.courier, order.awb, pretty(order.deliveryStatus)].filter(Boolean).join(' · '),
			to: `/orders/${encodeURIComponent(order.orderId)}${order.awb ? `?awb=${encodeURIComponent(order.awb)}` : ''}`,
			state: { shipment: order.shipment },
		}))
		const issueResults = (data?.issues || []).filter((issue) => matches(issue.haystack)).slice(0, MAX_ISSUES).map((issue) => ({
			key: `issue-${issue.id}`,
			group: 'Customer issues',
			icon: ISSUE_ICON,
			title: issue.reference,
			detail: [issue.order_id, issue.customer_name, issue.issue_type_label, issue.status_label].filter(Boolean).join(' · '),
			to: `/customer-issues?issue=${issue.id}`,
		}))
		// Pages match on the start of a word, so one letter does not list every page.
		const pageResults = pages
			.filter((page) => {
				const words = `${page.label} ${page.keywords}`.toLowerCase().split(/\s+/)
				return tokens.every((token) => words.some((word) => word.startsWith(token)))
			})
			.map((page) => ({ key: page.to, group: 'Pages', icon: page.icon, title: page.label, detail: page.description, to: page.to }))

		return {
			results: [...orderResults, ...issueResults, ...pageResults],
			hiddenOrders: orders.length - orderResults.length,
		}
	}, [trimmed, data, pages])

	useEffect(() => {
		if (showResults) document.getElementById(`search-result-${highlightedIndex}`)?.scrollIntoView({ block: 'nearest' })
	}, [highlightedIndex, showResults])

	const goToResult = (result) => {
		setQuery('')
		setIsFocused(false)
		inputRef.current?.blur()
		navigate(result.to, { state: result.state })
	}

	const handleKeyDown = (event) => {
		if (event.key === 'ArrowDown' && results.length > 0) {
			event.preventDefault()
			setHighlightedIndex((index) => (index + 1) % results.length)
		} else if (event.key === 'ArrowUp' && results.length > 0) {
			event.preventDefault()
			setHighlightedIndex((index) => (index - 1 + results.length) % results.length)
		} else if (event.key === 'Enter') {
			const target = results[highlightedIndex] || results[0]
			if (target) {
				event.preventDefault()
				goToResult(target)
			}
		} else if (event.key === 'Escape') {
			setQuery('')
			inputRef.current?.blur()
		}
	}

	return (
		<form
			className="topbar-search"
			role="search"
			aria-label="Search orders, issues and pages"
			onSubmit={(event) => event.preventDefault()}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true" className="topbar-search-icon">
				<circle cx="11" cy="11" r="7" />
				<path d="m20 20-3.5-3.5" />
			</svg>
			<label className="visually-hidden" htmlFor="merchant-global-search">Search orders, issues and pages</label>
			<input
				ref={inputRef}
				id="merchant-global-search"
				type="search"
				className="topbar-search-input"
				placeholder="Search order ID, AWB, customer, courier…"
				autoComplete="off"
				value={query}
				role="combobox"
				aria-expanded={showResults}
				aria-controls="merchant-search-results"
				aria-activedescendant={showResults && results.length > 0 ? `search-result-${highlightedIndex}` : undefined}
				onChange={(event) => {
					setQuery(event.target.value)
					setHighlightedIndex(0)
				}}
				onFocus={() => {
					setIsFocused(true)
					refresh()
				}}
				onBlur={() => {
					// Delay so a result click registers before the list closes.
					window.setTimeout(() => setIsFocused(false), 120)
				}}
				onKeyDown={handleKeyDown}
			/>
			{query ? (
				<button
					type="button"
					className="topbar-search-clear"
					aria-label="Clear search"
					onMouseDown={(event) => event.preventDefault()}
					onClick={() => {
						setQuery('')
						inputRef.current?.focus()
					}}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
				</button>
			) : null}
			{showResults ? (
				// preventDefault keeps focus in the input while the list is scrolled.
				<div
					className="topbar-search-results"
					id="merchant-search-results"
					role="listbox"
					aria-label="Search results"
					onMouseDown={(event) => event.preventDefault()}
				>
					{!data ? <p className="topbar-search-empty">Searching orders…</p> : null}
					{data?.failed ? <p className="topbar-search-empty">Some results could not be loaded.</p> : null}
					{results.map((result, index) => (
						<div key={result.key} role="presentation">
							{result.group !== results[index - 1]?.group ? <p className="topbar-search-group">{result.group}</p> : null}
							<button
								id={`search-result-${index}`}
								type="button"
								role="option"
								aria-selected={index === highlightedIndex}
								className={`topbar-search-result${index === highlightedIndex ? ' is-highlighted' : ''}`}
								onClick={() => goToResult(result)}
							>
								<span className="topbar-search-result-icon" aria-hidden="true">{result.icon}</span>
								<span className="topbar-search-result-text">
									<span className="topbar-search-result-title">{result.title}</span>
									<span className="topbar-search-result-detail">{result.detail}</span>
								</span>
							</button>
						</div>
					))}
					{hiddenOrders > 0 ? <p className="topbar-search-empty">{hiddenOrders} more orders match. Type more to narrow.</p> : null}
					{data && results.length === 0 ? <p className="topbar-search-empty">No results for “{trimmed}”.</p> : null}
				</div>
			) : null}
		</form>
	)
}
