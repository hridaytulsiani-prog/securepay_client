// A signed-in merchant opening "/" goes to the dashboard: do not flash the signed-out page that is in the HTML.
// The app removes the class as soon as it has drawn.
try {
  if (/^\/($|docs\/)/.test(location.pathname) && (/(^|; )securepay_token=/.test(document.cookie) || localStorage.getItem('securepay_session'))) {
    document.documentElement.classList.add('es-signed-in')
    // If the app never starts, show the page after all.
    setTimeout(function () { document.documentElement.classList.remove('es-signed-in') }, 6000)
  }
} catch { /* storage blocked */ }
