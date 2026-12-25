import ErrorToast from './ErrorToast'
import { useState } from 'react'
import { saveMerchantPolicy } from '../api/merchant'
import { REFUND_SENTENCE, REFUND_TIMELINES, RETURN_SENTENCE, RETURN_WINDOWS, windowSentence } from '../utils/policyWindow'

const MAX_POLICY_LENGTH = 5000
// Blocking gate shown on first dashboard entry when the merchant has no
// policies yet. Return and refund policies are captured as separate sections,
// plus the refund methods the merchant offers (their own names, e.g. store
// credit, cashback) and situation-wise refund details. No close, backdrop
// dismiss or Escape handling on purpose: saving is the only way forward.
function RefundPolicyModal({ initialPolicy = {}, onSaved }) {
	// A policy that was already written keeps its text as is (no fixed window); a new one starts with a choice to make.
	const [returnPolicy, setReturnPolicy] = useState(initialPolicy.return_policy || '')
	const [refundPolicy, setRefundPolicy] = useState(initialPolicy.refund_policy || '')
	const [returnWindow, setReturnWindow] = useState(initialPolicy.return_policy ? 'none' : '')
	const [returnCustom, setReturnCustom] = useState('')
	const [refundTimeline, setRefundTimeline] = useState(initialPolicy.refund_policy ? 'none' : '')
	const [refundCustom, setRefundCustom] = useState('')
	const [refundDetails, setRefundDetails] = useState(initialPolicy.refund_details || '')
	const [refundMethods, setRefundMethods] = useState(
		Array.isArray(initialPolicy.refund_methods) ? initialPolicy.refund_methods.filter(Boolean).map(String) : []
	)
	const [methodDraft, setMethodDraft] = useState('')
	const [saving, setSaving] = useState(false)
	const [error, setError] = useState('')

	function addMethod(event) {
		event.preventDefault()
		const name = methodDraft.trim()
		setError('')
		if (!name) return
		if (refundMethods.some((method) => method.toLowerCase() === name.toLowerCase())) {
			setMethodDraft('')
			return
		}
		if (refundMethods.length >= 10) {
			setError('You can add up to 10 refund methods.')
			return
		}
		setRefundMethods((current) => [...current, name.slice(0, 80)])
		setMethodDraft('')
	}

	function removeMethod(name) {
		setRefundMethods((current) => current.filter((method) => method !== name))
	}

	async function handleSave(event) {
		event.preventDefault()
		setError('')
		if (!returnWindow || !refundTimeline) {
			setError('Choose your return window and your refund timeline.')
			return
		}
		for (const [choice, custom, label] of [[returnWindow, returnCustom, 'return window'], [refundTimeline, refundCustom, 'refund timeline']]) {
			if (choice === 'custom' && !(Number(custom) >= 1 && Number(custom) <= 365)) {
				setError(`Enter the number of days for your ${label} (1 to 365).`)
				return
			}
		}
		const returnText = [windowSentence(returnWindow, returnCustom, RETURN_SENTENCE), returnPolicy.trim()].filter(Boolean).join(' ')
		const refundText = [windowSentence(refundTimeline, refundCustom, REFUND_SENTENCE), refundPolicy.trim()].filter(Boolean).join(' ')
		if (!returnText || !refundText) {
			setError('Add the conditions for your return and refund policies.')
			return
		}
		for (const [label, text] of [['Return policy', returnText], ['Refund policy', refundText], ['Refund details', refundDetails.trim()]]) {
			if (text.length > MAX_POLICY_LENGTH) {
				setError(`${label} must be ${MAX_POLICY_LENGTH} characters or fewer.`)
				return
			}
		}
		setSaving(true)
		try {
			const data = await saveMerchantPolicy({
				return_policy: returnText,
				refund_policy: refundText,
				refund_details: refundDetails.trim(),
				refund_methods: refundMethods,
			})
			onSaved?.(data)
		} catch (requestError) {
			setError(requestError.message || 'Could not save the policies. Try again.')
		} finally {
			setSaving(false)
		}
	}

	return (
		<section className="policy-gate-card" role="dialog" aria-modal="true" aria-labelledby="policy-gate-title">
			<div className="policy-gate-head">
				<h2 id="policy-gate-title">Return and refund policies</h2>
				<p>Your customers see these before they pay. They are saved to your account and can be edited later in Settings.</p>
			</div>
			<form onSubmit={handleSave}>
				<fieldset className="policy-gate-group">
					<legend>Returns</legend>
					<div className="policy-gate-row">
						<label className="policy-gate-field">
							<span>Return window *</span>
							<select value={returnWindow} onChange={(event) => { setReturnWindow(event.target.value); setError('') }} disabled={saving}>
								<option value="" disabled>Select a window</option>
								{RETURN_WINDOWS.map((days) => <option key={days} value={days}>{days} days from delivery</option>)}
								<option value="custom">Custom</option>
								<option value="none">No fixed window</option>
							</select>
						</label>
						{returnWindow === 'custom' ? (
							<label className="policy-gate-field">
								<span>Number of days *</span>
								<input type="number" min="1" max="365" inputMode="numeric" value={returnCustom} onChange={(event) => { setReturnCustom(event.target.value); setError('') }} placeholder="e.g. 45" disabled={saving} />
							</label>
						) : null}
					</div>
					<label className="policy-gate-field">
						<span>Return conditions{returnWindow === 'none' ? ' *' : ''}</span>
						<textarea
							rows={3}
							maxLength={MAX_POLICY_LENGTH}
							value={returnPolicy}
							onChange={(event) => { setReturnPolicy(event.target.value); setError('') }}
							placeholder="Unused items in original packaging. Contact us with your order ID to start a return."
							disabled={saving}
						/>
						{MAX_POLICY_LENGTH - returnPolicy.length < 500 ? <small>{MAX_POLICY_LENGTH - returnPolicy.length} characters left</small> : null}
					</label>
				</fieldset>
				<fieldset className="policy-gate-group">
					<legend>Refunds</legend>
					<div className="policy-gate-row">
						<label className="policy-gate-field">
							<span>Refund timeline *</span>
							<select value={refundTimeline} onChange={(event) => { setRefundTimeline(event.target.value); setError('') }} disabled={saving}>
								<option value="" disabled>Select a timeline</option>
								{REFUND_TIMELINES.map((days) => <option key={days} value={days}>Within {days} working days</option>)}
								<option value="custom">Custom</option>
								<option value="none">No fixed timeline</option>
							</select>
						</label>
						{refundTimeline === 'custom' ? (
							<label className="policy-gate-field">
								<span>Number of working days *</span>
								<input type="number" min="1" max="365" inputMode="numeric" value={refundCustom} onChange={(event) => { setRefundCustom(event.target.value); setError('') }} placeholder="e.g. 14" disabled={saving} />
							</label>
						) : null}
					</div>
					<label className="policy-gate-field">
						<span>Refund conditions{refundTimeline === 'none' ? ' *' : ''}</span>
						<textarea
							rows={3}
							maxLength={MAX_POLICY_LENGTH}
							value={refundPolicy}
							onChange={(event) => { setRefundPolicy(event.target.value); setError('') }}
							placeholder="Refunds are issued after the returned item is received and checked."
							disabled={saving}
						/>
						{MAX_POLICY_LENGTH - refundPolicy.length < 500 ? <small>{MAX_POLICY_LENGTH - refundPolicy.length} characters left</small> : null}
					</label>
				<div className="policy-gate-field">
					<span id="policy-methods-label">Refund methods you offer (optional)</span>
					<div className="policy-method-row" role="group" aria-labelledby="policy-methods-label">
						<input
							type="text"
							maxLength={80}
							value={methodDraft}
							onChange={(event) => { setMethodDraft(event.target.value); setError('') }}
							placeholder="e.g. store credit, cashback, bank transfer"
							disabled={saving}
						/>
						<button type="button" className="policy-method-add" onClick={addMethod} disabled={saving || !methodDraft.trim()}>Add</button>
					</div>
					{refundMethods.length > 0 ? (
						<ul className="policy-method-list">
							{refundMethods.map((method) => (
								<li key={method}>
									<span>{method}</span>
									<button type="button" aria-label={`Remove ${method}`} onClick={() => removeMethod(method)} disabled={saving}>×</button>
								</li>
							))}
						</ul>
					) : null}
				</div>
				</fieldset>
				<label className="policy-gate-field">
					<span>Refund details by situation (optional)</span>
					<textarea
						rows={4}
						maxLength={MAX_POLICY_LENGTH}
						value={refundDetails}
						onChange={(event) => { setRefundDetails(event.target.value); setError('') }}
						placeholder="Damaged item: full refund to the original payment method. Changed mind: store credit."
						disabled={saving}
					/>
					{MAX_POLICY_LENGTH - refundDetails.length < 500 ? <small>{MAX_POLICY_LENGTH - refundDetails.length} characters left</small> : null}
				</label>
				<ErrorToast message={error} onClose={() => setError('')} />
				<div className="policy-gate-actions">
					<button type="submit" className="policy-gate-save" disabled={saving}>
						{saving ? 'Saving...' : 'Save and continue'}
					</button>
				</div>
			</form>
		</section>
	)
}

export default RefundPolicyModal
