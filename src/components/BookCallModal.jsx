import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../api/client'
import './BookCallModal.css'

const MAX_DAYS_AHEAD = 30
const EMPTY_FORM = {
	name: '',
	business_name: '',
	email: '',
	phone: '',
	preferred_date: '',
	preferred_time: '',
	message: '',
	website: '',
}

function toInputDate(date) {
	const year = date.getFullYear()
	const month = String(date.getMonth() + 1).padStart(2, '0')
	const day = String(date.getDate()).padStart(2, '0')
	return `${year}-${month}-${day}`
}

// "Book a call" popup on the merchant landing page. Posts to the same public contact endpoint as the
// "Ask us anything" form, with kind "call", so the request shows up in the admin app under Call requests.
function BookCallModal({ open, onClose }) {
	const [form, setForm] = useState(EMPTY_FORM)
	const [status, setStatus] = useState({ state: 'idle', text: '' })
	const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }))

	const today = new Date()
	const minDate = toInputDate(today)
	const maxDate = toInputDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + MAX_DAYS_AHEAD))

	useEffect(() => {
		if (!open) return undefined
		const onKey = (event) => { if (event.key === 'Escape') onClose() }
		document.addEventListener('keydown', onKey)
		return () => document.removeEventListener('keydown', onKey)
	}, [open, onClose])

	if (!open) return null

	const close = () => {
		onClose()
		// Start fresh next time once a request has gone through.
		if (status.state === 'sent') {
			setForm(EMPTY_FORM)
			setStatus({ state: 'idle', text: '' })
		}
	}

	const submit = async (event) => {
		event.preventDefault()
		if (status.state === 'sending' || status.state === 'sent') return
		setStatus({ state: 'sending', text: '' })
		try {
			const response = await fetch(`${API_BASE_URL}/adminpanel/contact/`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					kind: 'call',
					source: 'merchant',
					name: form.name.trim(),
					business_name: form.business_name.trim(),
					email: form.email.trim(),
					phone: form.phone.trim(),
					preferred_date: form.preferred_date,
					preferred_time: form.preferred_time,
					message: form.message.trim(),
					website: form.website,
				}),
			})
			const data = await response.json().catch(() => null)
			if (!response.ok) throw new Error((data && data.error) || 'Could not send your request. Please try again.')
			setStatus({ state: 'sent', text: 'Request received! We will confirm your call time by email within one working day.' })
		} catch (error) {
			setStatus({ state: 'error', text: error.message || 'Could not send your request. Please try again.' })
		}
	}

	return (
		<div className="book-call-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
			<div className="book-call-dialog" role="dialog" aria-modal="true" aria-labelledby="book-call-title">
				<button type="button" className="book-call-close" onClick={close} aria-label="Close">&times;</button>
				<h2 id="book-call-title">{status.state === 'sent' ? 'Call requested' : 'Book a call'}</h2>
				{status.state === 'sent' ? null : (
					<p className="book-call-lede">Choose a date and time that suits you. We will confirm it by email.</p>
				)}

				{status.state === 'sent' ? (
					<div className="book-call-done">
						<p className="book-call-status is-sent" role="status">{status.text}</p>
						<button type="button" className="landing-primary-button" onClick={close}>Close</button>
					</div>
				) : (
					<form className="book-call-form" onSubmit={submit}>
						<label>Your name
							<input type="text" required maxLength={120} value={form.name} onChange={update('name')} autoComplete="name" />
						</label>
						<label>Business name
							<input type="text" required maxLength={160} value={form.business_name} onChange={update('business_name')} autoComplete="organization" />
						</label>
						<label>Email
							<input type="email" required value={form.email} onChange={update('email')} autoComplete="email" />
						</label>
						<label>Phone
							<input type="tel" required maxLength={20} value={form.phone} onChange={update('phone')} autoComplete="tel" />
						</label>
						<label>Preferred date
							<input type="date" required min={minDate} max={maxDate} value={form.preferred_date} onChange={update('preferred_date')} />
						</label>
						<label>Preferred time (IST)
							<input type="time" required value={form.preferred_time} onChange={update('preferred_time')} />
						</label>
						<label className="book-call-wide">What would you like to discuss?
							<textarea required rows={4} maxLength={1900} value={form.message} onChange={update('message')} />
						</label>
						<input className="landing-help-hp" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={update('website')} />
						<button type="submit" className="landing-primary-button book-call-submit" disabled={status.state === 'sending'}>
							{status.state === 'sending' ? 'Sending...' : 'Request a call'}
						</button>
						{status.text ? <p className={`book-call-status is-${status.state}`} role="status">{status.text}</p> : null}
					</form>
				)}
			</div>
		</div>
	)
}

export default BookCallModal
