// A page that downloads on demand, but can also be fetched before the first render. The build writes the public
// pages into their HTML files; fetching the page first means React replaces that HTML without a blank moment.
import { lazy, useState } from 'react'

export function lazyPage(load) {
  let Loaded
  const Lazy = lazy(load)
  function Page(props) {
    // Chosen once per visit to the page, so it is never swapped while open.
    const [Component] = useState(() => Loaded || Lazy)
    return <Component {...props} />
  }
  Page.preload = () => load().then((module) => { Loaded = module.default })
  return Page
}
