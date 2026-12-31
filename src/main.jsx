import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App, { preloadPage } from './App.jsx'
import { startAnalytics } from './analytics.js'

startAnalytics('merchant')

// Pages load on demand. A tab left open over a deploy asks for a file that is gone: reload once to get the new one.
window.addEventListener('vite:preloadError', (event) => {
  if (Date.now() - Number(window.sessionStorage.getItem('es-reloaded') || 0) < 60000) return
  window.sessionStorage.setItem('es-reloaded', String(Date.now()))
  event.preventDefault()
  window.location.reload()
})

// Runs once the app has drawn: see public/session-flag.js.
// eslint-disable-next-line react-refresh/only-export-components
function Ready() {
  useEffect(() => { document.documentElement.classList.remove('es-signed-in') }, [])
  return null
}

preloadPage(window.location.pathname)
  // Draw the app even if that download failed: the usual error handling takes over.
  .catch(() => {})
  .then(() => {
    createRoot(document.getElementById('root')).render(
      <StrictMode>
        <BrowserRouter>
          <App />
          <Ready />
        </BrowserRouter>
      </StrictMode>,
    )
  })
