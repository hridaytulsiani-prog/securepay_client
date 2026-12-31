// Server component: Next renders this page's HTML on the server, so the title
// and description below are in the initial HTML (the Vite version set them
// from useEffect after load).
import CustomerTrust from './CustomerTrust'
import { FAQ_ITEMS } from './faq'

const PAGE_TITLE = 'Buyer protection | EscroSafe'
const PAGE_DESCRIPTION =
  'See how EscroSafe protects your payment and keeps you informed from checkout to delivery, with a direct line to the seller if anything goes wrong.'

// The link preview (WhatsApp, Slack, LinkedIn, ...) shows /og-image.png: the full EscroSafe logo on white, 1200 x 630.
const SITE_URL = 'https://escrosafe.com'
const SHARE_IMAGE = { url: '/og-image.png', width: 1200, height: 630, alt: 'EscroSafe' }

export const metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: '/customer', languages: { en: '/customer', hi: '/hi/customer', 'x-default': '/customer' } },
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    type: 'website',
    siteName: 'EscroSafe',
    url: '/customer',
    images: [SHARE_IMAGE],
  },
  twitter: { card: 'summary_large_image', title: PAGE_TITLE, description: PAGE_DESCRIPTION, images: [SHARE_IMAGE.url] },
}

const STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: 'EscroSafe',
      url: SITE_URL,
      logo: `${SITE_URL}/short-logo-new.png`,
      email: 'support@escrosafe.com',
    },
    {
      '@type': 'FAQPage',
      mainEntity: FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer.join(' ') },
      })),
    },
  ],
}

export default function CustomerPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA).replace(/</g, '\\u003c') }} />
      <CustomerTrust />
    </>
  )
}
