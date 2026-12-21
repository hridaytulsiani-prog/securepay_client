// Merchant app shell: dark left sidebar (all nav menus live here so the
// content area gets the full width) + a slim light topbar with global
// search on the left/center and notification/settings/account actions
// pinned to the right. Rendered inside .app-layout by ProtectedRoute as
// <aside> + <header> siblings of <main class="page-shell">.
import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import NotificationBell from './NotificationBell'
import escrosafeLogo from '../assets/escrosafe-logo.png'
import escrosafeShortLogo from '../assets/short-logo-new.png'
import { clearAuthSession, getUser } from '../utils/storage'

const MAIN_NAV = [
	{
		to: '/dashboard',
		label: 'Dashboard',
		description: 'Overview, orders and insights',
		keywords: 'home overview stats orders',
		icon: (
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<rect x="3" y="3" width="7" height="9" rx="1.5" />
				<rect x="14" y="3" width="7" height="5" rx="1.5" />
				<rect x="14" y="12" width="7" height="9" rx="1.5" />
				<rect x="3" y="16" width="7" height="5" rx="1.5" />
			</svg>
		),
	},
	{
		to: '/track-order',
		label: 'Track Order',
		description: 'Live shipment status',
		keywords: 'tracking shipment awb courier status parcel',
		icon: (
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z" />
				<circle cx="12" cy="10" r="2.6" />
			</svg>
		),
	},
	{
		to: '/upload-label',
		label: 'Upload Label',
		description: 'Add shipping labels',
		keywords: 'label pdf shipping upload print',
		icon: (
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M12 16V4m0 0 4 4m-4-4L8 8" />
				<path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
			</svg>
		),
	},
	{
		to: '/customer-issues',
		label: 'Customer Issues',
		description: 'Buyer complaints and refunds',
		keywords: 'issues refunds complaints disputes claims buyers',
		icon: (
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M12 4 2.5 20h19L12 4Z" />
				<path d="M12 10v4m0 3.5v.5" />
			</svg>
		),
	},
	{
		to: '/support',
		label: 'Support',
		description: 'Help and contact',
		keywords: 'help contact faq assistance',
		icon: (
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z" />
				<path d="M9.5 11h.01M12.5 11h.01M15.5 11h.01" />
			</svg>
		),
	},
]

const GENERAL_NAV = [
	// Hidden: the order flow now lives in the separate merchant-store/ app.
	// {
	// 	to: '/create-order',
	// 	label: 'Create Order',
	// 	description: 'Start a new shipment',
	// 	keywords: 'new order create ship book',
	// 	icon: (
	// 		<svg viewBox="0 0 24 24" aria-hidden="true">
	// 			<path d="M12 5v14m-7-7h14" />
	// 		</svg>
	// 	),
	// },
	{
		to: '/notifications',
		label: 'Notifications',
		description: 'All updates in one place',
		keywords: 'alerts updates bell messages',
		icon: (
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
				<path d="M10 21a2 2 0 0 0 4 0" />
			</svg>
		),
	},
	{
		to: '/settings',
		label: 'Courier Settings',
		description: 'Couriers and preferences',
		keywords: 'settings courier preferences configuration gear',
		icon: (
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.5a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.73l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z" />
				<circle cx="12" cy="12" r="3" />
			</svg>
		),
	},
]

const SEARCH_INDEX = [...MAIN_NAV, ...GENERAL_NAV]

function matchesQuery(item, query) {
	const haystack = `${item.label} ${item.description} ${item.keywords} ${item.to}`.toLowerCase()
	return query
		.toLowerCase()
		.split(/\s+/)
		.filter(Boolean)
		.every((token) => haystack.includes(token))
}

function Navbar() {
	const navigate = useNavigate()
	const location = useLocation()
	const accountMenuRef = useRef(null)
	const searchBoxRef = useRef(null)
	const [isAccountOpen, setIsAccountOpen] = useState(false)
	const [isSidebarOpen, setIsSidebarOpen] = useState(false)
	const [isCollapsed, setIsCollapsed] = useState(false)
	const [query, setQuery] = useState('')
	const [isSearchFocused, setIsSearchFocused] = useState(false)
	const [highlightedIndex, setHighlightedIndex] = useState(0)
	const user = getUser()
	const displayName = user?.merchant_name || user?.username || user?.name || user?.merchant_email || user?.email || 'Merchant'
	const accountInitial = displayName.trim().charAt(0).toUpperCase() || 'M'

	const results = useMemo(() => {
		const trimmed = query.trim()
		if (!trimmed) return []
		return SEARCH_INDEX.filter((item) => matchesQuery(item, trimmed)).slice(0, 6)
	}, [query])
	const showResults = isSearchFocused && query.trim().length > 0

	useEffect(() => {
		setHighlightedIndex(0)
	}, [query])

	// Close the mobile sidebar on every navigation.
	useEffect(() => {
		setIsSidebarOpen(false)
	}, [location.pathname])

	// The collapse toggle lives in the sidebar but the grid column width is
	// owned by ProtectedRoute's .app-layout wrapper, so it is bridged with a
	// body class that the layout CSS reads.
	useEffect(() => {
		document.body.classList.toggle('sidebar-collapsed', isCollapsed)
		return () => document.body.classList.remove('sidebar-collapsed')
	}, [isCollapsed])

	useEffect(() => {
		if (!isAccountOpen) {
			return undefined
		}

		const closeOnOutsideClick = (event) => {
			if (!accountMenuRef.current?.contains(event.target)) {
				setIsAccountOpen(false)
			}
		}
		const closeOnEscape = (event) => {
			if (event.key === 'Escape') {
				setIsAccountOpen(false)
			}
		}

		document.addEventListener('mousedown', closeOnOutsideClick)
		document.addEventListener('keydown', closeOnEscape)
		return () => {
			document.removeEventListener('mousedown', closeOnOutsideClick)
			document.removeEventListener('keydown', closeOnEscape)
		}
	}, [isAccountOpen])

	useEffect(() => {
		if (!isSidebarOpen) {
			return undefined
		}
		const closeOnEscape = (event) => {
			if (event.key === 'Escape') {
				setIsSidebarOpen(false)
			}
		}
		document.addEventListener('keydown', closeOnEscape)
		return () => document.removeEventListener('keydown', closeOnEscape)
	}, [isSidebarOpen])

	const handleLogout = () => {
		setIsAccountOpen(false)
		clearAuthSession()
		navigate('/login', { replace: true })
	}

	const goToResult = (target) => {
		setQuery('')
		setIsSearchFocused(false)
		setIsSidebarOpen(false)
		searchBoxRef.current?.blur()
		navigate(target)
	}

	const handleSearchKeyDown = (event) => {
		if (event.key === 'ArrowDown' && results.length > 0) {
			event.preventDefault()
			setHighlightedIndex((index) => (index + 1) % results.length)
		} else if (event.key === 'ArrowUp' && results.length > 0) {
			event.preventDefault()
			setHighlightedIndex((index) => (index - 1 + results.length) % results.length)
		} else if (event.key === 'Enter') {
			const target = results[highlightedIndex] || results[0]
			if (target) {
				event.preventDefault()
				goToResult(target.to)
			}
		} else if (event.key === 'Escape') {
			setQuery('')
			searchBoxRef.current?.blur()
		}
	}

	const renderNavGroup = (items, label) => (
		<div className="sidebar-group">
			<p className="sidebar-group-label" id={`sidebar-group-${label.toLowerCase()}`}>{label}</p>
			<ul aria-labelledby={`sidebar-group-${label.toLowerCase()}`}>
				{items.map((item) => (
					<li key={item.to}>
						<NavLink
							to={item.to}
							className={({ isActive }) => `sidebar-link${isActive ? ' is-active' : ''}`}
							title={isCollapsed ? item.label : undefined}
						>
							<span className="sidebar-link-icon" aria-hidden="true">{item.icon}</span>
							<span className="sidebar-link-text">{item.label}</span>
						</NavLink>
					</li>
				))}
			</ul>
		</div>
	)

	return (
		<>
			<a className="skip-link" href="#main-content">Skip to main content</a>
			<aside
				className={`sidebar${isSidebarOpen ? ' is-open' : ''}`}
				aria-label="Primary"
				id="merchant-sidebar"
			>
				<div className="sidebar-brand">
					<img src={escrosafeLogo} alt="EscroSafe" className="sidebar-logo-full" />
					<img src={escrosafeShortLogo} alt="EscroSafe" className="sidebar-logo-short" />
				</div>

				<nav className="sidebar-nav" aria-label="Menu">
					{renderNavGroup(MAIN_NAV, 'Menu')}
				</nav>

				<div className="sidebar-footer">
					<div className="sidebar-user" title={displayName}>
						<span className="sidebar-user-avatar" aria-hidden="true">{accountInitial}</span>
						<span className="sidebar-user-text">
							<strong>{displayName}</strong>
							<span>Merchant account</span>
						</span>
					</div>
				</div>
				<button
					type="button"
					className="sidebar-edge-toggle"
					aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
					aria-expanded={!isCollapsed}
					aria-controls="merchant-sidebar"
					onClick={() => setIsCollapsed((collapsed) => !collapsed)}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="m15 6-6 6 6 6" />
					</svg>
				</button>
			</aside>
			{isSidebarOpen ? (
				<div className="sidebar-scrim" role="presentation" onClick={() => setIsSidebarOpen(false)} />
			) : null}

			<header className="topbar">
				<button
					type="button"
					className="topbar-menu-button"
					aria-label="Open navigation menu"
					aria-expanded={isSidebarOpen}
					aria-controls="merchant-sidebar"
					onClick={() => setIsSidebarOpen((open) => !open)}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M4 7h16M4 12h16M4 17h16" />
					</svg>
				</button>

				<form
					className="topbar-search"
					role="search"
					aria-label="Search pages and actions"
					onSubmit={(event) => event.preventDefault()}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true" className="topbar-search-icon">
						<circle cx="11" cy="11" r="7" />
						<path d="m20 20-3.5-3.5" />
					</svg>
					<label className="visually-hidden" htmlFor="merchant-global-search">Search pages and actions</label>
					<input
						ref={searchBoxRef}
						id="merchant-global-search"
						type="search"
						className="topbar-search-input"
						placeholder="Search pages, orders, settings…"
						autoComplete="off"
						value={query}
						role="combobox"
						aria-expanded={showResults}
						aria-controls="merchant-search-results"
						aria-activedescendant={showResults && results.length > 0 ? `search-result-${highlightedIndex}` : undefined}
						onChange={(event) => setQuery(event.target.value)}
						onFocus={() => setIsSearchFocused(true)}
						onBlur={() => {
							// Delay so a result click registers before the list closes.
							window.setTimeout(() => setIsSearchFocused(false), 120)
						}}
						onKeyDown={handleSearchKeyDown}
					/>
					{query ? (
						<button
							type="button"
							className="topbar-search-clear"
							aria-label="Clear search"
							onMouseDown={(event) => event.preventDefault()}
							onClick={() => {
								setQuery('')
								searchBoxRef.current?.focus()
							}}
						>
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
						</button>
					) : null}
					{showResults ? (
						<div className="topbar-search-results" id="merchant-search-results" role="listbox" aria-label="Matching pages">
							{results.length === 0 ? (
								<p className="topbar-search-empty">No pages match “{query.trim()}”.</p>
							) : (
								results.map((item, index) => (
									<button
										key={item.to}
										id={`search-result-${index}`}
										type="button"
										role="option"
										aria-selected={index === highlightedIndex}
										className={`topbar-search-result${index === highlightedIndex ? ' is-highlighted' : ''}`}
										onMouseDown={(event) => event.preventDefault()}
										onMouseEnter={() => setHighlightedIndex(index)}
										onClick={() => goToResult(item.to)}
									>
										<span className="topbar-search-result-icon" aria-hidden="true">{item.icon}</span>
										<span className="topbar-search-result-text">
											<strong>{item.label}</strong>
											<span>{item.description}</span>
										</span>
									</button>
								))
							)}
						</div>
					) : null}
				</form>

				<div className="topbar-actions">
					<NotificationBell />
					<button
						type="button"
						className="topbar-icon-button"
						aria-label="Courier settings"
						title="Courier settings"
						onClick={() => navigate('/settings')}
					>
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.5a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.73l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z" />
							<circle cx="12" cy="12" r="3" />
						</svg>
					</button>
					<div className="topbar-account" ref={accountMenuRef}>
						<button
							type="button"
							className="topbar-avatar-button"
							aria-label={`Account options for ${displayName}`}
							aria-haspopup="menu"
							aria-expanded={isAccountOpen}
							onClick={() => setIsAccountOpen((open) => !open)}
						>
							<span className="topbar-avatar" aria-hidden="true">{accountInitial}</span>
						</button>
						{isAccountOpen ? (
							<div className="topbar-account-menu" role="menu" aria-label="Account">
								<div className="topbar-account-profile" role="presentation">
									<span className="topbar-avatar" aria-hidden="true">{accountInitial}</span>
									<div>
										<strong>{displayName}</strong>
										<span>Merchant account</span>
									</div>
								</div>
								<button type="button" className="topbar-account-logout" role="menuitem" onClick={handleLogout}>
									<svg viewBox="0 0 24 24" aria-hidden="true">
										<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
										<path d="M16 17l5-5-5-5" />
										<path d="M21 12H9" />
									</svg>
									Logout
								</button>
							</div>
						) : null}
					</div>
				</div>
			</header>
		</>
	)
}

export default Navbar
