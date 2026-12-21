import ErrorToast from './ErrorToast'
import { useState } from 'react'
import { saveMerchantPolicy } from '../api/merchant'

const MAX_POLICY_LENGTH = 5000

// Blocking gate shown on first dashboard entry when the merchant has no
// policies yet. Return and refund policies are captured as separate sections,
// plus the refund methods the merchant offers (their own names, e.g. store
// credit, cashback) and situation-wise refund details. No close, backdrop
// dismiss or Escape handling on purpose: saving is the only way forward.
function RefundPolicyModal({ initialPolicy = {}, onSaved }) {
	const [returnPolicy, setReturnPolicy] = useState(initialPolicy.return_policy || '')
	const [refundPolicy, setRefundPolicy] = useState(initialPolicy.refund_policy || '')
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
		if (!returnPolicy.trim() || !refundPolicy.trim()) {
			setError('Write both your return policy and your refund policy before continuing.')
			return
		}
		for (const [label, text] of [['Return policy', returnPolicy.trim()], ['Refund policy', refundPolicy.trim()], ['Refund details', refundDetails.trim()]]) {
			if (text.length > MAX_POLICY_LENGTH) {
				setError(`${label} must be ${MAX_POLICY_LENGTH} characters or fewer.`)
				return
			}
		}
		setSaving(true)
		try {
			const data = await saveMerchantPolicy({
				return_policy: returnPolicy.trim(),
				refund_policy: refundPolicy.trim(),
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
				<span className="policy-gate-eyebrow">One last step</span>
				<h2 id="policy-gate-title">Add your return &amp; refund policies</h2>
				<p>Most merchants have separate policies for returns and refunds. Write yours below — they will be saved to your account and shown on the Settings page.</p>
			</div>
			<form onSubmit={handleSave}>
				<label className="policy-gate-field">
					<span>Return policy *</span>
					<textarea
						rows={5}
						maxLength={MAX_POLICY_LENGTH}
						value={returnPolicy}
						onChange={(event) => { setReturnPolicy(event.target.value); setError('') }}
						placeholder="e.g. Unused items in original packaging can be returned within 7 days of delivery. To request a return, contact us with your order ID..."
						disabled={saving}
					/>
					<small>{MAX_POLICY_LENGTH - returnPolicy.length} characters left</small>
				</label>
				<label className="policy-gate-field">
					<span>Refund policy *</span>
					<textarea
						rows={5}
						maxLength={MAX_POLICY_LENGTH}
						value={refundPolicy}
						onChange={(event) => { setRefundPolicy(event.target.value); setError('') }}
						placeholder="e.g. Approved refunds are issued within 5 working days of receiving the returned item..."
						disabled={saving}
					/>
					<small>{MAX_POLICY_LENGTH - refundPolicy.length} characters left</small>
				</label>
				<div className="policy-gate-field">
					<span id="policy-methods-label">Refund methods you offer</span>
					<div className="policy-method-row" role="group" aria-labelledby="policy-methods-label">
						<input
							type="text"
							maxLength={80}
							value={methodDraft}
							onChange={(event) => { setMethodDraft(event.target.value); setError('') }}
							placeholder="e.g. store credit, cashback, bank transfer"
							disabled={saving}
						/>
						<button type="button" className="issue-btn" onClick={addMethod} disabled={saving || !methodDraft.trim()}>Add</button>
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
				<label className="policy-gate-field">
					<span>Situation-wise refund details</span>
					<textarea
						rows={4}
						maxLength={MAX_POLICY_LENGTH}
						value={refundDetails}
						onChange={(event) => { setRefundDetails(event.target.value); setError('') }}
						placeholder="e.g. Damaged item: full refund to source. Changed mind: store credit only..."
						disabled={saving}
					/>
					<small>{MAX_POLICY_LENGTH - refundDetails.length} characters left</small>
				</label>
				<ErrorToast message={error} onClose={() => setError('')} />
				<div className="policy-gate-actions">
					<button type="submit" className="issue-btn" disabled={saving || !returnPolicy.trim() || !refundPolicy.trim()}>
						{saving ? 'Saving...' : 'Save and continue'}
					</button>
				</div>
			</form>
		</section>
	)
}

export default RefundPolicyModal
