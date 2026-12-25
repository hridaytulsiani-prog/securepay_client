import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import escrosafeLogo from '../assets/escrosafe-logo.png'
import ResourcesDropdown from './ResourcesDropdown'
import BookCallModal from './BookCallModal'

// Top bar shared by the merchant landing page and the resource pages.
// `signedIn` drops Help and Log in: "/" sends a logged-in merchant to the dashboard.
// `children` are extra links placed at the far right.
function MerchantNav({ className = '', signedIn = false, children }) {
	const [bookCallOpen, setBookCallOpen] = useState(false)
	const onLanding = useLocation().pathname === '/'
	const bookCallLabel = <><svg className="landing-nav-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12.5" rx="2" /><path d="M3 8.5h14M7 3v3M13 3v3" /></svg>Book a call</>

	// Jump to a section of the landing page. On that page a plain anchor scrolls;
	// from another page the router opens "/" and LandingPage does the scrolling.
	const sectionLink = (id, content) => onLanding
		? <a className="landing-login-link landing-help-link" href={`#${id}`}>{content}</a>
		: <Link className="landing-login-link landing-help-link" to={`/#${id}`}>{content}</Link>

	return (
		<>
			<header className={`landing-nav ${className}`}>
				<Link className="landing-brand" to="/">
					<img src={escrosafeLogo} alt="EscroSafe" />
				</Link>
				<nav className="landing-nav-actions" aria-label="Account actions">
					<ResourcesDropdown />
					{!signedIn && <Link className="landing-login-link" to="/playground"><svg className="landing-nav-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7.2" /><path d="M8.3 7l4.7 3-4.7 3z" /></svg>Try the demo</Link>}
					{!signedIn && sectionLink('contact', <><svg className="landing-nav-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7.2" /><path d="M7.9 8a2.2 2.2 0 114 1.2c-.7.6-1.4 1-1.4 1.9M10.5 13.7v.1" /></svg>Help</>)}
					{signedIn
						? <button type="button" className="landing-login-link landing-help-link" onClick={() => setBookCallOpen(true)}>{bookCallLabel}</button>
						: sectionLink('book-call', bookCallLabel)}
					{!signedIn && <Link className="landing-login-link" to="/login"><svg className="landing-nav-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 4H5.5A1.5 1.5 0 004 5.5v9A1.5 1.5 0 005.5 16H8M12 6.5L15.5 10 12 13.5M15.5 10H8" /></svg>Log in</Link>}
					{children}
				</nav>
			</header>
			<BookCallModal open={bookCallOpen} onClose={() => setBookCallOpen(false)} />
		</>
	)
}

export default MerchantNav
