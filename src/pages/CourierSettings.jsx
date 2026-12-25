import { Fragment, useEffect, useRef, useState } from 'react'
import { getCheckoutSessions, getCourierPreferences, getMerchantBranding, getMerchantPolicy, saveCourierPreferences, saveMerchantBranding, saveMerchantPolicy } from '../api/merchant'
import { REFUND_SENTENCE, REFUND_TIMELINES, RETURN_SENTENCE, RETURN_WINDOWS, splitPolicy, windowSentence } from '../utils/policyWindow'
import { API_BASE_URL } from '../api/client'
import { BLUE_DART_PLANS, COURIERS } from '../constants/couriers'
import { getUser } from '../utils/storage'
import { BUTTON_THEMES, readStoredButtonTheme } from '../constants/buttonThemes'
import { readStoredStorePlatform, storeStorePlatform } from '../constants/storePlatforms'
import { StorePlatformPicker, StorePlatformSummary, WordPressPluginPanel, ShopifyPanel } from '../components/StoreIntegration'
import { CourierLogoCell } from '../components/CourierLogo'
import chromeLogo from '../assets/platforms/chrome-logo.svg'
import escrosafeLogo from '../assets/escrosafe-logo.png'
import noLogoIcon from '../assets/no-logo.svg'
import ErrorToast from '../components/ErrorToast'
import Toast from '../components/Toast'
import toastStack from '../utils/toastStack'
import { createPortal } from 'react-dom'

const EXTENSION_STORE_URL = import.meta.env.VITE_SECUREPAY_EXTENSION_URL || 'https://chromewebstore.google.com/detail/ceipgcbdcajfpledhnnafgodaajgfkog?utm_source=item-share-cb'
// In local development the public button, checkout and API proxy all run on
// the current Vite origin. Production keeps using the explicitly configured
// Escrosafe domains from .env.production.
const LOCAL_DEVELOPMENT_ORIGIN = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173'
const SECUREPAY_PUBLIC_ORIGIN = import.meta.env.VITE_SECUREPAY_PUBLIC_ORIGIN || (import.meta.env.DEV ? LOCAL_DEVELOPMENT_ORIGIN : 'https://merchant.escrosafe.com')
const SECUREPAY_API_URL = API_BASE_URL || (import.meta.env.DEV ? LOCAL_DEVELOPMENT_ORIGIN : 'https://api.escrosafe.com')
const SECUREPAY_BUTTON_SCRIPT_URL = import.meta.env.VITE_SECUREPAY_BUTTON_URL || `${SECUREPAY_PUBLIC_ORIGIN}/button.js`
const SECUREPAY_CHECKOUT_URL = import.meta.env.VITE_SECUREPAY_CHECKOUT_URL || `${SECUREPAY_PUBLIC_ORIGIN}/checkout`
const SECUREPAY_SESSION_API_URL = import.meta.env.VITE_SECUREPAY_SESSION_API_URL || `${SECUREPAY_API_URL}/payments/v1/checkout-sessions/`
const SECUREPAY_BUTTON_CONFIG_URL = import.meta.env.VITE_SECUREPAY_BUTTON_CONFIG_URL || `${SECUREPAY_API_URL}/payments/v1/button-config/`

const SECUREPAY_BUTTON_LOGO_URL = new URL('escrosafe-logo.png', SECUREPAY_BUTTON_SCRIPT_URL).toString()
const SECUREPAY_SHORT_BUTTON_LOGO_URL = new URL('short-logo-new.png', SECUREPAY_BUTTON_SCRIPT_URL).toString()

function buildSecurePayButtonSnippet(merchantKey, brand) {
	// Snapshot of section 06: the pasted button looks exactly like the
	// dashboard preview, with no extra setup on the store.
	brand = brand || {}
	const text = (brand.button_text || 'Pay with EscroSafe')
	const subtext = (brand.button_subtext || 'Secure UPI payment, held until delivery')
	const color = (brand.button_color || '#eef1f0')
	const textColor = (brand.button_text_color || '#173d38')
	const subtextColor = (brand.button_subtext_color || '#5b6f6a')
	const width = (brand.button_width || 'full')
	const logo = (brand.button_logo || 'long')
	const logoUrl = logo === 'short' ? SECUREPAY_SHORT_BUTTON_LOGO_URL : SECUREPAY_BUTTON_LOGO_URL
	return `<script src="${SECUREPAY_BUTTON_SCRIPT_URL}" data-merchant-key="${merchantKey || 'sp_live_xxx'}" data-checkout-url="${SECUREPAY_CHECKOUT_URL}" data-session-api-url="${SECUREPAY_SESSION_API_URL}" data-config-api-url="${SECUREPAY_BUTTON_CONFIG_URL}" data-button-text="${text}" data-button-subtext="${subtext}" data-button-color="${color}" data-button-text-color="${textColor}" data-button-subtext-color="${subtextColor}" data-button-width="${width}" data-button-logo="${logo}" data-button-logo-url="${logoUrl}"></script>`
}

function CourierSettings() {
	const user = getUser()
	const [merchantKey, setMerchantKey] = useState(() => user?.merchant_key || user?.merchantKey || user?.publishable_key || '')
	const [loading, setLoading] = useState(true)
	const [saving, setSaving] = useState(false)
	const [selectedCouriers, setSelectedCouriers] = useState([])
	const [blueDartPlan, setBlueDartPlan] = useState('')
	const [isEditingCouriers, setIsEditingCouriers] = useState(false)
	const [draftCouriers, setDraftCouriers] = useState([])
	const [draftBlueDartPlan, setDraftBlueDartPlan] = useState('')
	const [message, setMessage] = useState('')
	const [error, setError] = useState('')
	const [testWebsiteUrl, setTestWebsiteUrl] = useState('')
	const [latestTestSession, setLatestTestSession] = useState(null)
	const [testCheckLoading, setTestCheckLoading] = useState(false)
	const [testIntegrationMessage, setTestIntegrationMessage] = useState('')
	const [buttonTheme] = useState(readStoredButtonTheme)
	const [storePlatform, setStorePlatform] = useState(readStoredStorePlatform)
	const [changingPlatform, setChangingPlatform] = useState(false)
	const [returnPolicy, setReturnPolicy] = useState('')
	const [refundPolicy, setRefundPolicy] = useState('')
	const [refundDetails, setRefundDetails] = useState('')
	const [refundMethods, setRefundMethods] = useState([])
	const [returnDraft, setReturnDraft] = useState('')
	const [refundDraft, setRefundDraft] = useState('')
	const [returnWindow, setReturnWindow] = useState('')
	const [returnCustom, setReturnCustom] = useState('')
	const [refundTimeline, setRefundTimeline] = useState('')
	const [refundCustom, setRefundCustom] = useState('')
	const [detailsDraft, setDetailsDraft] = useState('')
	const [methodDraft, setMethodDraft] = useState('')
	const [policyLoading, setPolicyLoading] = useState(true)
	const [policySaving, setPolicySaving] = useState(false)
	const [isEditingPolicy, setIsEditingPolicy] = useState(false)
	const [policyMessage, setPolicyMessage] = useState('')
	const policyMessageTimer = useRef(null)
	const [toast, setToast] = useState('')
	const [toastTitle, setToastTitle] = useState('Saved')
	const toastTimer = useRef(null)

	function showToast(text, title = 'Saved') {
		setToastTitle(title)
		setToast(text)
		if (toastTimer.current) window.clearTimeout(toastTimer.current)
		toastTimer.current = window.setTimeout(() => setToast(''), 2500)
	}

	function dismissToast() {
		if (toastTimer.current) window.clearTimeout(toastTimer.current)
		setToast('')
	}
	const [policyError, setPolicyError] = useState('')
	const [branding, setBranding] = useState({ button_text: '', button_subtext: '', button_color: '', button_icon_url: '', button_text_color: '', button_subtext_color: '', button_width: '', button_logo: '' })
	const [brandingDraft, setBrandingDraft] = useState({ button_text: '', button_subtext: '', button_color: '', button_icon_url: '', button_text_color: '', button_subtext_color: '', button_width: '', button_logo: '' })
	const [brandingLoading, setBrandingLoading] = useState(true)
	const [brandingSaving, setBrandingSaving] = useState(false)
	const [isEditingBranding, setIsEditingBranding] = useState(false)
	const [brandingMessage, setBrandingMessage] = useState('')
	const brandingMessageTimer = useRef(null)
	const [brandingError, setBrandingError] = useState('')
	const brandingPreview = {
		button_text: (isEditingBranding ? brandingDraft.button_text : branding.button_text).trim() || 'Pay with EscroSafe',
		button_subtext: (isEditingBranding ? brandingDraft.button_subtext : branding.button_subtext).trim() || 'Secure UPI payment, held until delivery',
		button_color: (isEditingBranding ? brandingDraft.button_color : branding.button_color).trim() || '#eef1f0',
		button_text_color: (isEditingBranding ? brandingDraft.button_text_color : branding.button_text_color).trim() || '#173d38',
		button_subtext_color: (isEditingBranding ? brandingDraft.button_subtext_color : branding.button_subtext_color).trim() || '#5b6f6a',
		button_width: (isEditingBranding ? brandingDraft.button_width : branding.button_width) || 'full',
		button_logo: (isEditingBranding ? brandingDraft.button_logo : branding.button_logo) || 'long',
	}
	const brandingLogoUrl = brandingPreview.button_logo === 'short' ? SECUREPAY_SHORT_BUTTON_LOGO_URL : escrosafeLogo
	const activeTheme = BUTTON_THEMES.find((theme) => theme.key === buttonTheme) || BUTTON_THEMES[0]
	const securePayButtonSnippet = buildSecurePayButtonSnippet(merchantKey, branding)

	// Used by the colour picker (switched off for now):
	// function chooseButtonTheme(key) {
	// 	setButtonTheme(key)
	// 	storeButtonTheme(key)
	// }

	useEffect(() => {
		getCourierPreferences()
			.then((data) => {
				if (data.merchant_key) setMerchantKey(data.merchant_key)
				const preferences = data.courier_preferences || {}
				setSelectedCouriers(Array.isArray(preferences.couriers) ? preferences.couriers : [])
				setBlueDartPlan(preferences.blue_dart_plan || '')
			})
			.catch((requestError) => setError(requestError.message || 'Could not load courier settings.'))
			.finally(() => setLoading(false))
	}, [])

	useEffect(() => {
		getMerchantPolicy()
			.then((data) => {
				setReturnPolicy(String(data.return_policy || ''))
				setRefundPolicy(String(data.refund_policy || ''))
				setRefundDetails(String(data.refund_details || ''))
				setRefundMethods(Array.isArray(data.refund_methods) ? data.refund_methods.filter(Boolean).map(String) : [])
			})
			.catch((requestError) => setPolicyError(requestError.message || 'Could not load refund policy.'))
			.finally(() => setPolicyLoading(false))
	}, [])

	useEffect(() => {
		getMerchantBranding()
			.then((data) => {
				const saved = {
					button_text: String(data.button_text || ''),
					button_subtext: String(data.button_subtext || ''),
					button_color: String(data.button_color || ''),
					button_icon_url: String(data.button_icon_url || ''),
					button_text_color: String(data.button_text_color || ''),
					button_subtext_color: String(data.button_subtext_color || ''),
					button_width: String(data.button_width || ''),
					button_logo: String(data.button_logo || ''),
				}
				setBranding(saved)
				setBrandingDraft(saved)
			})
			.catch((requestError) => setBrandingError(requestError.message || 'Could not load button branding.'))
			.finally(() => setBrandingLoading(false))
	}, [])

	useEffect(() => () => {
		if (policyMessageTimer.current) window.clearTimeout(policyMessageTimer.current)
		if (brandingMessageTimer.current) window.clearTimeout(brandingMessageTimer.current)
		if (toastTimer.current) window.clearTimeout(toastTimer.current)
	}, [])

	function startCourierEdit() {
		setError('')
		setMessage('')
		setDraftCouriers(selectedCouriers)
		setDraftBlueDartPlan(blueDartPlan)
		setIsEditingCouriers(true)
	}
	function cancelCourierEdit() {
		setError('')
		setDraftCouriers(selectedCouriers)
		setDraftBlueDartPlan(blueDartPlan)
		setIsEditingCouriers(false)
	}
	function toggleCourier(key) {
		setError('')
		setMessage('')
		setDraftCouriers((current) => {
			if (current.includes(key)) {
				if (key === 'blue_dart') setDraftBlueDartPlan('')
				return current.filter((courier) => courier !== key)
			}
			return [...current, key]
		})
	}

	async function handleCourierSave(event) {
		event.preventDefault()
		setError('')
		setMessage('')

		if (!draftCouriers.length) return setError('Select at least one courier partner.')
		if (draftCouriers.includes('blue_dart') && !draftBlueDartPlan) return setError('Choose a Blue Dart service plan.')
		if (draftBlueDartPlan === 'basic') return setError('EscroSafe supports only OTP-enabled Blue Dart plans.')

		setSaving(true)
		try {
			await saveCourierPreferences({ couriers: draftCouriers, blue_dart_plan: draftBlueDartPlan })
			setSelectedCouriers(draftCouriers)
			setBlueDartPlan(draftBlueDartPlan)
			setIsEditingCouriers(false)
			showToast('Courier partners updated successfully.')
			window.dispatchEvent(new Event('securepay-courier-settings-updated'))
		} catch (requestError) {
			setError(requestError.message || 'Could not update courier settings.')
		} finally {
			setSaving(false)
		}
	}

	function chooseStorePlatform(key) {
		setStorePlatform(key)
		storeStorePlatform(key)
		setChangingPlatform(false)
	}

	function startPolicyEdit() {
		setPolicyError('')
		setPolicyMessage('')
		for (const [text, template, options, setChoice, setCustom, setDraft] of [
			[returnPolicy, RETURN_SENTENCE, RETURN_WINDOWS, setReturnWindow, setReturnCustom, setReturnDraft],
			[refundPolicy, REFUND_SENTENCE, REFUND_TIMELINES, setRefundTimeline, setRefundCustom, setRefundDraft],
		]) {
			const { days, conditions } = splitPolicy(text, template)
			const isListed = options.includes(days)
			setChoice(days ? (isListed ? days : 'custom') : text ? 'none' : '')
			setCustom(days && !isListed ? days : '')
			setDraft(conditions)
		}
		setDetailsDraft(refundDetails)
		setMethodDraft('')
		setIsEditingPolicy(true)
	}

	function addPolicyMethod() {
		const name = methodDraft.trim()
		setPolicyError('')
		if (!name) return
		if (refundMethods.some((method) => method.toLowerCase() === name.toLowerCase())) {
			setMethodDraft('')
			return
		}
		if (refundMethods.length >= 10) {
			setPolicyError('You can add up to 10 refund methods.')
			return
		}
		setRefundMethods((current) => [...current, name.slice(0, 80)])
		setMethodDraft('')
	}

	function removePolicyMethod(name) {
		setRefundMethods((current) => current.filter((method) => method !== name))
	}

	async function savePolicy(event) {
		event.preventDefault()
		setPolicyError('')
		setPolicyMessage('')
		if (!returnWindow || !refundTimeline) return setPolicyError('Choose your return window and your refund timeline.')
		for (const [choice, custom, label] of [[returnWindow, returnCustom, 'return window'], [refundTimeline, refundCustom, 'refund timeline']]) {
			if (choice === 'custom' && !(Number(custom) >= 1 && Number(custom) <= 365)) return setPolicyError(`Enter the number of days for your ${label} (1 to 365).`)
		}
		const returnText = [windowSentence(returnWindow, returnCustom, RETURN_SENTENCE), returnDraft.trim()].filter(Boolean).join(' ')
		const refundText = [windowSentence(refundTimeline, refundCustom, REFUND_SENTENCE), refundDraft.trim()].filter(Boolean).join(' ')
		if (!returnText || !refundText) return setPolicyError('Add the conditions for your return and refund policies.')
		if (returnText.length > 5000 || refundText.length > 5000) return setPolicyError('Each policy must be 5000 characters or fewer.')
		setPolicySaving(true)
		try {
			const data = await saveMerchantPolicy({
				return_policy: returnText,
				refund_policy: refundText,
				refund_details: detailsDraft.trim(),
				refund_methods: refundMethods,
			})
			setReturnPolicy(String(data.return_policy || ''))
			setRefundPolicy(String(data.refund_policy || ''))
			setRefundDetails(String(data.refund_details || ''))
			setRefundMethods(Array.isArray(data.refund_methods) ? data.refund_methods.filter(Boolean).map(String) : [])
			setIsEditingPolicy(false)
			setPolicyMessage('Return & refund policies saved.')
			if (policyMessageTimer.current) window.clearTimeout(policyMessageTimer.current)
			policyMessageTimer.current = window.setTimeout(() => setPolicyMessage(''), 3000)
		} catch (requestError) {
			setPolicyError(requestError.message || 'Could not save policies.')
		} finally {
			setPolicySaving(false)
		}
	}

	function startBrandingEdit() {
		setBrandingError('')
		setBrandingMessage('')
		setBrandingDraft({ ...branding })
		setIsEditingBranding(true)
	}

	function cancelBrandingEdit() {
		setBrandingError('')
		setBrandingDraft({ ...branding })
		setIsEditingBranding(false)
	}

		const BRANDING_TEMPLATES = [
		{ key: 'standard-1', label: 'Standard 1', button_text: 'Pay with EscroSafe', button_subtext: 'Secure UPI payment, held until delivery', button_logo: 'long', button_width: 'full' },
		{ key: 'standard-2', label: 'Standard 2', button_text: 'Pay via EscroSafe secure UPI', button_subtext: 'Funds will be held by our RBI regulated aggregator until delivery', button_logo: 'short', button_width: 'full' },
		{ key: 'standard-3', label: 'Standard 3', button_text: 'Pay securely', button_subtext: 'Money held until delivery', button_logo: 'short', button_width: 'compact' },
		{ key: 'standard-4', label: 'Standard 4', button_text: 'Pay now', button_subtext: 'Fast UPI checkout with EscroSafe', button_logo: 'long', button_width: 'compact' },
	]

	function applyBrandingTemplate(template) {
		setBrandingError('')
		setBrandingDraft((current) => ({ ...current, button_text: template.button_text, button_subtext: template.button_subtext, button_logo: template.button_logo, button_width: template.button_width }))
	}

	// A standard button stays marked while the draft still matches it (empty fields count as the defaults).
	function isTemplateSelected(template) {
		return (brandingDraft.button_text || 'Pay with EscroSafe') === template.button_text
			&& (brandingDraft.button_subtext || 'Secure UPI payment, held until delivery') === template.button_subtext
			&& (brandingDraft.button_logo || 'long') === template.button_logo
			&& (brandingDraft.button_width || 'full') === template.button_width
	}

	function renderColorRow(label, key, fallback) {
		const pickerValue = /^#[0-9a-fA-F]{6}$/.test(brandingDraft[key]) ? brandingDraft[key] : fallback
		return (
			<div className="settings-policy-field">
				<span>{label}</span>
				<div className="policy-method-row">
					<input type="color" style={{ width: '44px', height: '34px', padding: '2px', flex: 'none' }} value={pickerValue} onChange={(event) => { setBrandingDraft((current) => ({ ...current, [key]: event.target.value })); setBrandingError('') }} disabled={brandingSaving} aria-label={label} />
					<input type="text" style={{ width: '96px', flex: 'none' }} maxLength={7} value={brandingDraft[key]} onChange={(event) => { setBrandingDraft((current) => ({ ...current, [key]: event.target.value })); setBrandingError('') }} placeholder={fallback} disabled={brandingSaving} aria-label={`${label} hex code`} />
					<button type="button" className="issue-btn" onClick={() => setBrandingDraft((current) => ({ ...current, [key]: '' }))} disabled={brandingSaving || !brandingDraft[key]}>Reset</button>
				</div>
			</div>
		)
	}

	async function saveBranding(event) {
		event.preventDefault()
		setBrandingError('')
		setBrandingMessage('')
		const draft = {
			button_text: brandingDraft.button_text.trim().slice(0, 40),
			button_subtext: brandingDraft.button_subtext.trim().slice(0, 80),
			button_color: brandingDraft.button_color.trim(),
			button_icon_url: '',
			button_text_color: brandingDraft.button_text_color.trim(),
			button_subtext_color: brandingDraft.button_subtext_color.trim(),
			button_width: brandingDraft.button_width,
			button_logo: brandingDraft.button_logo,
		}
		for (const [label, value] of [['Button colour', draft.button_color], ['Text colour', draft.button_text_color], ['Subtext colour', draft.button_subtext_color]]) {
			if (value && !/^#[0-9a-fA-F]{6}$/.test(value)) {
				return setBrandingError(`${label} must be a hex code like #173d38. Pick from the mixer or type a code.`)
			}
		}
		setBrandingSaving(true)
		try {
			const data = await saveMerchantBranding(draft)
			const saved = {
				button_text: String(data.button_text || ''),
				button_subtext: String(data.button_subtext || ''),
				button_color: String(data.button_color || ''),
				button_icon_url: String(data.button_icon_url || ''),
				button_text_color: String(data.button_text_color || ''),
				button_subtext_color: String(data.button_subtext_color || ''),
				button_width: String(data.button_width || ''),
				button_logo: String(data.button_logo || ''),
			}
			setBranding(saved)
			setBrandingDraft(saved)
			setIsEditingBranding(false)
			setBrandingMessage('Button branding saved.')
			if (brandingMessageTimer.current) window.clearTimeout(brandingMessageTimer.current)
			brandingMessageTimer.current = window.setTimeout(() => setBrandingMessage(''), 3000)
		} catch (requestError) {
			setBrandingError(requestError.message || 'Could not save button branding.')
		} finally {
			setBrandingSaving(false)
		}
	}

	async function copyButtonSnippet() {
		if (!merchantKey) {
			setError('Your merchant key is still loading. Refresh Account Settings and try again.')
			return
		}
		try {
			await navigator.clipboard.writeText(securePayButtonSnippet)
			showToast('Button code copied. Paste it on your checkout page.', 'Copied')
		} catch {
			setError('Could not copy the code. Allow clipboard access and try again.')
		}
	}

	function openTestWebsite() {
		setTestIntegrationMessage('')
		try {
			const url = new URL(testWebsiteUrl)
			if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Enter a complete http:// or https:// website URL.')
			window.open(url.toString(), '_blank', 'noopener,noreferrer')
		} catch (urlError) {
			setTestIntegrationMessage(urlError.message || 'Enter a valid website URL.')
		}
	}

	async function refreshIntegrationTest() {
		setTestCheckLoading(true)
		setTestIntegrationMessage('')
		try {
			const data = await getCheckoutSessions()
			const latest = (data.results || []).find((session) => session.test_mode) || null
			setLatestTestSession(latest)
			setTestIntegrationMessage(latest ? 'Latest custom website test loaded.' : 'No test session found yet. Complete a test from your website first.')
		} catch (requestError) {
			setTestIntegrationMessage(requestError.message || 'Could not check the latest integration test.')
		} finally {
			setTestCheckLoading(false)
		}
	}

	return (
		<section className="courier-settings-page">
			<div className="dashboard-hero courier-settings-hero">
				<div>
					<p className="dashboard-eyebrow">
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.5a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.73l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z" />
							<circle cx="12" cy="12" r="3" />
						</svg>
						Account settings
					</p>
					<h2 className="dashboard-title">Merchant account settings</h2>
					<p>Manage courier partners, your store connection, return policies and the pay button for your EscroSafe workspace.</p>
				</div>
			</div>

			{toast ? createPortal(
				<Toast tone="success" title={toastTitle} message={toast} onClose={dismissToast} />,
				toastStack(),
			) : null}
			<div className="courier-settings-panel settings-section-card">
				<div className="settings-section-head">
					<div>
						<span>01</span>
						<h3>Courier options</h3>
						<p>Update the courier partners your business currently uses for shipment tracking and delivery checks.</p>
					</div>
					{!isEditingCouriers && !loading ? (
						<button type="button" className="settings-extension-link is-primary" onClick={startCourierEdit}>
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.17 6.81a1 1 0 0 0-3.98-3.98L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5Z" /><path d="m15 5 4 4" /></svg>
							Edit
						</button>
					) : null}
				</div>
				{loading ? <p className="courier-setup-loading">Loading courier settings...</p> : !isEditingCouriers ? (
					<div className="courier-selected-view">
						<p className="courier-view-label">Selected partners</p>
						{selectedCouriers.length ? (
							<div className="courier-option-grid is-readonly">
								{COURIERS.filter((courier) => selectedCouriers.includes(courier.key)).map((courier) => (
									<div className="courier-option is-selected is-readonly" key={courier.key}>
										<CourierLogoCell courier={courier.label} />
										<span className="sr-only">{courier.label}</span>
									</div>
								))}
							</div>
						) : (
							<p className="courier-setup-empty">No courier partners selected yet.</p>
						)}
						<ErrorToast message={error} onClose={() => setError('')} />
					</div>
				) : (
					<form onSubmit={handleCourierSave}>
						<fieldset className="courier-options">
							<legend>Choose courier partners</legend>
							<div className="courier-option-grid">
								{COURIERS.map((courier) => (
									<label className={`courier-option ${draftCouriers.includes(courier.key) ? 'is-selected' : ''}`} key={courier.key}>
										<input type="checkbox" checked={draftCouriers.includes(courier.key)} onChange={() => toggleCourier(courier.key)} />
										<CourierLogoCell courier={courier.label} />
										<span className="sr-only">{courier.label}</span>
									</label>
								))}
							</div>
						</fieldset>

						{draftCouriers.includes('blue_dart') && (
							<fieldset className="blue-dart-plans">
								<legend>Blue Dart service plan</legend>
								<p className="field-help">EscroSafe requires OTP-enabled plans for delivery verification.</p>
								<div className="plan-list">
									{BLUE_DART_PLANS.map((plan) => (
										<label className={`plan-option ${draftBlueDartPlan === plan.key ? 'is-selected' : ''} ${!plan.supported ? 'is-unavailable' : ''}`} key={plan.key}>
											<input type="radio" name="blue-dart-plan-settings" checked={draftBlueDartPlan === plan.key} onChange={() => { setDraftBlueDartPlan(plan.key); setError(plan.supported ? '' : 'EscroSafe supports only OTP-enabled Blue Dart plans.') }} />
											<span><strong>{plan.label}</strong><small>{plan.description}</small></span>
										</label>
									))}
								</div>
							</fieldset>
						)}

						<ErrorToast message={error} onClose={() => setError('')} />
						{message && <p className="courier-settings-success" role="status">{message}</p>}
						<div className="courier-settings-actions">
							<button type="button" onClick={cancelCourierEdit} disabled={saving}>Cancel</button>
							<button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
						</div>
					</form>
				)}
			</div>

			<div className="settings-section-card settings-info-section settings-store-section">
				<div className="settings-section-head">
					<div>
						<span>02</span>
						<h3>Connect your store</h3>
						<p>Tell us how your website is built and we will show the right way to add the Pay with EscroSafe button.</p>
					</div>
				</div>
				<div className={storePlatform === 'manual' && !changingPlatform ? 'settings-store-columns' : undefined}>
					{changingPlatform ? (
						<>
							<StorePlatformPicker value={storePlatform} onChange={chooseStorePlatform} />
							<button type="button" className="store-platform-change" onClick={() => setChangingPlatform(false)}>Cancel</button>
						</>
					) : (
						<StorePlatformSummary value={storePlatform} description={storePlatform === 'manual' ? 'Copy the code and paste it on your checkout page where the button should appear.' : ''} action={<button type="button" className="store-platform-change" onClick={() => setChangingPlatform(true)}>Change website type</button>} />
					)}
					{storePlatform === 'manual' ? (
						<div className="settings-embed-row">
							<div className="settings-embed-preview" aria-label="Button preview">
								<div className="settings-pay-button-preview" style={{ '--sp-bg': activeTheme.bg, '--sp-border': activeTheme.border }}>
									<span>Pay with</span>
									<img src={SECUREPAY_BUTTON_LOGO_URL} alt="EscroSafe" />
								</div>
								<small style={{ color: brandingPreview.button_subtext_color }}>{brandingPreview.button_subtext}</small>
							</div>
							<button type="button" className="settings-embed-copy" onClick={copyButtonSnippet} disabled={!merchantKey}>
								<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="7" y="7" width="9" height="9" rx="2" /><path d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" /></svg>
								Copy code
							</button>
						</div>
					) : storePlatform === 'shopify' ? (
						<ShopifyPanel merchantKey={merchantKey} apiUrl={SECUREPAY_API_URL} theme={activeTheme} logoUrl={SECUREPAY_BUTTON_LOGO_URL} />
					) : (
						<WordPressPluginPanel platform={storePlatform} merchantKey={merchantKey} apiUrl={SECUREPAY_API_URL} scriptUrl={SECUREPAY_BUTTON_SCRIPT_URL} theme={activeTheme} logoUrl={SECUREPAY_BUTTON_LOGO_URL} />
					)}
				</div>
			</div>

			{storePlatform === 'manual' ? (
				<section className="settings-section-card settings-test-card" aria-labelledby="custom-site-test-title">
					<div>
						<h3 id="custom-site-test-title">Test your website</h3>
						<p>Check the button works without creating an order or moving money.</p>
					</div>
					<ol>
						<li>Copy the code and paste it on a private test page or your checkout page.</li>
						<li>Enter that page address below and open it.</li>
						<li>Click Pay with EscroSafe, choose a result, then check it here.</li>
					</ol>
					<div className="settings-integration-test-controls">
						<label><span>Test checkout page URL</span><input type="url" value={testWebsiteUrl} onChange={(event) => setTestWebsiteUrl(event.target.value)} placeholder="https://yourstore.com/test-checkout" /></label>
						<button type="button" onClick={openTestWebsite} disabled={!testWebsiteUrl.trim()}>Open website to test</button>
						<button type="button" className="is-secondary" onClick={refreshIntegrationTest} disabled={testCheckLoading}>{testCheckLoading ? 'Checking...' : 'Check latest result'}</button>
					</div>
					{latestTestSession ? (
						<div className={`settings-integration-test-result is-${String(latestTestSession.test_status || 'not_started').toLowerCase()}`}>
							<span aria-hidden="true">{latestTestSession.test_status === 'SUCCESS' ? '✓' : 'i'}</span>
							<div><strong>{latestTestSession.test_status === 'SUCCESS' ? 'Full test passed' : latestTestSession.test_status === 'NOT_STARTED' ? 'Button connection detected' : `Test ${String(latestTestSession.test_status).toLowerCase()}`}</strong><p>{latestTestSession.source_url || 'Custom website'} · Order {latestTestSession.order_snapshot?.order_id || '-'}</p><small>{latestTestSession.test_status === 'NOT_STARTED' ? 'The button, merchant key, fields and checkout redirect worked. Complete a simulated result on the test checkout.' : 'This was a test-only session. No real order or payment was created.'}</small></div>
						</div>
					) : null}
					{testIntegrationMessage ? <p className="settings-integration-test-message" role="status">{testIntegrationMessage}</p> : null}
				</section>
			) : null}

			<div className="settings-section-card settings-info-section settings-extension-section">
				<div className="settings-section-head">
					<div>
						<span>03</span>
						<h3>Browser extension</h3>
						<p>Upload shipping labels automatically from courier websites.</p>
					</div>
					<a className="settings-extension-link is-primary" href={EXTENSION_STORE_URL} target="_blank" rel="noreferrer">
						Install extension
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></svg>
					</a>
				</div>
				<div className="settings-extension-panel">
					<span className="settings-extension-panel-icon" aria-hidden="true">
						<img src={chromeLogo} alt="" />
					</span>
					<div>
						<strong>Chrome extension</strong>
						<p>Sends the courier label PDFs you download straight to EscroSafe. Install it once in the Chrome browser you use for shipping.</p>
					</div>
				</div>
			</div>

				<div className="settings-section-card settings-info-section settings-policy-section">
			<div className="settings-section-head">
				<div>
					<span>04</span>
					<h3>Return &amp; refund policies</h3>
					<p>The terms saved on your account. You can update them any time.</p>
				</div>
				{!policyLoading && !isEditingPolicy ? (
					<button type="button" className="settings-extension-link is-primary" onClick={startPolicyEdit}>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
						{returnPolicy || refundPolicy ? 'Edit policies' : 'Add policies'}
					</button>
				) : null}
			</div>
			{policyLoading ? <p className="courier-setup-loading">Loading policies...</p> : isEditingPolicy ? (
				<form className="settings-policy-form" onSubmit={savePolicy}>
					<label className="settings-policy-field">
						<span>Return window *</span>
						<select value={returnWindow} onChange={(event) => { setReturnWindow(event.target.value); setPolicyError('') }} disabled={policySaving}>
							<option value="" disabled>Select</option>
							{RETURN_WINDOWS.map((days) => <option key={days} value={days}>{days} days from delivery</option>)}
							<option value="custom">Custom</option>
							<option value="none">No fixed window</option>
						</select>
					</label>
					{returnWindow === 'custom' ? (
						<label className="settings-policy-field">
							<span>Number of days *</span>
							<input type="number" min="1" max="365" inputMode="numeric" value={returnCustom} onChange={(event) => { setReturnCustom(event.target.value); setPolicyError('') }} disabled={policySaving} />
						</label>
					) : null}
					<label className="settings-policy-field">
						<span>Return conditions{returnWindow === 'none' ? ' *' : ''}</span>
						<textarea rows={5} maxLength={5000} value={returnDraft} onChange={(event) => { setReturnDraft(event.target.value); setPolicyError('') }} placeholder="e.g. Unused items in original packaging can be returned within 7 days of delivery..." disabled={policySaving} />
					</label>
					<label className="settings-policy-field">
						<span>Refund timeline *</span>
						<select value={refundTimeline} onChange={(event) => { setRefundTimeline(event.target.value); setPolicyError('') }} disabled={policySaving}>
							<option value="" disabled>Select</option>
							{REFUND_TIMELINES.map((days) => <option key={days} value={days}>Within {days} working days</option>)}
							<option value="custom">Custom</option>
							<option value="none">No fixed timeline</option>
						</select>
					</label>
					{refundTimeline === 'custom' ? (
						<label className="settings-policy-field">
							<span>Number of working days *</span>
							<input type="number" min="1" max="365" inputMode="numeric" value={refundCustom} onChange={(event) => { setRefundCustom(event.target.value); setPolicyError('') }} disabled={policySaving} />
						</label>
					) : null}
					<label className="settings-policy-field">
						<span>Refund conditions{refundTimeline === 'none' ? ' *' : ''}</span>
						<textarea rows={5} maxLength={5000} value={refundDraft} onChange={(event) => { setRefundDraft(event.target.value); setPolicyError('') }} placeholder="e.g. Approved refunds are issued within 5 working days..." disabled={policySaving} />
					</label>
					<div className="settings-policy-field">
						<span>Refund methods you offer</span>
						<div className="policy-method-row">
							<input type="text" maxLength={80} value={methodDraft} onChange={(event) => { setMethodDraft(event.target.value); setPolicyError('') }} placeholder="e.g. store credit, cashback, bank transfer" disabled={policySaving} />
							<button type="button" className="issue-btn" onClick={addPolicyMethod} disabled={policySaving || !methodDraft.trim()}>Add</button>
						</div>
						{refundMethods.length > 0 ? (
							<ul className="policy-method-list">
								{refundMethods.map((method) => (
									<li key={method}>
										<span>{method}</span>
										<button type="button" aria-label={`Remove ${method}`} onClick={() => removePolicyMethod(method)} disabled={policySaving}>×</button>
									</li>
								))}
							</ul>
						) : null}
					</div>
					<label className="settings-policy-field">
						<span>Situation-wise refund details</span>
						<textarea rows={4} maxLength={5000} value={detailsDraft} onChange={(event) => { setDetailsDraft(event.target.value); setPolicyError('') }} placeholder="e.g. Damaged item: full refund to source. Changed mind: store credit only..." disabled={policySaving} />
					</label>
					<ErrorToast message={policyError} onClose={() => setPolicyError('')} />
					<div className="courier-settings-actions settings-policy-actions">
						<button type="button" onClick={() => setIsEditingPolicy(false)} disabled={policySaving}>Cancel</button>
						<button type="submit" disabled={policySaving}>{policySaving ? 'Saving...' : 'Save policies'}</button>
					</div>
				</form>
			) : (
				<div className="settings-policy-view">
					{[
						['Return', returnPolicy, RETURN_SENTENCE, 'Return window', (days) => `${days} days from delivery`, 'No fixed window'],
						['Refund', refundPolicy, REFUND_SENTENCE, 'Refund timeline', (days) => `Within ${days} working days`, 'No fixed timeline'],
					].map(([kind, text, template, heading, format, none]) => {
						const { days, conditions } = splitPolicy(text, template)
						return (
							<Fragment key={kind}>
								<div className="settings-policy-block">
									<span>{heading}</span>
									{text ? <p className="settings-policy-text">{days ? format(days) : none}</p> : <p className="settings-policy-empty">Not set yet.</p>}
								</div>
								<div className="settings-policy-block">
									<span>{kind} conditions</span>
									{conditions ? <p className="settings-policy-text">{conditions}</p> : <p className="settings-policy-empty">No conditions added.</p>}
								</div>
							</Fragment>
						)
					})}
					<div className="settings-policy-block">
						<span>Refund methods offered</span>
						{refundMethods.length > 0 ? (
							<ul className="settings-method-list">
								{refundMethods.map((method) => <li key={method}>{method}</li>)}
							</ul>
						) : <p className="settings-policy-empty">No refund methods listed.</p>}
					</div>
					<div className="settings-policy-block">
						<span>Situation-wise refund details</span>
						{refundDetails ? <p className="settings-policy-text">{refundDetails}</p> : <p className="settings-policy-empty">No situation-wise details saved yet.</p>}
					</div>
					<ErrorToast message={policyError} onClose={() => setPolicyError('')} />
					{policyMessage ? <p className="courier-settings-success" role="status">{policyMessage}</p> : null}
				</div>
			)}
		</div>

		<div className="settings-section-card settings-info-section settings-policy-section settings-branding-section">
			<div className="settings-section-head">
				<div>
					<span>05</span>
					<h3>Pay button branding</h3>
					<p>How the button looks on your store. Fields you leave empty use the default.</p>
				</div>
				{!brandingLoading && !isEditingBranding ? (
					<button type="button" className="settings-extension-link is-primary" onClick={startBrandingEdit}>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
						Edit branding
					</button>
				) : null}
			</div>
			{brandingLoading ? <p className="courier-setup-loading">Loading branding...</p> : (
				<>
					<div className="settings-snippet-preview" onClick={(event) => { event.preventDefault(); event.stopPropagation() }} onMouseDown={(event) => event.preventDefault()}>
						<span>Button preview</span>
						<div className="settings-pay-button-preview" role="presentation" style={{ '--sp-bg': brandingPreview.button_color, '--sp-border': brandingPreview.button_color, width: brandingPreview.button_width === 'compact' ? 'auto' : (/^\d+px$/.test(brandingPreview.button_width) ? brandingPreview.button_width : 'min(100%, 320px)'), cursor: 'default' }}>
							<span style={{ color: brandingPreview.button_text_color, order: brandingPreview.button_logo === 'short' ? 2 : 1, whiteSpace: 'nowrap' }}>{brandingPreview.button_text.replace(/\s*EscroSafe\s*$/i, '').trim() || 'Pay with'}</span>
							{brandingPreview.button_logo === 'none' ? null : (
								<img src={brandingLogoUrl} alt="EscroSafe" draggable={false} style={{ order: brandingPreview.button_logo === 'short' ? 1 : 2 }} />
							)}
						</div>
						<small style={{ color: brandingPreview.button_subtext_color }}>{brandingPreview.button_subtext}</small>
					</div>
					{isEditingBranding ? (
						<form className="settings-policy-form" onSubmit={saveBranding}>
							<label className="settings-policy-field">
								<span>Button text</span>
								<input type="text" maxLength={40} value={brandingDraft.button_text} onChange={(event) => { setBrandingDraft((current) => ({ ...current, button_text: event.target.value })); setBrandingError('') }} placeholder="Pay with EscroSafe" disabled={brandingSaving} />
							</label>
							<label className="settings-policy-field">
								<span>Subtext</span>
								<input type="text" maxLength={80} value={brandingDraft.button_subtext} onChange={(event) => { setBrandingDraft((current) => ({ ...current, button_subtext: event.target.value })); setBrandingError('') }} placeholder="Secure UPI payment, held until delivery" disabled={brandingSaving} />
							</label>
							<div className="settings-policy-field">
								<span>Start from a standard button</span>
								<div className="policy-method-row" role="group" aria-label="Standard button templates">
									{BRANDING_TEMPLATES.map((template) => (
										<button key={template.key} type="button" className="issue-btn" aria-pressed={isTemplateSelected(template)} title={`${template.button_text} — ${template.button_subtext}`} onClick={() => applyBrandingTemplate(template)} disabled={brandingSaving}>{template.label}</button>
									))}
								</div>
							</div>
							{renderColorRow('Button colour', 'button_color', '#eef1f0')}
							{renderColorRow('Text colour', 'button_text_color', '#173d38')}
							{renderColorRow('Subtext colour', 'button_subtext_color', '#5b6f6a')}
							<div className="settings-policy-field">
								<span>Button width</span>
								<div className="policy-method-row" role="radiogroup" aria-label="Button width" style={{ alignItems: 'center' }}>
									{['full', 'compact', 'custom'].map((option) => {
										const current = brandingDraft.button_width || 'full'
										const selected = option === 'custom' ? /^\d+px$/.test(current) : current === option
										return (
											<button key={option} type="button" className="issue-btn" aria-pressed={selected} onClick={() => { setBrandingDraft((current) => ({ ...current, button_width: option === 'custom' ? '320px' : option })); setBrandingError('') }} disabled={brandingSaving}>{option === 'full' ? 'Full' : option === 'compact' ? 'Compact' : 'Custom'}</button>
										)
									})}
									{/^\d+px$/.test(brandingDraft.button_width || '') ? (
										<>
											<button type="button" className="issue-btn" aria-label="Decrease width" onClick={() => { setBrandingDraft((current) => { const v = Math.max(200, (parseInt(current.button_width, 10) || 320) - 20); return { ...current, button_width: `${v}px` } }); setBrandingError('') }} disabled={brandingSaving}>−</button>
											<span aria-live="polite" style={{ minWidth: '64px', textAlign: 'center', fontWeight: 700 }}>{brandingDraft.button_width}</span>
											<button type="button" className="issue-btn" aria-label="Increase width" onClick={() => { setBrandingDraft((current) => { const v = Math.min(800, (parseInt(current.button_width, 10) || 320) + 20); return { ...current, button_width: `${v}px` } }); setBrandingError('') }} disabled={brandingSaving}>+</button>
										</>
									) : null}
								</div>
							</div>
							<div className="settings-policy-field">
								<span>Logo</span>
								<div className="policy-method-row" role="radiogroup" aria-label="Button logo">
									{['none', 'long', 'short'].map((option) => (
										<button key={option} type="button" className="issue-btn" title={option === 'long' ? 'Long logo' : option === 'short' ? 'Short logo' : 'No logo'} aria-label={option === 'long' ? 'Long logo' : option === 'short' ? 'Short logo' : 'No logo'} aria-pressed={(brandingDraft.button_logo || 'long') === option} onClick={() => { setBrandingDraft((current) => ({ ...current, button_logo: option })); setBrandingError('') }} disabled={brandingSaving}>
											{option === 'none' ? (
												<img src={noLogoIcon} alt="" style={{ height: '26px', width: 'auto' }} />
											) : (
												<img src={option === 'long' ? escrosafeLogo : SECUREPAY_SHORT_BUTTON_LOGO_URL} alt="" style={{ height: '26px', width: 'auto' }} />
											)}
										</button>
									))}
								</div>
							</div>
							<ErrorToast message={brandingError} onClose={() => setBrandingError('')} />
							<div className="courier-settings-actions settings-policy-actions">
								<button type="button" onClick={cancelBrandingEdit} disabled={brandingSaving}>Cancel</button>
								<button type="submit" disabled={brandingSaving}>{brandingSaving ? 'Saving...' : 'Save branding'}</button>
							</div>
						</form>
					) : (
						<div className="settings-policy-view">
							{[
								['Button text', branding.button_text, 'Pay with EscroSafe'],
								['Subtext', branding.button_subtext, 'Secure UPI payment, held until delivery'],
								['Button colour', branding.button_color, '#eef1f0', true],
								['Text colour', branding.button_text_color, '#173d38', true],
								['Subtext colour', branding.button_subtext_color, '#5b6f6a', true],
								['Button width', /^\d+px$/.test(branding.button_width || '') ? `Custom (${branding.button_width})` : branding.button_width === 'compact' ? 'Compact' : '', 'Full'],
								['Logo', branding.button_logo && branding.button_logo !== 'long' ? branding.button_logo : '', 'long'],
							].map(([label, value, fallback, isColor]) => (
								<div className="settings-policy-block" key={label}>
									<span>{label}</span>
									<p className="settings-policy-text">
										{isColor ? <i className="branding-swatch" style={{ background: value || fallback }} aria-hidden="true" /> : null}
										{label !== 'Logo' ? value || fallback : value === 'none' ? 'No logo' : (
											<img className="branding-logo" src={value === 'short' ? SECUREPAY_SHORT_BUTTON_LOGO_URL : escrosafeLogo} alt={value === 'short' ? 'Short logo' : 'Long logo'} />
										)}
										{value ? null : <em className="branding-default">Default</em>}
									</p>
								</div>
							))}
							<ErrorToast message={brandingError} onClose={() => setBrandingError('')} />
							{brandingMessage ? <p className="courier-settings-success" role="status">{brandingMessage}</p> : null}
						</div>
					)}
				</>
			)}
		</div>

		</section>
	)
}

export default CourierSettings
