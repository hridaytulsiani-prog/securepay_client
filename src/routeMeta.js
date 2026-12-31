// Title, description and search visibility for every address of the merchant site. Used twice: by the build,
// which writes one HTML file per address (vite.config.js), and in the browser when the route changes.
export const SITE_URL = 'https://merchant.escrosafe.com'

const DEFAULT_DESCRIPTION = 'EscroSafe helps merchants replace COD with prepaid orders customers feel confident placing.'

// Pages search engines may list.
export const PUBLIC_PAGES = {
  '/': {
    title: 'EscroSafe | Turn COD orders into protected prepaid orders',
    description: 'After a buyer chooses Cash on Delivery, EscroSafe offers a protected way to pay online, reducing RTOs, COD costs and cash tied up in failed deliveries.',
  },
  '/docs/partnership': {
    title: 'How the EscroSafe process works | EscroSafe',
    description: 'How a buyer pays by UPI, how the money is held for the order, when the merchant is paid and how refunds are checked.',
  },
  '/docs/chrome-extension': {
    title: 'Chrome Extension Guide | EscroSafe',
    description: 'Set up the EscroSafe Chrome extension and use it with your courier dashboard.',
  },
  '/privacy': {
    title: 'Privacy Policy | EscroSafe',
    description: 'What personal data EscroSafe handles, why, who receives it and how long it is kept.',
  },
  '/terms': {
    title: 'Merchant Terms and Conditions | EscroSafe',
    description: 'The terms that apply to merchants who use EscroSafe.',
  },
  '/customer-terms': {
    title: 'Customer Terms and Conditions | EscroSafe',
    description: 'The terms that apply to buyers who pay through EscroSafe.',
  },
}

// Pages that work as before but stay out of search results.
export const PRIVATE_PAGES = {
  '/login': 'Sign in',
  '/register': 'Create your account',
  '/playground': 'Try the demo',
  '/customer': 'Buyer protection',
  '/report-issue': 'Report a problem with your order',
  '/enquiry': 'Order enquiry',
  '/checkout': 'Secure checkout',
  '/checkout/payment-result': 'Payment status',
  '/dashboard': 'Dashboard',
  '/track-order': 'Track order',
  '/upload-label': 'Upload label',
  '/settings': 'Settings',
  '/support': 'Support',
  '/customer-issues': 'Customer issues',
  '/notifications': 'Notifications',
  '/account': 'Account',
}

export function metaFor(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (PUBLIC_PAGES[path]) return { ...PUBLIC_PAGES[path], canonical: SITE_URL + path, index: true }
  const name = PRIVATE_PAGES[path] || (path.startsWith('/orders/') ? 'Order' : path === '/docs' ? 'Documentation' : 'Page not found')
  return { title: `${name} | EscroSafe`, description: DEFAULT_DESCRIPTION, canonical: '', index: false }
}
