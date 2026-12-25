import { useEffect, useState } from 'react'
import { getMerchantKyc, updateMerchantKyc } from '../api/merchant'
import ErrorToast from './ErrorToast'

const EMPTY_KYC = {
	vendor_name: '',
	vendor_contact_email: '',
	vendor_contact_num: '',
	vendor_contact_address: '',
	vendor_pan: '',
	settlement_method: 'bank',
	account_name: '',
	account_number: '',
	ifsc_code: '',
	bank_name: '',
	bank_branch: '',
	activate_bharat_qr: false,
	aadhar_number: '',
}

// Merchant KYC: vendor details, settlement bank account and approval status.
// Lives on the Account page.
function KycSection() {
	const [kycStep, setKycStep] = useState(1)
	const [kyc, setKyc] = useState(EMPTY_KYC)
	const [kycProfile, setKycProfile] = useState(null)
	const [kycLoading, setKycLoading] = useState(true)
	const [kycSaving, setKycSaving] = useState(false)
	const [kycMessage, setKycMessage] = useState('')
	const [kycError, setKycError] = useState('')
	const [isEditingKyc, setIsEditingKyc] = useState(false)
	const [resendKycMail, setResendKycMail] = useState(false)
	useEffect(() => {
		getMerchantKyc()
			.then((data) => {
				setKycProfile(data)
				const details = data.details || {}
				setKyc((current) => ({
					...current,
					...(data.defaults || {}),
					vendor_name: details.vendor_name || data.defaults?.vendor_name || '',
					vendor_contact_email: details.vendor_contact_email || data.defaults?.vendor_contact_email || '',
					vendor_contact_num: details.vendor_contact_num || data.defaults?.vendor_contact_num || '',
					vendor_contact_address: details.vendor_contact_address || data.defaults?.vendor_contact_address || '',
					settlement_method: 'bank',
					account_name: details.account_name || '',
					ifsc_code: details.ifsc_code || '',
					bank_name: details.bank_name || '',
					bank_branch: details.bank_branch || '',
					activate_bharat_qr: false,
				}))
			})
			.catch((requestError) => setKycError(requestError.message || 'Could not load KYC status.'))
			.finally(() => setKycLoading(false))
	}, [])

	function updateKyc(field, value) {
		setKycError('')
		setKycMessage('')
		setKyc((current) => ({ ...current, [field]: value }))
	}

	function continueKyc() {
		if (!kyc.vendor_name.trim() || !kyc.vendor_contact_email.trim() || !kyc.vendor_contact_num.trim() || !kyc.vendor_pan.trim() || !kyc.vendor_contact_address.trim()) {
			setKycError('Complete every required vendor field before continuing.')
			return
		}
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(kyc.vendor_contact_email)) {
			setKycError('Enter a valid contact email address.')
			return
		}
		if (!/^[6-9]\d{9}$/.test(kyc.vendor_contact_num)) {
			setKycError('Enter a valid 10-digit Indian mobile number.')
			return
		}
		if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(kyc.vendor_pan)) {
			setKycError('Enter PAN in the format ABCDE1234F.')
			return
		}
		setKycError('')
		setKycStep(2)
	}

	async function submitKyc(event) {
		event.preventDefault()
		if (kycStep === 1) {
			continueKyc()
			return
		}
		setKycError('')
		setKycMessage('')
		setKycSaving(true)
		try {
			if (/[^0-9]/.test(kyc.account_number || '')) {
				setKycError('Re-enter your full bank account number to confirm the changes.')
				setKycSaving(false)
				return
			}
			const data = await updateMerchantKyc(resendKycMail ? { ...kyc, action: 'resend_kyc_email' } : isEditingKyc ? { ...kyc, action: 'modify' } : kyc)
			setKycProfile(data)
			setIsEditingKyc(false)
			setResendKycMail(false)
			setKycStep(1)
			setKycMessage(data.warning || (resendKycMail ? 'Approval mail resent.' : isEditingKyc ? 'Updated KYC details submitted for reapproval.' : 'KYC details submitted for review.'))
		} catch (requestError) {
			setKycError(requestError.message || 'Could not submit KYC details.')
		} finally {
			setKycSaving(false)
		}
	}

	function editApprovedKyc() {
		setKycError('')
		setKycMessage('')
		const details = kycProfile?.details || {}
		const defaults = kycProfile?.defaults || {}
		setKyc((current) => ({
			...current,
			vendor_name: details.vendor_name || defaults.vendor_name || '',
			vendor_contact_email: details.vendor_contact_email || defaults.vendor_contact_email || '',
			vendor_contact_num: details.vendor_contact_num || defaults.vendor_contact_num || '',
			vendor_contact_address: details.vendor_contact_address || defaults.vendor_contact_address || '',
			vendor_pan: details.vendor_pan_masked || '',
			settlement_method: 'bank',
			account_name: details.account_name || '',
			account_number: details.account_number_masked || '',
			ifsc_code: details.ifsc_code || '',
			bank_name: details.bank_name || '',
			bank_branch: details.bank_branch || '',
			activate_bharat_qr: false,
			aadhar_number: '',
		}))
		setKycStep(1)
		setIsEditingKyc(true)
	}

	function cancelKycEdit() {
		setKycError('')
		setKycMessage('')
		setKycStep(1)
		setIsEditingKyc(false)
	}

	function startKycResend() {
		setKycError('')
		setKycMessage('')
		const details = kycProfile?.details || {}
		const defaults = kycProfile?.defaults || {}
		setKyc((current) => ({
			...current,
			vendor_name: details.vendor_name || defaults.vendor_name || '',
			vendor_contact_email: details.vendor_contact_email || defaults.vendor_contact_email || '',
			vendor_contact_num: details.vendor_contact_num || defaults.vendor_contact_num || '',
			vendor_contact_address: details.vendor_contact_address || '',
			vendor_pan: '',
			settlement_method: details.settlement_method || 'bank',
			account_name: details.account_name || '',
			account_number: '',
			ifsc_code: details.ifsc_code || '',
			bank_name: details.bank_name || '',
			bank_branch: details.bank_branch || '',
			upi_id: '',
			activate_bharat_qr: false,
			aadhar_number: '',
		}))
		setKycStep(1)
		setIsEditingKyc(false)
		setResendKycMail(true)
	}

	function cancelKycResend() {
		setKycError('')
		setKycMessage('')
		setKycStep(1)
		setResendKycMail(false)
	}

	async function updateKycStatus(action) {
		setKycError('')
		setKycMessage('')
		setKycSaving(true)
		try {
			const data = await updateMerchantKyc({ action })
			setKycProfile(data)
			setKycMessage(data.provider_message || 'KYC status updated.')
		} catch (requestError) {
			setKycError(requestError.message || 'Could not update KYC status.')
		} finally {
			setKycSaving(false)
		}
	}

	return (
	<div className="settings-section-card settings-info-section settings-kyc-section">
			<div className="settings-section-head">
				<div>
					<h3>KYC setup</h3>
					<p>Complete your business KYC and submit your bank account for settlement review.</p>
				</div>
				{kycProfile?.status === 'APPROVED' && !isEditingKyc ? (
					<button type="button" className="account-edit-btn" onClick={editApprovedKyc}>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.17 6.81a1 1 0 0 0-3.98-3.98L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5Z" /><path d="m15 5 4 4" /></svg>
						Edit
					</button>
				) : null}
			</div>
			<form className="settings-kyc-form" onSubmit={submitKyc} autoComplete="off">
				{kycProfile?.status === 'APPROVED' && !isEditingKyc ? (
						<>
						<dl className="settings-kyc-approved-info">
							<div><dt>Vendor name</dt><dd>{kycProfile.details?.vendor_name || 'Not available'}</dd></div>
							<div><dt>Vendor code</dt><dd>{kycProfile.vendor_code || 'Not available'}</dd></div>
							<div><dt>Vendor PAN</dt><dd>{kycProfile.details?.vendor_pan_masked || 'Not available'}</dd></div>
							<div><dt>IFSC code</dt><dd>{kycProfile.details?.ifsc_code || 'Not available'}</dd></div>
							<div><dt>Settlement account</dt><dd>{kycProfile.details?.account_number_masked || 'Verified'}</dd></div>
							<div><dt>Vendor status</dt><dd style={{ color: '#145c45', fontWeight: 700 }}>Approved</dd></div>
						</dl>
						</>
				) : kycProfile?.status && kycProfile.status !== 'NOT_SUBMITTED' && !isEditingKyc && !resendKycMail ? (
					<div className={`settings-kyc-status is-${kycProfile.status.toLowerCase()}`}>
						<div>
							<span>Vendor status</span>
							<strong>{kycProfile.status.replaceAll('_', ' ')}</strong>
							{kycProfile.vendor_code ? <small>Vendor code: {kycProfile.vendor_code}</small> : null}
							{kycProfile.status === 'APPROVED' && kycProfile.details?.account_number_masked ? <small>Settlement account: {kycProfile.details.account_number_masked}</small> : null}
						</div>
						<p>{kycProfile.provider_message || 'Your vendor information is being reviewed by the payment aggregator.'}</p>
						{kycProfile.kyc_email?.status === 'sent' ? <small>Approval mail sent{kycProfile.kyc_email.sent_at ? ` · ${new Date(kycProfile.kyc_email.sent_at).toLocaleString()}` : ''}.</small> : null}
						{kycProfile.kyc_email?.status === 'failed' || kycProfile.kyc_email?.status === 'skipped' ? <small>Approval mail failed{kycProfile.kyc_email.error ? `: ${kycProfile.kyc_email.error}` : ''}. Resend it below so this vendor can be approved.</small> : null}
						{kycProfile.status === 'PENDING' && !kycProfile.mock ? <button type="button" onClick={() => updateKycStatus('refresh')} disabled={kycSaving}>Refresh status</button> : null}
						{kycProfile.status === 'PENDING' && !kycProfile.mock && (kycProfile.kyc_email?.status === 'failed' || kycProfile.kyc_email?.status === 'skipped') && kycProfile.details?.settlement_method !== 'upi' ? <button type="button" onClick={startKycResend} disabled={kycSaving}>Resend approval mail</button> : null}
					</div>
				) : null}
				{kycLoading ? <p className="courier-setup-loading">Loading KYC status...</p> : null}
				{!kycLoading && (kycProfile?.status !== 'PENDING' || resendKycMail) && (kycProfile?.status !== 'APPROVED' || isEditingKyc || resendKycMail) ? (
					<div className="settings-kyc-flow">
						<div className="settings-kyc-stepper" role="tablist" aria-label="KYC progress">
							<div className={`settings-kyc-step${kycStep === 1 ? ' is-active' : ' is-complete'}`} role="tab" aria-selected={kycStep === 1}><span>{kycStep === 2 ? '✓' : '1'}</span><strong>Vendor details</strong></div>
							<div className={`settings-kyc-step${kycStep === 2 ? ' is-active' : ' is-locked'}`} role="tab" aria-selected={kycStep === 2} aria-disabled={kycStep === 1}><span>2</span><strong>Settlement account</strong></div>
						</div>
						{kycStep === 1 ? (
							<div className="settings-kyc-fields" key="vendor-details">
								<label><span>Vendor / registered business name *</span><input type="text" required value={kyc.vendor_name} onChange={(event) => updateKyc('vendor_name', event.target.value)} placeholder="Acme Traders Pvt Ltd" disabled={!kycProfile?.can_submit && !isEditingKyc && !resendKycMail} /></label>
								<label><span>Contact email *</span><input type="email" required value={kyc.vendor_contact_email} onChange={(event) => updateKyc('vendor_contact_email', event.target.value)} placeholder="accounts@example.com" disabled={!kycProfile?.can_submit && !isEditingKyc && !resendKycMail} /></label>
								<label><span>Contact mobile number *</span><input type="tel" required inputMode="numeric" maxLength={10} value={kyc.vendor_contact_num} onChange={(event) => updateKyc('vendor_contact_num', event.target.value.replace(/\D/g, ''))} placeholder="10 digit mobile number" disabled={!kycProfile?.can_submit && !isEditingKyc && !resendKycMail} /></label>
								<label><span>Vendor PAN *</span><input type="text" required maxLength={10} value={kyc.vendor_pan} onChange={(event) => updateKyc('vendor_pan', event.target.value.toUpperCase())} placeholder="ABCDE1234F" disabled={!kycProfile?.can_submit && !isEditingKyc && !resendKycMail} /></label>
								<label><span>Registered business address *</span><textarea required rows="2" value={kyc.vendor_contact_address} onChange={(event) => updateKyc('vendor_contact_address', event.target.value)} placeholder="Enter the complete registered business address" disabled={!kycProfile?.can_submit && !isEditingKyc && !resendKycMail} /></label>
								<ErrorToast message={kycError} onClose={() => setKycError('')} />
								<div className="settings-kyc-actions"><p>{resendKycMail ? 'Re-enter the full details to resend the approval mail.' : isEditingKyc ? 'Review these details carefully. Changes require reapproval.' : 'Complete all vendor details to unlock settlement account setup.'}</p>{isEditingKyc ? <button type="button" className="settings-kyc-back" onClick={cancelKycEdit}>Cancel</button> : resendKycMail ? <button type="button" className="settings-kyc-back" onClick={cancelKycResend}>Cancel</button> : null}<button type="button" onClick={continueKyc} disabled={!kycProfile?.can_submit && !isEditingKyc && !resendKycMail}>Continue</button></div>
							</div>
						) : (
							<div className="settings-kyc-fields" key="settlement-account">
								<label><span>Account holder name *</span><input type="text" required value={kyc.account_name} onChange={(event) => updateKyc('account_name', event.target.value)} placeholder="Name as per bank account" /></label>
								<label><span>Bank account number *</span><input type="text" required name="omniwareSettlementAccountNumber" inputMode="numeric" autoComplete="new-password" spellCheck="false" value={kyc.account_number} onChange={(event) => updateKyc('account_number', event.target.value.replace(/\D/g, ''))} placeholder="Enter bank account number" /></label>
								<label><span>IFSC code *</span><input type="text" required maxLength={11} value={kyc.ifsc_code} onChange={(event) => updateKyc('ifsc_code', event.target.value.toUpperCase())} placeholder="ABCD0123456" /></label>
								<label><span>Bank name *</span><input type="text" required value={kyc.bank_name} onChange={(event) => updateKyc('bank_name', event.target.value)} placeholder="Bank name" /></label>
								<label><span>Bank branch *</span><input type="text" required value={kyc.bank_branch} onChange={(event) => updateKyc('bank_branch', event.target.value)} placeholder="Bank branch" /></label>
								<ErrorToast message={kycError} onClose={() => setKycError('')} />
								{kycMessage ? <p className="courier-settings-success" role="status">{kycMessage}</p> : null}
								<div className="settings-kyc-actions"><button type="button" className="settings-kyc-back" onClick={() => setKycStep(1)}>Back</button><p>{isEditingKyc ? 'Re-enter the complete account number. Your KYC remains pending until the changes are approved.' : 'Your bank details are sent securely to Omniware, our payment aggregator, for settlements. Sensitive values are not shown again.'}</p><button type="submit" disabled={kycSaving || (!kycProfile?.can_submit && !isEditingKyc && !resendKycMail)}>{kycSaving ? 'Sending...' : resendKycMail ? 'Resend mail' : 'Submit'}</button></div>
							</div>
						)}
					</div>
				) : null}
				{kycProfile?.mock && kycProfile.status === 'PENDING' ? <div className="settings-kyc-mock-tools"><span>Local test controls</span><p>This review happens automatically in production. Choose a result here to test the UI.</p><button type="button" onClick={() => updateKycStatus('mock_approve')} disabled={kycSaving}>Simulate approval</button><button type="button" onClick={() => updateKycStatus('mock_reject')} disabled={kycSaving}>Simulate rejection</button></div> : null}
			</form>
		</div>
	)
}

export default KycSection
