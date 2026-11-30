// Shared merchant-notification helpers (pure functions only, no JSX) used by
// the notification bell dropdown and the full notifications page.
export const NOTIFICATION_RETENTION_MS = 7 * 24 * 60 * 60 * 1000
export const READ_IDS_KEY = 'securepay.readNotificationIds'

export function readStoredReadIds() {
	try {
		const parsed = JSON.parse(window.localStorage.getItem(READ_IDS_KEY) || '[]')
		return new Set(Array.isArray(parsed) ? parsed.map(String) : [])
	} catch {
		return new Set()
	}
}

export function storeReadIds(ids) {
	try {
		window.localStorage.setItem(READ_IDS_KEY, JSON.stringify([...ids]))
	} catch {
		// Read state just won't survive a refresh if storage is unavailable.
	}
}

export function formatNotificationDate(value) {
	if (!value) {
		return 'Date unavailable'
	}

	const date = new Date(value)
	return Number.isNaN(date.getTime())
		? 'Date unavailable'
		: date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

export function getNotificationLabel(notification) {
	const type = String(notification.type || '').replaceAll('_', ' ')
	return type ? type.replace(/\b\w/g, (letter) => letter.toUpperCase()) : 'System notification'
}

export function getNotificationVisual(notification) {
	const searchText = `${notification.source || ''} ${notification.type || ''} ${notification.title || ''}`.toLowerCase()
	if (searchText.includes('access_restored') || searchText.includes('access restored')) {
		return { tone: 'restored', icon: 'restored' }
	}
	if (searchText.includes('merchant_temporary_restriction') || searchText.includes('merchant_permanent_restriction') || searchText.includes('orders temporarily paused') || searchText.includes('orders permanently paused')) {
		return { tone: 'restriction', icon: 'restriction' }
	}
	if (searchText.includes('customer_issue') || searchText.includes('customer issue')) {
		return { tone: 'issue', icon: 'message' }
	}
	if (searchText.includes('shipment') || searchText.includes('label') || searchText.includes('courier')) {
		return { tone: 'shipment', icon: 'package' }
	}
	if (searchText.includes('payment') || searchText.includes('refund') || searchText.includes('release')) {
		return { tone: 'payment', icon: 'payment' }
	}
	return { tone: 'general', icon: 'bell' }
}

// Tracking messages end with "Next check: ..." — show that on its own line.
export function splitNextCheck(message) {
	const text = String(message || '')
	const index = text.indexOf('Next check:')
	return index > 0 ? [text.slice(0, index).trim(), text.slice(index).trim()] : [text]
}

export function sortNotifications(items) {
	return [...items].sort((first, second) => {
		const firstTime = first.created_at ? new Date(first.created_at).getTime() : 0
		const secondTime = second.created_at ? new Date(second.created_at).getTime() : 0
		return secondTime - firstTime
	})
}
