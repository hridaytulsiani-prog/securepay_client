import { useEffect, useState } from 'react'
import { changeMerchantPassword, getMerchantProfile, updateMerchantProfile } from '../api/account'
import ErrorToast from '../components/ErrorToast'
import KycSection from '../components/KycSection'

const EMPTY_PASSWORD = { current_password: '', new_password: '', confirm_password: '' }

// Password field with a show/hide eye button.
function PasswordField({ label, value, onChange, autoComplete, disabled }) {
	const [visible, setVisible] = useState(false)
	return (
		<label className="account-password-field">
			<span>{label} *</span>
			<div>
				<input type={visible ? 'text' : 'password'} required minLength={autoComplete === 'new-password' ? 8 : undefined} autoComplete={autoComplete} value={value} onChange={onChange} disabled={disabled} />
				<button type="button" className="account-eye" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => setVisible((current) => !current)}>
					{visible ? (
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 6.2A9.8 9.8 0 0 1 12 6c5 0 8.5 4.5 9.5 6a14.5 14.5 0 0 1-3.2 3.6M6.6 7.6C4.400 9 2.9 11 2.5 12c1 1.5 4.5 6 9.5 6 1.5 0 2.800-.4 4-1M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>
					) : (
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12C3.5 10.5 7 6 12 6s8.5 4.5 9.5 6c-1 1.5-4.5 6-9.5 6S3.5 13.5 2.5 12Z" /><circle cx="12" cy="12" r="3" /></svg>
					)}
				</button>
			</div>
		</label>
	)
}

function formatMemberSince(value) {
	if (!value) return 'Not available'
	const date = new Date(value)
	if (Number.isNaN(date.getTime())) return 'Not available'
	return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
}

// Merchant account page: the details entered at registration, password change
// and KYC (moved here from Settings).
// Numbers are Indian mobiles; drop a stored +91 / 0 prefix so it is not shown twice.
function toLocalPhone(phone) {
	const digits = String(phone || '').replace(/\D/g, '')
	return digits.length > 10 ? digits.replace(/^(91|0)/, '') : digits
}

function Account() {
	const [profile, setProfile] = useState(null)
	const [loading, setLoading] = useState(true)
	const [loadError, setLoadError] = useState('')
	const [isEditing, setIsEditing] = useState(false)
	const [draft, setDraft] = useState({ merchant_name: '', merchant_phone: '', merchant_address: '' })
	const [profileSaving, setProfileSaving] = useState(false)
	const [profileError, setProfileError] = useState('')
	const [profileMessage, setProfileMessage] = useState('')
	const [password, setPassword] = useState(EMPTY_PASSWORD)
	const [passwordOpen, setPasswordOpen] = useState(false)
	const [passwordSaving, setPasswordSaving] = useState(false)
	const [passwordError, setPasswordError] = useState('')
	const [passwordMessage, setPasswordMessage] = useState('')

	useEffect(() => {
		getMerchantProfile()
			.then(setProfile)
			.catch((requestError) => setLoadError(requestError.message || 'Could not load your account details.'))
			.finally(() => setLoading(false))
	}, [])

	function startEdit() {
		setProfileError('')
		setProfileMessage('')
		setDraft({
			merchant_name: profile?.merchant_name || '',
			merchant_phone: toLocalPhone(profile?.merchant_phone),
			merchant_address: profile?.merchant_address || '',
		})
		setIsEditing(true)
	}

	async function saveProfile(event) {
		event.preventDefault()
		setProfileError('')
		if (!/^\d{10}$/.test(draft.merchant_phone.trim())) {
			setProfileError('Enter your 10 digit mobile number.')
			return
		}
		setProfileSaving(true)
		try {
			const data = await updateMerchantProfile(draft)
			setProfile(data)
			setIsEditing(false)
			setProfileMessage('Your details were updated.')
		} catch (requestError) {
			setProfileError(requestError.message || 'Could not update your details.')
		} finally {
			setProfileSaving(false)
		}
	}

	function openPasswordModal() {
		setPassword(EMPTY_PASSWORD)
		setPasswordError('')
		setPasswordMessage('')
		setPasswordOpen(true)
	}

	function updatePassword(field, value) {
		setPasswordError('')
		setPasswordMessage('')
		setPassword((current) => ({ ...current, [field]: value }))
	}

	async function savePassword(event) {
		event.preventDefault()
		setPasswordError('')
		setPasswordMessage('')
		if (password.new_password.length < 8) {
			setPasswordError('New password must be at least 8 characters long.')
			return
		}
		if (password.new_password !== password.confirm_password) {
			setPasswordError('The new password and its confirmation do not match.')
			return
		}
		setPasswordSaving(true)
		try {
			await changeMerchantPassword({ current_password: password.current_password, new_password: password.new_password })
			setPassword(EMPTY_PASSWORD)
			setPasswordOpen(false)
			setPasswordMessage('Your password was changed.')
		} catch (requestError) {
			setPasswordError(requestError.message || 'Could not change your password.')
		} finally {
			setPasswordSaving(false)
		}
	}

	const rows = profile ? [
		['Name', profile.merchant_name],
		['Email', profile.merchant_email],
		['Phone', profile.merchant_phone ? `+91 ${toLocalPhone(profile.merchant_phone)}` : ''],
		['Address', profile.merchant_address],
		['Member since', formatMemberSince(profile.created_at)],
	] : []

	return (
		<section className="account-page">
			<div className="account-heading">
				<span className="account-heading-icon" aria-hidden="true">
					<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><circle cx="12" cy="10" r="3" /><path d="M7 20.66V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.66" /></svg>
				</span>
				<div>
					<h2>Business profile</h2>
					<p>Keep your contact details and KYC up to date so your settlements reach you without delay.</p>
				</div>
			</div>

			<div className="account-grid">
				<div className="settings-section-card settings-info-section account-card">
					<div className="settings-section-head">
						<div>
							<h3>Your details</h3>
							<p>What you entered when you registered.</p>
						</div>
						{profile && !isEditing ? (
							<div className="account-head-actions">
								<button type="button" className="account-secondary-btn" onClick={openPasswordModal}>Change password</button>
								<button type="button" className="account-edit-btn" onClick={startEdit}>
									<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.17 6.81a1 1 0 0 0-3.98-3.98L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5Z" /><path d="m15 5 4 4" /></svg>
									Edit details
								</button>
							</div>
						) : null}
					</div>
					<ErrorToast message={loadError} onClose={() => setLoadError('')} />
					{loading ? <p className="account-muted">Loading your details...</p> : null}
					{profile && !isEditing ? (
						<dl className="account-details">
							{rows.map(([label, value]) => (
								<div key={label}><dt>{label}</dt><dd>{value || 'Not available'}</dd></div>
							))}
						</dl>
					) : null}
					{profile && isEditing ? (
						<form className="account-form" onSubmit={saveProfile}>
							<label><span>Name *</span><input type="text" required maxLength={100} value={draft.merchant_name} onChange={(event) => setDraft((current) => ({ ...current, merchant_name: event.target.value }))} disabled={profileSaving} /></label>
							<label><span>Email</span><input type="email" value={profile.merchant_email} disabled /><small>This is your login email, so it cannot be changed here.</small></label>
							<label><span>Phone *</span><div className="account-phone-field"><span aria-hidden="true">+91</span><input type="tel" required inputMode="numeric" maxLength={10} value={draft.merchant_phone} onChange={(event) => setDraft((current) => ({ ...current, merchant_phone: event.target.value.replace(/\D/g, '') }))} disabled={profileSaving} /></div></label>
							<label><span>Address *</span><textarea required rows="3" value={draft.merchant_address} onChange={(event) => setDraft((current) => ({ ...current, merchant_address: event.target.value }))} disabled={profileSaving} /></label>
							<ErrorToast message={profileError} onClose={() => setProfileError('')} />
							<div className="account-actions">
								<button type="button" className="account-secondary-btn" onClick={() => setIsEditing(false)} disabled={profileSaving}>Cancel</button>
								<button type="submit" className="account-primary-btn" disabled={profileSaving}>{profileSaving ? 'Saving...' : 'Save changes'}</button>
							</div>
						</form>
					) : null}
					{profileMessage ? <p className="account-success" role="status">{profileMessage}</p> : null}
					{passwordMessage && !passwordOpen ? <p className="account-success" role="status">{passwordMessage}</p> : null}
				</div>
			</div>

			<KycSection />

			{passwordOpen ? (
				<div className="account-modal-backdrop" role="presentation" onMouseDown={() => { if (!passwordSaving) setPasswordOpen(false) }}>
					<form className="account-modal" role="dialog" aria-modal="true" aria-labelledby="account-password-title" onSubmit={savePassword} onMouseDown={(event) => event.stopPropagation()} autoComplete="off">
						<h3 id="account-password-title">Change password</h3>
						<p>Use at least 8 characters.</p>
						<PasswordField label="Current password" autoComplete="current-password" value={password.current_password} onChange={(event) => updatePassword('current_password', event.target.value)} disabled={passwordSaving} />
						<PasswordField label="New password" autoComplete="new-password" value={password.new_password} onChange={(event) => updatePassword('new_password', event.target.value)} disabled={passwordSaving} />
						<PasswordField label="Confirm new password" autoComplete="new-password" value={password.confirm_password} onChange={(event) => updatePassword('confirm_password', event.target.value)} disabled={passwordSaving} />
						<ErrorToast message={passwordError} onClose={() => setPasswordError('')} />
						<div className="account-actions">
							<button type="button" className="account-secondary-btn" onClick={() => setPasswordOpen(false)} disabled={passwordSaving}>Cancel</button>
							<button type="submit" className="account-primary-btn" disabled={passwordSaving || !password.current_password || !password.new_password || !password.confirm_password}>{passwordSaving ? 'Updating...' : 'Update password'}</button>
						</div>
					</form>
				</div>
			) : null}
		</section>
	)
}

export default Account
