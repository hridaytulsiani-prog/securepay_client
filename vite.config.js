import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { PRIVATE_PAGES, PUBLIC_PAGES, SITE_URL, metaFor } from './src/routeMeta.js'

// One HTML file per address, so crawlers and link previews get the right head without running JavaScript.
// app.html serves addresses with a variable part, 404.html everything that does not exist.
function routeHtml() {
  let outDir
  const attribute = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
  const organization = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'EscroSafe',
    url: SITE_URL,
    logo: `${SITE_URL}/short-logo-new.png`,
    email: 'partnerships@escrosafe.com',
  }
  function render(template, path) {
    const meta = metaFor(path)
    const head = [
      `<title>${attribute(meta.title)}</title>`,
      `<meta name="description" content="${attribute(meta.description)}" />`,
      meta.index ? `<link rel="canonical" href="${meta.canonical}" />` : '<meta name="robots" content="noindex" />',
      meta.index ? `<meta property="og:url" content="${meta.canonical}" />` : '',
      `<meta property="og:title" content="${attribute(meta.title)}" />`,
      `<meta property="og:description" content="${attribute(meta.description)}" />`,
      path === '/' ? `<script type="application/ld+json">${JSON.stringify(organization)}</script>` : '',
    ].filter(Boolean).join('\n    ')
    const bare = template
      .replace(/[ \t]*<title>.*<\/title>\r?\n/, '')
      .replace(/[ \t]*<meta (name="description"|property="og:title"|property="og:description")[^>]*>\r?\n/g, '')
    return bare.replace('</head>', () => `  ${head}\n  </head>`)
  }
  return {
    name: 'route-html',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const template = readFileSync(resolve(outDir, 'index.html'), 'utf8')
      const files = { 'index.html': '/', 'app.html': '/orders/0', '404.html': '/no-such-page' }
      for (const path of [...Object.keys(PUBLIC_PAGES), ...Object.keys(PRIVATE_PAGES), '/docs']) {
        if (path !== '/') files[`${path.slice(1)}.html`] = path
      }
      for (const [file, path] of Object.entries(files)) {
        const target = resolve(outDir, file)
        mkdirSync(dirname(target), { recursive: true })
        writeFileSync(target, render(template, path))
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), routeHtml()],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    // Dev only: lets a local WordPress site (e.g. escrotest.local) call the proxied API.
    cors: true,
    hmr: {
      clientPort: 443,
    },
    proxy: {
      '/auth': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/merchants': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/orders': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/labels': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/mock-omniware': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/payments': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/v1': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/tracking': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/adminpanel': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/media': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/secureupi': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
