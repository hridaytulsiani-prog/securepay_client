// Runs after `vite build`: puts the page content of every public address into its HTML file, so that
// crawlers and link readers that do not run JavaScript still see the headings and text.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { build } from 'vite'

const root = resolve(import.meta.dirname, '..')
const dist = resolve(root, 'dist')
const temporary = resolve(root, 'node_modules/.prerender')

await build({
  root,
  configFile: false,
  publicDir: false,
  logLevel: 'warn',
  plugins: [react()],
  build: { ssr: 'src/prerender.jsx', outDir: temporary, emptyOutDir: true },
})

// The few browser things the pages touch while rendering: a signed-out visitor with default settings.
const storage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.localStorage = storage
globalThis.sessionStorage = storage
globalThis.document = { cookie: '' }
globalThis.window = { matchMedia: () => ({ matches: false }), location: { hash: '' }, dispatchEvent() {} }

const { render, PRIVATE_PAGES, PUBLIC_PAGES } = await import(pathToFileURL(resolve(temporary, 'prerender.js')))

for (const path of Object.keys(PUBLIC_PAGES)) {
  const file = resolve(dist, path === '/' ? 'index.html' : `${path.slice(1)}.html`)
  const html = render(path)
  // Fail the build rather than publish an empty page or a picture that does not exist.
  if (!html.includes('<h1')) throw new Error(`prerender: no <h1> on ${path}`)
  for (const [, asset] of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) {
    if (!existsSync(resolve(dist, asset.slice(1)))) throw new Error(`prerender: ${path} points at missing ${asset}`)
  }
  const page = readFileSync(file, 'utf8')
  if (!page.includes('<div id="root"></div>')) throw new Error(`prerender: no empty #root in ${file}`)
  // Cloudflare rewrites email addresses in HTML into a /cdn-cgi/ link that crawlers see as a 404.
  // These two comments switch that off for the part between them.
  writeFileSync(file, page.replace('<div id="root"></div>', () => `<div id="root"><!--email_off-->${html}<!--/email_off--></div>`))
}

// Pages that only JavaScript can draw still offer a way to the rest of the site without it.
for (const path of Object.keys(PRIVATE_PAGES)) {
  const file = resolve(dist, `${path.slice(1)}.html`)
  const page = readFileSync(file, 'utf8')
  writeFileSync(file, page.replace('<div id="root"></div>', () => '<div id="root"></div>\n    <noscript><a href="/">EscroSafe home</a></noscript>'))
}

rmSync(temporary, { recursive: true, force: true })
console.log(`prerendered ${Object.keys(PUBLIC_PAGES).length} public pages`)
