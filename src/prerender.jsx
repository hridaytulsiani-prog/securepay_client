// Build time only (scripts/prerender.mjs): the HTML of the pages search engines may list.
import { renderToString } from 'react-dom/server'
import { Route, Routes, StaticRouter } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import Documentation from './pages/Documentation'
import Privacy from './pages/Privacy'
import Terms from './pages/Terms'
import CustomerTerms from './pages/CustomerTerms'

export { PRIVATE_PAGES, PUBLIC_PAGES } from './routeMeta'

// eslint-disable-next-line react-refresh/only-export-components
export function render(url) {
  return renderToString(
    <StaticRouter location={url}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/docs/:page" element={<Documentation />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/customer-terms" element={<CustomerTerms />} />
      </Routes>
    </StaticRouter>,
  )
}
