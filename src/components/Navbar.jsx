// Merchant app shell: dark left sidebar (all nav menus live here so the
// content area gets the full width) + a slim light topbar with global
// search on the left/center and notification/settings/account actions
// pinned to the right. Rendered inside .app-layout by ProtectedRoute as
// <aside> + <header> siblings of <main class="page-shell">.
import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import GlobalSearch from './GlobalSearch'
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
				<rect x="3" y="3" width="7.5" height="9.5" rx="2" />
				<rect x="13.5" y="3" width="7.5" height="5.5" rx="2" />
				<rect x="13.5" y="11.5" width="7.5" height="9.5" rx="2" />
				<rect x="3" y="15.5" width="7.5" height="5.5" rx="2" />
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
				<path d="M14.5 16V6.5A1.5 1.5 0 0 0 13 5H4a1.5 1.5 0 0 0-1.5 1.5V15a1 1 0 0 0 1 1h1.3M9.2 16h5.6" />
				<path d="M14.5 9h3.4a1 1 0 0 1 .8.4l2.6 3.4a1 1 0 0 1 .2.6V15a1 1 0 0 1-1 1h-1.3" />
				<circle cx="7" cy="17" r="2.2" />
				<circle cx="17" cy="17" r="2.2" />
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
				<path d="M14 2.5H6a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-11l-6-6Z" />
				<path d="M14 2.5v4a2 2 0 0 0 2 2h4" />
				<path d="M12 18v-6.5m-3 3 3-3 3 3" />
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
				<circle cx="9" cy="8" r="4" />
				<path d="M2.5 21a6.5 6.5 0 0 1 13 0" />
				<path d="M19 7v5m0 3.5v.01" />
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
				<path d="M3 13h2.5A1.5 1.5 0 0 1 7 14.500v3A1.500 1.500 0 0 1 5.500 19H5a2 2 0 0 1-2-2v-5a9 9 0 0 1 18 0v5a2 2 0 0 1-2 2h-.500a1.500 1.500 0 0 1-1.500-1.500v-3a1.500 1.500 0 0 1 1.500-1.500H21" />
				<path d="M19.5 19v.500a2.500 2.500 0 0 1-2.500 2.500h-4" />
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
		label: 'Settings',
		description: 'Couriers, store connection and policies',
		keywords: 'settings courier preferences configuration gear store policy refund return branding',
		icon: (
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.5a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.73l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z" />
				<circle cx="12" cy="12" r="3" />
			</svg>
		),
	},
]

const ACCOUNT_NAV = {
	to: '/account',
	label: 'Account',
	description: 'Profile, password and KYC',
	keywords: 'account profile password kyc bank settlement vendor details email phone address',
	icon: (
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<circle cx="12" cy="8" r="3.5" />
			<path d="M4.5 20c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5" />
		</svg>
	),
}

const SEARCH_INDEX = [...MAIN_NAV, ...GENERAL_NAV, ACCOUNT_NAV]

function Navbar() {
	const navigate = useNavigate()
	const location = useLocation()
	const accountMenuRef = useRef(null)
	const [isAccountOpen, setIsAccountOpen] = useState(false)
	const [isSidebarOpen, setIsSidebarOpen] = useState(false)
	const [isCollapsed, setIsCollapsed] = useState(false)
	const user = getUser()
	const displayName = user?.merchant_name || user?.username || user?.name || user?.merchant_email || user?.email || 'Merchant'
	const accountInitial = displayName.trim().charAt(0).toUpperCase() || 'M'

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

	const renderNavGroup = (items) => (
		<div className="sidebar-group">
			<ul>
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
					{renderNavGroup(MAIN_NAV)}
				</nav>

				<div className="sidebar-footer">
					<NavLink to="/account" className="sidebar-user">
						<span className="sidebar-user-avatar" aria-hidden="true">{accountInitial}</span>
						<span className="sidebar-user-text">
							<strong>{displayName}</strong>
							<span>Merchant account</span>
						</span>
					</NavLink>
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

				<GlobalSearch pages={SEARCH_INDEX} />

				<div className="topbar-actions">
					<NotificationBell />
					<button
						type="button"
						className="topbar-icon-button"
						aria-label="Settings"
						title="Settings"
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
								<button type="button" className="topbar-account-profile" role="menuitem" onClick={() => { setIsAccountOpen(false); navigate('/account') }}>
									<span className="topbar-avatar" aria-hidden="true">{accountInitial}</span>
									<div>
										<strong>{displayName}</strong>
										<span>View your account</span>
									</div>
								</button>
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
