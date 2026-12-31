/** @type {import('next').NextConfig} */

// The only backend calls these pages make. Everything else under /adminpanel
// (admin login and admin APIs) stays unreachable through this site.
const PUBLIC_FORMS = ['contact', 'customer-issue']

const dev = process.env.NODE_ENV !== 'production'
// The live API is the default: without it a deploy that lacks BACKEND_URL proxies both forms to localhost.
const backend = process.env.BACKEND_URL || (dev ? 'http://localhost:8000' : 'https://api.escrosafe.com')
const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.escrosafe.com').origin

// 'unsafe-inline' scripts: Next puts inline scripts in the page to start React.
// 'unsafe-eval' and websockets are only for `next dev`.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://www.googletagmanager.com${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.google-analytics.com https://*.googletagmanager.com",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${apiOrigin} https://t.escrosafe.com https://www.google.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com${dev ? ' ws: http://localhost:8000' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

const securityHeaders = Object.entries({
  'Content-Security-Policy': csp,
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}).map(([key, value]) => ({ key, value }))

const nextConfig = {
  poweredByHeader: false,
  // Next only gives NEXT_PUBLIC_* variables to the browser by itself. Listing
  // these here writes their build-time values into the browser code too.
  env: {
    GA_ID: process.env.GA_ID || (dev ? '' : 'G-BF0TNLVH0K'),
    POSTHOG_KEY: process.env.POSTHOG_KEY || '',
    POSTHOG_HOST: process.env.POSTHOG_HOST || '',
  },
  // Django's addresses end in "/", which Next would otherwise strip with a redirect.
  skipTrailingSlashRedirect: true,
  async redirects() {
    const merchant = (process.env.NEXT_PUBLIC_MERCHANT_URL || 'https://merchant.escrosafe.com').replace(/\/$/, '')
    return [
      // The buyer page is the home page of this domain.
      { source: '/', destination: '/customer', permanent: true },
      // One copy of each legal page, kept on the merchant site.
      { source: '/privacy', destination: `${merchant}/privacy`, permanent: false },
      { source: '/terms', destination: `${merchant}/customer-terms`, permanent: false },
      { source: '/customer-terms', destination: `${merchant}/customer-terms`, permanent: false },
    ]
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
  // Same job as the proxy block in the Vite config: the two public forms post to
  // this origin, and Next forwards them to Django.
  async rewrites() {
    return PUBLIC_FORMS.map((form) => ({
      source: `/adminpanel/${form}{/}?`,
      destination: `${backend}/adminpanel/${form}/`,
    }))
  },
}
export default nextConfig
