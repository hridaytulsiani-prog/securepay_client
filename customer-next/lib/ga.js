// Google Analytics 4. Does nothing without an ID, and loads nothing until the visitor accepts.
// The same file is used by the merchant app (src/ga.js) and the customer app (customer-next/lib/ga.js).
const CHOICE_KEY = 'es-analytics-consent'
// No banner over a payment page.
const NO_BANNER = /^\/checkout(\/|$)/
// Google reads the address bar itself, whatever address the code hands it. So it must never run while the
// address holds an order number or a secret link code. Only these may follow the "?".
const MARKETING = /^(utm_\w+|gclid|gclsrc|gbraid|wbraid|fbclid|msclkid|srsltid|_gl)$/

function readChoice() {
  try { return window.localStorage.getItem(CHOICE_KEY) } catch { return null }
}

function saveChoice(value) {
  try {
    if (value) window.localStorage.setItem(CHOICE_KEY, value)
    else window.localStorage.removeItem(CHOICE_KEY)
  } catch { /* storage blocked: ask again next visit */ }
}

// "Cookie settings": forget the answer, remove Google's cookies and ask again.
export function resetAnalyticsChoice() {
  saveChoice(null)
  const parent = window.location.hostname.split('.').slice(-2).join('.')
  for (const name of document.cookie.split(';').map((part) => part.split('=')[0].trim())) {
    if (!name.startsWith('_ga')) continue
    for (const domain of ['', `; domain=.${parent}`]) document.cookie = `${name}=; Max-Age=0; path=/${domain}`
  }
  window.location.reload()
}

export function startGoogleAnalytics({ id, clean, appFor, privacyUrl }) {
  if (!id || typeof window === 'undefined') return
  let loaded = false
  let lastPage = ''
  let banner = null
  // Stays true until the next full page load: Google would report the earlier address as the referrer.
  let sawPrivate = false

  function gtag() { window.dataLayer.push(arguments) }

  function isPrivate(address) {
    const url = new URL(address, window.location.href)
    const path = url.origin + url.pathname
    return clean(path) !== path
      || [...url.searchParams.keys()].some((name) => !MARKETING.test(name))
      || !/^(#[A-Za-z-]*)?$/.test(url.hash)
  }

  function check(address) {
    const site = window.location.hostname.split('.').slice(-2).join('.')
    const from = document.referrer && new URL(document.referrer)
    if (isPrivate(address) || (from && from.hostname.endsWith(site) && isPrivate(from.href))) sawPrivate = true
    // Google's own switch: nothing is sent while it is true.
    window[`ga-disable-${id}`] = sawPrivate
  }

  function load() {
    check(window.location.href)
    if (loaded || sawPrivate) return
    loaded = true
    lastPage = window.location.href
    window.dataLayer = window.dataLayer || []
    gtag('js', new Date())
    gtag('set', { app: appFor(window.location.pathname) })
    // Google sends the first page view itself; later ones are sent below.
    gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false })
    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`
    document.head.appendChild(script)
  }

  // Room below the page while the notice is open, so it does not cover the footer.
  function hideBanner() {
    banner?.remove()
    banner = null
    document.body.style.paddingBottom = ''
  }

  function answer(value) {
    saveChoice(value)
    hideBanner()
    if (value === 'yes') load()
  }

  function showBanner() {
    if (readChoice() || NO_BANNER.test(window.location.pathname)) {
      hideBanner()
      return
    }
    if (banner) return
    banner = document.createElement('div')
    banner.setAttribute('role', 'region')
    banner.setAttribute('aria-label', 'Cookie choice')
    banner.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;margin:0 auto;max-width:640px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:flex-end;padding:14px 16px;background:#fff;color:#14302a;border:1px solid #cfdcd7;border-radius:14px;box-shadow:0 12px 32px rgba(10,30,25,.18);font:14px/1.45 system-ui,sans-serif'
    const text = document.createElement('p')
    text.style.cssText = 'margin:0;flex:1 1 260px'
    text.textContent = 'We use Google Analytics cookies to see which pages are visited. Is that okay? '
    const link = document.createElement('a')
    link.href = privacyUrl
    link.textContent = 'Privacy policy'
    link.style.color = '#0f6b52'
    text.appendChild(link)
    banner.appendChild(text)
    for (const [label, value] of [['Decline', 'no'], ['Accept', 'yes']]) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = label
      button.style.cssText = 'all:unset;cursor:pointer;padding:8px 18px;border-radius:8px;border:1px solid #14302a;font-weight:700;color:#14302a'
      button.addEventListener('focus', () => { button.style.outline = '2px solid #0f6b52' })
      button.addEventListener('blur', () => { button.style.outline = 'none' })
      button.addEventListener('click', () => answer(value))
      banner.appendChild(button)
    }
    document.body.appendChild(banner)
    document.body.style.paddingBottom = `${banner.offsetHeight + 24}px`
  }

  // A route change inside the app. "Page changes based on browser history events" is switched off in the
  // Google Analytics settings, otherwise these would be counted twice.
  function pageView() {
    if (!loaded || sawPrivate || window.location.href === lastPage) return
    lastPage = window.location.href
    // Wait for the page to set its title.
    window.setTimeout(() => {
      if (window.location.href !== lastPage || sawPrivate) return
      gtag('set', { app: appFor(window.location.pathname) })
      gtag('event', 'page_view', { page_location: lastPage, page_title: document.title })
    }, 300)
  }

  function onNavigate() {
    check(window.location.href)
    pageView()
    if (readChoice() === 'yes') load()
    showBanner()
  }

  // Added before Google's script, so the switch is already set when Google looks at a new address.
  for (const method of ['pushState', 'replaceState']) {
    const original = window.history[method]
    window.history[method] = function (...args) {
      if (args[2]) check(args[2])
      const result = original.apply(this, args)
      // Later, so this never runs in the middle of a React update.
      window.setTimeout(onNavigate, 0)
      return result
    }
  }
  window.addEventListener('popstate', onNavigate)
  check(window.location.href)

  if (readChoice() === 'yes') load()
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showBanner)
  else window.setTimeout(showBanner, 0)
}
