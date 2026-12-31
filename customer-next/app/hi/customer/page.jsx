// The buyer page with Hindi as the starting language, at its own address so search engines can list it.
import CustomerTrust from '../../customer/CustomerTrust'

const PAGE_TITLE = 'खरीदार सुरक्षा | EscroSafe'
const PAGE_DESCRIPTION = 'जानिए EscroSafe चेकआउट से डिलीवरी तक आपके भुगतान को कैसे सुरक्षित रखता है।'
const SHARE_IMAGE = { url: '/og-image.png', width: 1200, height: 630, alt: 'EscroSafe' }

export const metadata = {
  metadataBase: new URL('https://escrosafe.com'),
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: '/hi/customer', languages: { en: '/customer', hi: '/hi/customer', 'x-default': '/customer' } },
  openGraph: { title: PAGE_TITLE, description: PAGE_DESCRIPTION, type: 'website', siteName: 'EscroSafe', url: '/hi/customer', images: [SHARE_IMAGE] },
  twitter: { card: 'summary_large_image', title: PAGE_TITLE, description: PAGE_DESCRIPTION, images: [SHARE_IMAGE.url] },
}

export default function HindiCustomerPage() {
  return <CustomerTrust initialLanguage="hi" />
}
