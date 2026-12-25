import { useState } from 'react'
import { STORE_PLATFORMS, WORDPRESS_PLUGIN_ZIP_URL } from '../constants/storePlatforms'
import wordpressMark from '../assets/platforms/wordpress-mark.png'
import wooMark from '../assets/platforms/woo-primary.png'
import shopifyMark from '../assets/platforms/shopify-mark.svg'
import customMark from '../assets/platforms/custom-code.svg'

// Four-way choice: custom-built site / WordPress / WooCommerce / Shopify.
const PLATFORM_MARKS = { manual: customMark, wordpress: wordpressMark, woocommerce: wooMark, shopify: shopifyMark }
// The chosen website type shown as one card (used in Settings, with a button to change it).
export function StorePlatformSummary({ value, action, description }) {
	const platform = STORE_PLATFORMS.find((item) => item.key === value) || STORE_PLATFORMS[0]
	return (
		<div className="store-platform-summary">
			<span className="store-platform-option-icon" aria-hidden="true"><img src={PLATFORM_MARKS[platform.key]} alt="" /></span>
			<span className="store-platform-option-copy">
				<small>Your website is built with</small>
				<strong>{platform.label}</strong>
				{description ? <span className="store-platform-description">{description}</span> : null}
			</span>
			{action}
		</div>
	)
}

export function StorePlatformPicker({ value, onChange }) {
	return (
		<div className="store-platform-picker" role="radiogroup" aria-label="How is your website built?">
			{STORE_PLATFORMS.map((platform) => (
				<button
					type="button"
					role="radio"
					aria-checked={platform.key === value}
					className={`store-platform-option${platform.key === value ? ' is-selected' : ''}`}
					key={platform.key}
					onClick={() => onChange(platform.key)}
				>
					<span className="store-platform-option-icon" aria-hidden="true">
						<img src={PLATFORM_MARKS[platform.key]} alt="" />
					</span>
					<span className="store-platform-option-copy">
						<strong>{platform.label}</strong>
						<small>{platform.hint}</small>
					</span>
					<span className="store-platform-option-check" aria-hidden="true">
						<svg viewBox="0 0 16 16"><path d="m3.5 8.2 2.8 2.8 6.2-6.3" /></svg>
					</span>
				</button>
			))}
		</div>
	)
}

function CopyRow({ label, value, secret }) {
	const [copied, setCopied] = useState(false)
	const [show, setShow] = useState(false)

	async function copy() {
		try {
			await navigator.clipboard.writeText(value)
			setCopied(true)
			window.setTimeout(() => setCopied(false), 2200)
		} catch {
			setCopied(false)
		}
	}

	const display = secret && value && !show ? `${value.slice(0, 8)}${'•'.repeat(10)}` : value || 'Not available yet'

	return (
		<div className="store-copy-row">
			<span>{label}</span>
			<code>{display}</code>
			<span className="store-copy-actions">
				{secret && value && (
					<button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide full key' : 'Show full key'} title={show ? 'Hide full key' : 'Show full key'}>
						{show ? 'Hide' : 'Show'}
					</button>
				)}
				<button type="button" onClick={copy} disabled={!value}>{copied ? 'Copied' : 'Copy'}</button>
			</span>
		</div>
	)
}

const STEPS = {
	woocommerce: [
		'Download the plugin using the Download plugin button at the top right.',
		'In WordPress admin, go to Plugins → Add New → Upload Plugin, choose the zip, then Install and Activate.',
		'Open Settings → EscroSafe and paste the values shown here, then Save.',
		'Go to WooCommerce → Settings → Payments → EscroSafe and tick Enable.',
		'"Pay with EscroSafe" now shows at your checkout. Place a test order to check it.',
	],
	wordpress: [
		'Download the plugin using the Download plugin button at the top right.',
		'In WordPress admin, go to Plugins → Add New → Upload Plugin, choose the zip, then Install and Activate.',
		'Open Settings → EscroSafe and paste the values shown here, then Save.',
		'Edit the page or post where you want the button, and paste the Shortcode shown here.',
	],
	shopify: [
		'In Shopify admin, go to Settings → Payments → Manual payment methods → Create custom payment method, name it "Pay with EscroSafe", then Activate it.',
		'Add the Pay button link shown here to the Thank You page (Additional scripts on older stores, or a Thank you page block or the order email on new stores).',
		'Add the Customer Events pixel (Settings → Customer events, trigger checkout_completed) so each order number reaches EscroSafe.',
		'Add the orders/create webhook (Settings → Notifications → Webhooks, format JSON) with the webhook URL shown here.',
		'Place a test order with Pay with EscroSafe and click through to the EscroSafe checkout.',
	],
}

// Plugin instructions + the values the merchant pastes into WordPress.
export function WordPressPluginPanel({ platform, merchantKey, apiUrl, scriptUrl, theme, logoUrl }) {
	const isWoo = platform === 'woocommerce'

	return (
		<div className="store-plugin-panel">
			<div className="store-plugin-head">
				<div>
					<strong>EscroSafe plugin for {isWoo ? 'WooCommerce' : 'WordPress'}</strong>
					<p>{isWoo
						? 'Adds EscroSafe as a payment method at checkout. No code to paste.'
						: 'Adds a shortcode that places the Pay with EscroSafe button on any page. No code to edit.'}</p>
				</div>
				<a className="settings-extension-link" href={WORDPRESS_PLUGIN_ZIP_URL} download>Download plugin</a>
			</div>

			<ol className="store-plugin-steps">
				{STEPS[platform].map((step) => <li key={step}>{step}</li>)}
			</ol>

			<p className="store-platform-lead">This is how the button will look on your {isWoo ? 'checkout' : 'page'}.</p>
			<div className="settings-pay-button-preview" style={{ '--sp-bg': theme?.bg, '--sp-border': theme?.border, justifySelf: 'start', width: 'min(100%, 320px)' }}>
				<span>Pay with</span>
				<img src={logoUrl} alt="EscroSafe" />
			</div>

			<div className="store-copy-list">
				<CopyRow label="Merchant Key" value={merchantKey} secret />
				<CopyRow label="API URL" value={apiUrl} />
				{!isWoo && <CopyRow label="Button script URL" value={scriptUrl} />}
				{!isWoo && <CopyRow label="Shortcode" value="[escrosafe_button]" />}
			</div>


			{isWoo && (
				<p className="store-plugin-note">
					The customer is taken to EscroSafe to pay. The order is set to On hold until you confirm the payment in your EscroSafe dashboard. Automatic "paid" updates will follow in a later plugin version.
				</p>
			)}
		</div>
	)
}

// Shopify instructions + the values the merchant pastes into Shopify admin.
// No plugin to install: Shopify connects as a manual payment method.
export function ShopifyPanel({ merchantKey, apiUrl, theme, logoUrl }) {
	const host = (apiUrl || '').replace(/\/$/, '')
	const key = merchantKey || 'PASTE_MERCHANT_KEY_HERE'
	const buttonLink = `${host}/payments/v1/shopify-start/?merchant_key=${key}&order_id={{ order.name | url_encode }}&amount={{ order.total_price | money_without_currency | remove: ',' | strip }}&currency={{ order.currency }}`
	const pixelEndpoint = `${host}/payments/v1/shopify-pixel-collect/`
	const webhookUrl = `${host}/payments/v1/shopify-order-webhook/`

	return (
		<div className="store-plugin-panel">
			<div className="store-plugin-head">
				<div>
					<strong>EscroSafe for Shopify</strong>
					<p>Adds Pay with EscroSafe as a manual payment method. No app to install.</p>
				</div>
			</div>

			<ol className="store-plugin-steps">
				{STEPS.shopify.map((step) => <li key={step}>{step}</li>)}
			</ol>

			<p className="store-platform-lead">This is how the button will look on your Thank You page.</p>
			<div className="settings-pay-button-preview" style={{ '--sp-bg': theme?.bg, '--sp-border': theme?.border, justifySelf: 'start', width: 'min(100%, 320px)' }}>
				<span>Pay with</span>
				<img src={logoUrl} alt="EscroSafe" />
			</div>

			<div className="store-copy-list">
				<CopyRow label="Merchant Key" value={merchantKey} secret />
				<CopyRow label="Pay button link" value={buttonLink} />
				<CopyRow label="Pixel endpoint" value={pixelEndpoint} />
				<CopyRow label="Webhook URL" value={webhookUrl} />
			</div>

			<p className="store-plugin-note">
				The button only shows for orders placed with the Pay with EscroSafe method. On new Shopify stores the Additional scripts box is gone, so put the button link in the order confirmation email instead.
			</p>
		</div>
	)
}
