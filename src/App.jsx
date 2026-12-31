import { Suspense, lazy, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import RouteMeta from './components/RouteMeta'
import { lazyPage } from './lazyPage'
// EnquiryDashboard is hidden for now; keep the import path handy for restore.
// import EnquiryDashboard from './pages/EnquiryDashboard'
// Hidden: the order flow now lives in the separate merchant-store/ app.
// import CreateOrder from './pages/CreateOrder'
// import Cart from './pages/Cart'
import LandingPage from './pages/LandingPage'
import { checkMerchantSession } from './api/auth'
import { clearAuthSession, isAuthenticated } from './utils/storage'
import './App.css'
import './orderReport.css'

// Each page is its own file, downloaded when first opened.
const ProtectedRoute = lazy(() => import('./components/ProtectedRoute'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Enquiry = lazy(() => import('./pages/Enquiry'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const TrackOrder = lazy(() => import('./pages/TrackOrder'))
const UploadLabel = lazy(() => import('./pages/UploadLabel'))
const CourierSettings = lazy(() => import('./pages/CourierSettings'))
const Support = lazy(() => import('./pages/Support'))
const CustomerIssues = lazy(() => import('./pages/CustomerIssues'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Account = lazy(() => import('./pages/Account'))
const CustomerTrust = lazy(() => import('./pages/CustomerTrust'))
const ReportIssue = lazy(() => import('./pages/ReportIssue'))
const CheckoutRoute = lazy(() => import('./pages/CheckoutRoute'))
const Documentation = lazyPage(() => import('./pages/Documentation'))
const Terms = lazy(() => import('./pages/Terms'))
const CustomerTerms = lazyPage(() => import('./pages/CustomerTerms'))
const Privacy = lazyPage(() => import('./pages/Privacy'))
const PaymentResult = lazy(() => import('./pages/PaymentResult'))
const OrderReport = lazy(() => import('./pages/OrderReport'))
const Playground = lazy(() => import('./pages/Playground'))
const DemoPayment = /* @__PURE__ */ lazy(() => import('./pages/DemoPayment'))
const DemoPaymentQr = /* @__PURE__ */ lazy(() => import('./pages/DemoPaymentQr'))
const DemoPaymentSuccess = /* @__PURE__ */ lazy(() => import('./pages/DemoPaymentSuccess'))
const NotFound = lazy(() => import('./pages/NotFound'))

// Called before the first render, so a page that is already in the HTML does not blank while its code loads.
// eslint-disable-next-line react-refresh/only-export-components
export function preloadPage(pathname) {
  const page = pathname.startsWith('/docs/') ? Documentation : { '/privacy': Privacy, '/customer-terms': CustomerTerms }[pathname.replace(/\/$/, '')]
  return page ? page.preload() : Promise.resolve()
}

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
      <RouteMeta />
      <Suspense fallback={null}>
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

      <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
    </>
  )
}

export default App
