// Keeps the head of the page right after a route change inside the app.
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { metaFor } from '../routeMeta'

function setTag(selector, create, attribute, value) {
  let element = document.head.querySelector(selector)
  if (!value) {
    element?.remove()
    return
  }
  if (!element) {
    element = create()
    document.head.appendChild(element)
  }
  element.setAttribute(attribute, value)
}

const named = (tag, key, name) => () => {
  const element = document.createElement(tag)
  element.setAttribute(key, name)
  return element
}

function RouteMeta() {
  const { pathname } = useLocation()

  useEffect(() => {
    const meta = metaFor(pathname)
    document.title = meta.title
    setTag('meta[name="description"]', named('meta', 'name', 'description'), 'content', meta.description)
    setTag('meta[name="robots"]', named('meta', 'name', 'robots'), 'content', meta.index ? '' : 'noindex')
    setTag('link[rel="canonical"]', named('link', 'rel', 'canonical'), 'href', meta.canonical)
  }, [pathname])

  return null
}

export default RouteMeta
