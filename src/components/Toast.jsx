// One toast for the whole app: tone "error", "success", "warning" or none, with a title, message and close button.
// Uses the .page-toast styles that the dashboard toasts already use.
const ICONS = {
	success: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-1.2 13-3.5-3.5 1.3-1.3 2.2 2.2 4.6-4.6 1.3 1.3Z',
	error: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm.9 13.5h-1.8v-1.8h1.8Zm0-3.6h-1.8V7.5h1.8Z',
}

function Toast({ tone = 'error', title, message, onClose }) {
	if (!message) return null
	return (
		<div className={`page-toast page-toast-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[tone] || ICONS.error} /></svg>
			<div>
				<strong>{title}</strong>
				<span>{message}</span>
			</div>
			<button type="button" className="page-toast-close" aria-label="Dismiss message" onClick={onClose}>&times;</button>
		</div>
	)
}

export default Toast
