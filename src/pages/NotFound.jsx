import { Link } from 'react-router-dom'

function NotFound() {
  return (
    <main className="terms-page" aria-label="Page not found">
      <article className="terms-article">
        <h1>Page not found</h1>
        <p>The address may be mistyped, or the page has moved.</p>
        <p><Link to="/">Go to the home page</Link></p>
      </article>
    </main>
  )
}

export default NotFound
