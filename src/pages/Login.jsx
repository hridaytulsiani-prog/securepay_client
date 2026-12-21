// Merchant login — calls merchant.v1.create_merchant.LoginMerchant. Only
// the merchant_email is stashed as the "user" object (setAuthSession's
// second arg) since that endpoint's response doesn't include a display name.
import ErrorToast from '../components/ErrorToast'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { loginUser } from '../api/auth'
import { consumeAuthNotice, isAuthenticated, setAuthSession } from '../utils/storage'
import escrosafeLogo from '../assets/escrosafe-logo.png'
import Toast from '../components/Toast'

function Login() {
	const navigate = useNavigate()
	const location = useLocation()
	const [email, setEmail] = useState(location.state?.verifiedEmail || '')
	const [password, setPassword] = useState('')
	const [showPassword, setShowPassword] = useState(false)
	const [isSubmitting, setIsSubmitting] = useState(false)
	const [error, setError] = useState('')
	const [toastMessage, setToastMessage] = useState(() => consumeAuthNotice() || location.state?.blockedMessage || '')

	useEffect(() => {
		if (!toastMessage) return undefined
		const timerId = window.setTimeout(() => setToastMessage(''), 8000)
		return () => window.clearTimeout(timerId)
	}, [toastMessage])

	if (isAuthenticated()) {
		return <Navigate to="/dashboard" replace />
	}

	const handleSubmit = async (event) => {
		event.preventDefault()
		const normalizedEmail = email.trim().toLowerCase()
		const normalizedPassword = password.trim()
		setError('')

		if (!normalizedEmail || !normalizedPassword) {
			setError('Email and password are required.')
			return
		}

		setIsSubmitting(true)

		try {
			const result = await loginUser({ merchant_email: normalizedEmail, password: normalizedPassword })
			setAuthSession(result.token, {
				merchant_email: normalizedEmail,
				merchant_id: result.merchant_id,
				merchant_key: result.merchant_key,
			})
			navigate('/dashboard', { replace: true })
		} catch (loginError) {
			if (loginError.code === 'MERCHANT_TEMPORARILY_BLOCKED' || loginError.code === 'MERCHANT_PERMANENTLY_BLOCKED') {
				setToastMessage(loginError.message)
			} else {
				setError(loginError.message || 'Unable to sign in.')
			}
		} finally {
			setIsSubmitting(false)
		}
	}

	return (
		<section className="auth-page auth-page-login">
			<Toast title="Sign in blocked" message={toastMessage} onClose={() => setToastMessage('')} />
			<Link className="auth-brand" to="/"><img src={escrosafeLogo} alt="EscroSafe" /></Link>
			<form className="card form-card" onSubmit={handleSubmit}>
				<h2>Sign In</h2>
				<p>Use your merchant email and password.</p>
				{location.state?.message ? <p className="message success">{location.state.message}</p> : null}

				<label htmlFor="email">Merchant Email</label>
				<input
					id="email"
					type="email"
					value={email}
					onChange={(event) => setEmail(event.target.value)}
					placeholder="name@yourbusiness.com"
					required
				/>

				<label htmlFor="password">Password</label>
				<div className="auth-password-wrap">
					<input
						id="password"
						type={showPassword ? 'text' : 'password'}
						value={password}
						onChange={(event) => setPassword(event.target.value)}
						placeholder="Enter your password"
						required
						autoComplete="current-password"
					/>
					<button
						type="button"
						className="auth-password-toggle"
						onClick={() => setShowPassword((current) => !current)}
						aria-label={showPassword ? 'Hide password' : 'Show password'}
						aria-pressed={showPassword}
					>
						{showPassword ? (
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18" /><path d="M10.6 5.1A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 3.9M6.6 6.6C3.9 8.3 2 12 2 12s3.5 7 10 7c1.5 0 2.9-0.3 4.1-0.9" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>
						) : (
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
						)}
					</button>
				</div>

				<ErrorToast message={error} onClose={() => setError('')} />

				<button type="submit" disabled={isSubmitting}>
					{isSubmitting ? 'Signing in...' : 'Sign In'}
				</button>

				<p className="inline-link">
					New to EscroSafe? <Link to="/register">Create an account</Link>
				</p>
			</form>
		</section>
	)
}

export default Login
