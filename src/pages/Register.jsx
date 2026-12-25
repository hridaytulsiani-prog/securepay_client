// Merchant signup. NOTE: submits merchant_username, but the backend's
// CreateMerchant view passes that straight into MerchantInfo.objects.create
// (username=...) — a field that no longer exists on the model (removed by
// migration 0011). As written, submitting this form will 500. Also: the
// backend never returns a token/user on signup, so the `result?.token`
// branch below is currently unreachable — it always falls through to
// navigate('/login').
import ErrorToast from '../components/ErrorToast'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { sendRegisterOtp, verifyRegisterOtp } from '../api/auth'
import escrosafeLogo from '../assets/escrosafe-logo.png'
import TermsModal from '../components/TermsModal'
import Toast from '../components/Toast'
import { isAuthenticated } from '../utils/storage'

const NO_TOAST = { title: '', message: '', tone: 'error' }

function Register() {
	const navigate = useNavigate()
	const [merchantName, setMerchantName] = useState('')
	const [email, setEmail] = useState('')
	const [phone, setPhone] = useState('')
	const [address, setAddress] = useState('')
	const [password, setPassword] = useState('')
	const [showPassword, setShowPassword] = useState(false)
	const [acceptedTerms, setAcceptedTerms] = useState(false)
	const [isSubmitting, setIsSubmitting] = useState(false)
	const [isVerifyingOtp, setIsVerifyingOtp] = useState(false)
	const [error, setError] = useState('')
	const [toast, setToast] = useState(NO_TOAST)
	const [showOtpModal, setShowOtpModal] = useState(false)
	const [showTermsModal, setShowTermsModal] = useState(false)
	const [otpCode, setOtpCode] = useState('')
	const [pendingRegistration, setPendingRegistration] = useState(null)
	const [resendSeconds, setResendSeconds] = useState(0)
	const otpRefs = useRef([])

	useEffect(() => {
		if (!toast.message) {
			return undefined
		}

		const toastTimerId = window.setTimeout(() => {
			setToast(NO_TOAST)
		}, 5000)

		return () => {
			window.clearTimeout(toastTimerId)
		}
	}, [toast])

	useEffect(() => {
		if (!resendSeconds) {
			return undefined
		}

		const timerId = window.setTimeout(() => {
			setResendSeconds((currentSeconds) => Math.max(0, currentSeconds - 1))
		}, 1000)

		return () => {
			window.clearTimeout(timerId)
		}
	}, [resendSeconds])

	if (isAuthenticated()) {
		return <Navigate to="/dashboard" replace />
	}

	const showToast = (title, message, tone = 'error') => {
		setToast({ title, message, tone })
	}

	const setOtpDigit = (index, rawValue) => {
		const digit = String(rawValue || '').replace(/\D/g, '').slice(-1)
		setOtpCode((current) => {
			const next = [0, 1, 2, 3, 4, 5].map((position) => current[position] || '')
			next[index] = digit
			return next.join('')
		})
		if (digit && index < 5) {
			const nextInput = otpRefs.current[index + 1]
			if (nextInput) nextInput.focus()
		}
	}

	const handleOtpKeyDown = (index, event) => {
		if (event.key !== 'Backspace' || otpCode[index] || index === 0) {
			return
		}
		event.preventDefault()
		setOtpCode((current) => {
			const next = [0, 1, 2, 3, 4, 5].map((position) => current[position] || '')
			next[index - 1] = ''
			return next.join('')
		})
		const prevInput = otpRefs.current[index - 1]
		if (prevInput) prevInput.focus()
	}

	const handleOtpPaste = (event) => {
		event.preventDefault()
		const digits = ((event.clipboardData && event.clipboardData.getData('text')) || '').replace(/\D/g, '').slice(0, 6)
		if (!digits) {
			return
		}
		setOtpCode(digits)
		const target = otpRefs.current[Math.min(digits.length, 5)]
		if (target) target.focus()
	}

	const handleSubmit = async (event) => {
		event.preventDefault()
		const normalizedMerchantName = merchantName.trim()
		const normalizedEmail = email.trim().toLowerCase()
		const normalizedPhone = phone.trim()
		const normalizedAddress = address.trim()
		const normalizedPassword = password.trim()

		setError('')

		if (!acceptedTerms) {
			showToast('Terms not accepted', 'Accept the Terms and Conditions to create your account.')
			return
		}

		if (!normalizedMerchantName || !normalizedEmail || !normalizedPhone || !normalizedAddress) {
			setError('All fields are required.')
			return
		}

		if (!/^\d{10,15}$/.test(normalizedPhone)) {
			setError('Phone must contain 10 to 15 digits.')
			return
		}

		if (normalizedPassword.length < 8) {
			setError('Password must be at least 8 characters long.')
			return
		}

		setIsSubmitting(true)

		try {
			const registrationPayload = {
				merchant_name: normalizedMerchantName,
				merchant_email: normalizedEmail,
				merchant_phone: normalizedPhone,
				merchant_address: normalizedAddress,
				merchant_password: normalizedPassword,
			}

			const result = await sendRegisterOtp(registrationPayload)
			setPendingRegistration(registrationPayload)
			setOtpCode('')
			setShowOtpModal(true)
			setResendSeconds(result?.resend_after || 45)
			showToast('Code sent', `Check ${normalizedEmail} for your verification code.`, 'success')
		} catch (registerError) {
			setError(registerError.message || 'Unable to send verification code.')
		} finally {
			setIsSubmitting(false)
		}
	}

	const handleVerifyOtp = async (event) => {
		event.preventDefault()
		const normalizedOtp = otpCode.trim()
		if (!pendingRegistration?.merchant_email || !/^\d{6}$/.test(normalizedOtp)) {
			setError('Enter the 6 digit verification code.')
			return
		}

		setError('')
		setIsVerifyingOtp(true)

		try {
			await verifyRegisterOtp({
				merchant_email: pendingRegistration.merchant_email,
				otp: normalizedOtp,
			})
			navigate('/login', {
				replace: true,
				state: {
					verifiedEmail: pendingRegistration.merchant_email,
					message: 'Email verified. Sign in to continue.',
				},
			})
		} catch (verifyError) {
			setError(verifyError.message || 'Unable to verify code.')
		} finally {
			setIsVerifyingOtp(false)
		}
	}

	const handleResendOtp = async () => {
		if (!pendingRegistration || resendSeconds) {
			return
		}

		setError('')
		setIsSubmitting(true)
		try {
			const result = await sendRegisterOtp(pendingRegistration)
			setOtpCode('')
			setResendSeconds(result?.resend_after || 45)
			showToast('New code sent', `Check ${pendingRegistration.merchant_email} for your new code.`, 'success')
		} catch (resendError) {
			setError(resendError.message || 'Unable to resend verification code.')
		} finally {
			setIsSubmitting(false)
		}
	}

	return (
		<section className="auth-page auth-page-register">
			<Link className="auth-brand" to="/"><img src={escrosafeLogo} alt="EscroSafe" /></Link>
			<form className="card form-card" onSubmit={handleSubmit}>
				<h2>Register</h2>
				<p>Create your merchant profile.</p>

				<label className="auth-field" htmlFor="merchantName">
					<span>Merchant Name</span>
					<input
						id="merchantName"
						type="text"
						value={merchantName}
						onChange={(event) => setMerchantName(event.target.value)}
						placeholder="Enter your name"
						required
					/>
				</label>

				<label className="auth-field" htmlFor="email">
					<span>Email</span>
					<input
						id="email"
						type="email"
						value={email}
						onChange={(event) => setEmail(event.target.value)}
						placeholder="name@yourbusiness.com"
						required
					/>
				</label>

				<label className="auth-field" htmlFor="phone">
					<span>Phone</span>
					<input
						id="phone"
						type="tel"
						value={phone}
						onChange={(event) => setPhone(event.target.value)}
						placeholder="10-digit mobile number"
						required
					/>
				</label>

				<label className="auth-field" htmlFor="address">
					<span>Address</span>
					<input
						id="address"
						type="text"
						value={address}
						onChange={(event) => setAddress(event.target.value)}
						placeholder="Shop no., street, city, PIN code"
						required
					/>
				</label>

				<label className="auth-field" htmlFor="password">
					<span>Password</span>
					<div className="auth-password-wrap">
						<input
							id="password"
							type={showPassword ? 'text' : 'password'}
							value={password}
							onChange={(event) => setPassword(event.target.value)}
							placeholder="At least 8 characters"
							minLength={8}
							autoComplete="new-password"
							required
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
				</label>

				<label className="terms-check" htmlFor="acceptedTerms">
					<input
						id="acceptedTerms"
						type="checkbox"
						checked={acceptedTerms}
						onChange={(event) => {
							setAcceptedTerms(event.target.checked)
							if (event.target.checked) {
								setToast(NO_TOAST)
							}
						}}
					/>
					<span>
						I accept the{' '}
						<button type="button" className="terms-link" onClick={() => setShowTermsModal(true)}>
							Terms &amp; Conditions
						</button>
					</span>
				</label>

				<ErrorToast message={error} onClose={() => setError('')} />
				<Toast
					tone={toast.tone}
					title={toast.title}
					message={toast.message}
					onClose={() => setToast(NO_TOAST)}
				/>

				<button type="submit" disabled={isSubmitting}>
					{isSubmitting ? 'Sending code...' : 'Create Merchant'}
				</button>

				<p className="inline-link">
					Already registered? <Link to="/login">Sign in here</Link>
				</p>
			</form>

			{showOtpModal ? (
				<div className="securepay-modal-backdrop">
					<form className="auth-otp-modal" onSubmit={handleVerifyOtp}>
						<div className="securepay-modal-head">
							<div>
								<span>Email verification</span>
								<h2>Enter the code we sent</h2>
							</div>
						</div>
						<p>
							We sent a 6 digit code to <strong>{pendingRegistration?.merchant_email}</strong>.
						</p>
						<div className="auth-otp-field">
							<span id="registerOtpLabel">Verification code</span>
							<div className="auth-otp-boxes" onPaste={handleOtpPaste}>
								{[0, 1, 2, 3, 4, 5].map((index) => (
									<input
										key={index}
										id={index === 0 ? 'registerOtp' : `registerOtp${index}`}
										ref={(element) => { otpRefs.current[index] = element }}
										type="text"
										inputMode="numeric"
										maxLength={1}
										placeholder="-"
										value={otpCode[index] || ''}
										onChange={(event) => setOtpDigit(index, event.target.value)}
										onKeyDown={(event) => handleOtpKeyDown(index, event)}
										aria-label={`Digit ${index + 1} of the 6 digit code`}
										autoComplete="one-time-code"
										required={index === 0}
									/>
								))}
							</div>
						</div>
						<ErrorToast message={error} onClose={() => setError('')} />
						<div className="securepay-modal-actions">
							<button
								type="button"
								className="checkout-reject-btn"
								onClick={handleResendOtp}
								disabled={Boolean(resendSeconds) || isSubmitting || isVerifyingOtp}
							>
								{resendSeconds ? `Resend in ${resendSeconds}s` : 'Resend code'}
							</button>
							<button type="submit" disabled={isVerifyingOtp}>
								{isVerifyingOtp ? 'Verifying...' : 'Verify'}
							</button>
						</div>
					</form>
				</div>
			) : null}
			{showTermsModal ? (
				<TermsModal
					onClose={() => setShowTermsModal(false)}
					onAccept={() => { setAcceptedTerms(true); setToast(NO_TOAST); setShowTermsModal(false) }}
				/>
			) : null}
		</section>
	)
}

export default Register