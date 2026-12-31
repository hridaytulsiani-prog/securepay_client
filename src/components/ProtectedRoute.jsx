// Gate for merchant-only routes: also doubles as the shared layout (Navbar +
// page shell) for everything under it, so a protected page never renders
// without the nav bar around it.
import { Navigate, Outlet } from 'react-router-dom'
import { Suspense, useEffect, useState } from 'react'
import Navbar from './Navbar'
import CourierSetupModal from './CourierSetupModal'
import RefundPolicyModal from './RefundPolicyModal'
import { getCourierPreferences, getMerchantPolicy } from '../api/merchant'
import { getUser, isAuthenticated } from '../utils/storage'
import { hasIncompleteOnboardingProgress } from '../utils/onboardingProgress'

function ProtectedRoute() {
	const [showCourierSetup, setShowCourierSetup] = useState(null)
	const [showPolicyGate, setShowPolicyGate] = useState(null)

	useEffect(() => {
		let active = true
		if (!isAuthenticated()) return undefined

		getCourierPreferences()
			.then((data) => {
				const hasSavedProgress = hasIncompleteOnboardingProgress(getUser())
				if (active) setShowCourierSetup(!data.courier_setup_completed || hasSavedProgress)
			})
			.catch((requestError) => {
				// Do not silently skip mandatory first-login setup. The modal can
				// still be submitted once the API is available again.
				console.error('Unable to load courier setup status:', requestError)
				if (active) setShowCourierSetup(true)
			})
		return () => {
			active = false
		}
	}, [])

	useEffect(() => {
		const completeSetup = () => setShowCourierSetup(false)
		window.addEventListener('securepay-courier-setup-complete', completeSetup)
		return () => window.removeEventListener('securepay-courier-setup-complete', completeSetup)
	}, [])

	useEffect(() => {
		if (showCourierSetup !== false) return undefined
		let active = true
		getMerchantPolicy()
			.then((data) => {
				if (active) setShowPolicyGate(!String(data.return_policy || '').trim() || !String(data.refund_policy || '').trim())
			})
			.catch((requestError) => {
				console.error('Unable to load refund policy status:', requestError)
				if (active) setShowPolicyGate(false)
			})
		return () => {
			active = false
		}
	}, [showCourierSetup])

	if (!isAuthenticated()) {
		return <Navigate to="/login" replace />
	}

	if (showCourierSetup === null || showCourierSetup) {
		return showCourierSetup === null ? (
			<div className="courier-setup-overlay" role="status">
				<p className="courier-setup-loading">Loading your account setup...</p>
			</div>
		) : <CourierSetupModal />
	}

	if (showPolicyGate === null) {
		return (
			<div className="courier-setup-overlay" role="status">
				<p className="courier-setup-loading">Loading your account setup...</p>
			</div>
		)
	}

	if (showPolicyGate) {
		return (
			<div className="app-layout">
				<Navbar />
				<div className="policy-gate-backdrop" role="presentation">
					<RefundPolicyModal onSaved={() => setShowPolicyGate(false)} />
				</div>
			</div>
		)
	}

	return (
		<div className="app-layout">
			<Navbar />
			<main className="page-shell" id="main-content" tabIndex={-1}>
				<Suspense fallback={null}>
					<Outlet />
				</Suspense>
			</main>
		</div>
	)
}

export default ProtectedRoute
