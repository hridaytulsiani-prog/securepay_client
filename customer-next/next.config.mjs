/** @type {import('next').NextConfig} */
const backend = process.env.BACKEND_URL || 'http://localhost:8000'

// The only backend calls these pages make. Everything else under /adminpanel
// (admin login and admin APIs) stays unreachable through this site.
const PUBLIC_FORMS = ['contact', 'customer-issue']

const dev = process.env.NODE_ENV !== 'production'
const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.escrosafe.com').origin

// 'unsafe-inline' scripts: Next puts inline scripts in the page to start React.
// 'unsafe-eval' and websockets are only for `next dev`.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${apiOrigin} https://t.escrosafe.com${dev ? ' ws: http://localhost:8000' : ''}`,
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
    POSTHOG_KEY: process.env.POSTHOG_KEY || '',
    POSTHOG_HOST: process.env.POSTHOG_HOST || '',
  },
  // Django's addresses end in "/", which Next would otherwise strip with a redirect.
  skipTrailingSlashRedirect: true,
  // This app only has the /customer page, so send the bare domain there
  // instead of showing Vercel's 404.
  async redirects() {
    return [{ source: '/', destination: '/customer', permanent: false }]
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
