import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import Dashboard from './pages/Dashboard'
import Enquiry from './pages/Enquiry'
// EnquiryDashboard is hidden for now; keep the import path handy for restore.
// import EnquiryDashboard from './pages/EnquiryDashboard'
import Login from './pages/Login'
import Register from './pages/Register'
import TrackOrder from './pages/TrackOrder'
import UploadLabel from './pages/UploadLabel'
import CourierSettings from './pages/CourierSettings'
import Support from './pages/Support'
import CustomerIssues from './pages/CustomerIssues'
import Notifications from './pages/Notifications'
import Account from './pages/Account'
// Hidden: the order flow now lives in the separate merchant-store/ app.
// import CreateOrder from './pages/CreateOrder'
// import Cart from './pages/Cart'
import LandingPage from './pages/LandingPage'
import CustomerTrust from './pages/CustomerTrust'
import ReportIssue from './pages/ReportIssue'
import CheckoutRoute from './pages/CheckoutRoute'
import Documentation from './pages/Documentation'
import Terms from './pages/Terms'
import CustomerTerms from './pages/CustomerTerms'
import Privacy from './pages/Privacy'
import PaymentResult from './pages/PaymentResult'
import OrderReport from './pages/OrderReport'
import Playground from './pages/Playground'
import HowItWorks from './pages/HowItWorks'
import DemoPayment from './pages/DemoPayment'
import DemoPaymentQr from './pages/DemoPaymentQr'
import DemoPaymentSuccess from './pages/DemoPaymentSuccess'
import { checkMerchantSession } from './api/auth'
import { clearAuthSession, isAuthenticated } from './utils/storage'
import './App.css'
import './orderReport.css'

function App() {
  const navigate = useNavigate()
  // isAuthenticated() reads a cookie directly rather than React state, so
  // authTick exists purely to force a re-render (and re-read of that cookie)
  // whenever storage.js's 'securepay-auth-changed' event fires.
  const [, setAuthTick] = useState(0)
  const [restriction, setRestriction] = useState(null)
  const authed = isAuthenticated()

  useEffect(() => {
  const handleAuthChange = () => {
    setAuthTick((currentTick) => currentTick + 1)
  }

  window.addEventListener('securepay-auth-changed', handleAuthChange)

  return () => {
    window.removeEventListener('securepay-auth-changed', handleAuthChange)
  }
  }, [])

  // Keep every open device synchronized with access decisions made by an
  // administrator. Protected API calls also enforce this on the server.
  useEffect(() => {
  if (!authed) return undefined

  let checking = false
  const checkAccess = async () => {
    if (checking) return
    checking = true
    try {
      const session = await checkMerchantSession()
      setRestriction(session.status === 'restricted' ? session : null)
    } catch (error) {
      if (error.status === 401) {
        setRestriction(null)
        clearAuthSession()
        navigate('/login', { replace: true })
      }
    } finally {
      checking = false
    }
  }

  checkAccess()
  const intervalId = window.setInterval(checkAccess, 5000)
  const handleVisibility = () => {
    if (document.visibilityState === 'visible') checkAccess()
  }
  document.addEventListener('visibilitychange', handleVisibility)

  return () => {
    window.clearInterval(intervalId)
    document.removeEventListener('visibilitychange', handleVisibility)
  }
  }, [authed, navigate])

  return (
    <>
      {authed && restriction ? (
        <aside className={`merchant-restriction-notice is-${restriction.block_type}`} role="alert" aria-live="polite">
          <span className="merchant-restriction-icon" aria-hidden="true">!</span>
          <div>
            <strong>{restriction.block_type === 'temporary' ? 'New orders temporarily paused' : 'New orders permanently paused'}</strong>
            <p>{restriction.error}</p>
          </div>
        </aside>
      ) : null}
      <Routes>
      {/* /enquiry is the one public route besides login/register — it's
          where the signed WhatsApp delivery-notification link points. */}
      <Route
        path="/"
        element={
          authed ? <Navigate to="/dashboard" replace /> : <LandingPage />
        }
      />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/playground" element={<Playground />} />
      <Route path="/how-it-works" element={<HowItWorks />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/customer-terms" element={<CustomerTerms />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/enquiry" element={<Enquiry />} />
      <Route path="/customer" element={<CustomerTrust />} />
      <Route path="/report-issue" element={<ReportIssue />} />
      <Route path="/docs/:page?" element={<Documentation />} />
      <Route path="/checkout" element={<CheckoutRoute />} />
      <Route path="/checkout/payment-result" element={<PaymentResult />} />
      {/* Dummy Omniware-style pages for screen recordings only. */}
      <Route path="/demo/payment" element={<DemoPayment />} />
      <Route path="/demo/payment/upi" element={<DemoPaymentQr />} />
      <Route path="/demo/payment/success" element={<DemoPaymentSuccess />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
        {/* Hidden: the order flow now lives in the separate merchant-store/ app. */}
        {/* <Route path="/create-order" element={<CreateOrder />} /> */}
        {/* <Route path="/cart" element={<Cart />} /> */}
        {/* Enquiries is hidden for now; restore this route when the section is needed again. */}
        {/* <Route path="/enquiries" element={<EnquiryDashboard />} /> */}
        <Route path="/track-order" element={<TrackOrder />} />
        <Route path="/upload-label" element={<UploadLabel />} />
        <Route path="/settings" element={<CourierSettings />} />
        <Route path="/support" element={<Support />} />
        <Route path="/customer-issues" element={<CustomerIssues />} />
        <Route path="/orders/:orderId" element={<OrderReport />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/account" element={<Account />} />
      </Route>

      <Route
        path="*"
        element={
          <Navigate
            to={authed ? '/dashboard' : '/login'}
            replace
          />
        }
      />
      </Routes>
    </>
  )
}

export default App
