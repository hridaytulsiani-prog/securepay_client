const SITE_URL = 'https://escrosafe.com'
const languages = { en: `${SITE_URL}/customer`, hi: `${SITE_URL}/hi/customer` }

export default function sitemap() {
  return Object.values(languages).map((url) => ({ url, alternates: { languages } }))
}
