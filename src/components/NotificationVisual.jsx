// Presentational notification pieces shared by the bell dropdown and the
// full notifications page. Only components are exported from this file.
import { getNotificationVisual } from '../utils/notifications'

export function NotificationTypeIcon({ notification }) {
	const { tone, icon } = getNotificationVisual(notification)
	return (
		<span className={`notification-item-icon is-${tone}`} aria-hidden="true">
			{icon === 'restored' ? (
				<svg viewBox="0 0 24 24"><path d="M12 3 20 7v5c0 4.6-3.2 7.5-8 9-4.8-1.5-8-4.4-8-9V7Z" /><path d="m8.5 12 2.2 2.2 4.8-5" /></svg>
			) : icon === 'restriction' ? (
				<svg viewBox="0 0 24 24"><path d="M12 3 21 19H3Z" /><path d="M12 9v4M12 17h.01" /></svg>
			) : icon === 'message' ? (
				<svg viewBox="0 0 24 24"><path d="M20 15a3 3 0 0 1-3 3H8l-4 3V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3Z" /><path d="M8 9h8M8 13h5" /></svg>
			) : icon === 'package' ? (
				<svg viewBox="0 0 24 24"><path d="m4 7 8-4 8 4-8 4Z" /><path d="M4 7v10l8 4 8-4V7M12 11v10" /></svg>
			) : icon === 'payment' ? (
				<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M3 10h18M7 15h3" /></svg>
			) : (
				<svg viewBox="0 0 24 24"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21a2 2 0 0 0 4 0" /></svg>
			)}
		</span>
	)
}

// Keep "Order ID <id>" on one line and colour the id by status (green = delivered).
export function NotificationMessage({ notification }) {
	const message = String(notification.message || '')
	const orderId = notification.order_id ? String(notification.order_id) : ''
	const index = orderId ? message.indexOf(orderId) : -1
	if (index < 0) {
		return message
	}
	const tone = notification.normalized_status === 'DELIVERED' ? 'is-delivered' : 'is-pending'
	const before = message.slice(0, index)
	const label = before.match(/\S+\s+\S+\s*$/)?.[0] ?? ''
	return (
		<>
			{before.slice(0, before.length - label.length)}
			<span className="notification-order-ref">
				{label}
				<span className={`notification-order-id ${tone}`}>{orderId}</span>
			</span>
			{message.slice(index + orderId.length)}
		</>
	)
}
