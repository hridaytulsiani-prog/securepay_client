// Fill these in with the registered details before submitting the Shopify listing.
// A line is only shown when its value is not empty, so nothing half-written appears publicly.
const OPERATOR_NAME = 'EscroSafe'
const OPERATOR_ADDRESS = ''
const CONTACT_EMAIL = 'partnerships@escrosafe.com'
const EFFECTIVE_DATE = '31 December 2026'

function Privacy() {
  return (
    <main className="terms-page" aria-label="Privacy Policy">
      <article className="terms-article">
    <h1>EscroSafe Privacy Policy</h1>
    <p className="terms-version">Effective {EFFECTIVE_DATE}</p>
    <p>
      This policy explains what personal data EscroSafe handles when a merchant uses the EscroSafe
      Shopify app, when a buyer pays for a Cash on Delivery order through EscroSafe and when anyone visits
      our websites, why we handle it, who receives it and how long we keep it.
    </p>
    {OPERATOR_NAME ? (
      <p>
        Service operator: {OPERATOR_NAME}
        {OPERATOR_ADDRESS ? `, ${OPERATOR_ADDRESS}` : ''}.
      </p>
    ) : null}

    <h2>1 Who this applies to</h2>
    <p><strong>1.1 </strong>Merchants who install the EscroSafe app on their Shopify store, and their staff who use it.</p>
    <p><strong>1.2 </strong>Buyers who place a Cash on Delivery order on a merchant's store and choose to pay through EscroSafe.</p>

    <h2>2 What we collect</h2>
    <p><strong>2.1 From Shopify, when the app is installed: </strong>the store's domain, the access permissions you approve, and, for staff who open the app, the name and email shown on their Shopify account.</p>
    <p><strong>2.2 From Shopify, when an order is placed: </strong>the order details Shopify sends us for the order, which include the order number, items, amounts, shipping charge, payment method and the buyer's name, email, phone number and delivery address.</p>
    <p><strong>2.3 When a buyer pays: </strong>the payment reference and status returned by our payment partner. We do not collect or store card numbers, UPI PINs or bank passwords. Payments are processed by our RBI-authorised payment partner.</p>
    <p><strong>2.4 Technical data: </strong>standard server logs such as IP address and request time, used to keep the service secure.</p>

    <h2>3 Website analytics and cookies</h2>
    <p><strong>3.1 </strong>We count page visits and time on page with PostHog, and on our buyer website with Vercel Web Analytics. We do not record clicks, form entries or your screen. Order numbers and secure link codes are removed from page addresses before PostHog receives them, and Google Analytics does not run on pages whose address contains them.</p>
    <p><strong>3.2 </strong>PostHog keeps a random identifier in your browser so that repeat visits are counted once.</p>
    <p><strong>3.3 </strong>Google Analytics runs only if you press Accept on the cookie notice. It then stores cookies whose names begin with "_ga" and sends Google the page visited, the page you came from, your browser and device type and an approximate location. We keep Google's advertising features turned off.</p>
    <p><strong>3.4 </strong>You can change your choice at any time with "Cookie settings" at the bottom of our home pages, or by clearing your browser's cookies.</p>

    <h2>4 Why we use it</h2>
    <p><strong>4.1 </strong>To show the buyer the EscroSafe payment option for their order and create the UPI payment request for the right amount.</p>
    <p><strong>4.2 </strong>To confirm the payment and mark the order as paid in the merchant's Shopify store.</p>
    <p><strong>4.3 </strong>To match the order to its shipment, verify delivery, handle complaints and release or refund the payment under the EscroSafe terms.</p>
    <p><strong>4.4 </strong>To prevent fraud, keep the service secure and meet legal and accounting obligations.</p>
    <p><strong>4.5 </strong>We do not sell personal data and we do not use it for advertising.</p>

    <h2>5 Who receives it</h2>
    <p><strong>5.1 </strong>The merchant whose order it is.</p>
    <p><strong>5.2 </strong>Our payment partner, to process the payment, refund or settlement.</p>
    <p><strong>5.3 </strong>Couriers and shipping providers, only to the extent needed to track delivery.</p>
    <p><strong>5.4 </strong>Service providers that host or support the service, including Amazon Web Services for hosting, and Shopify as the platform.</p>
    <p><strong>5.5 </strong>Authorities, where the law requires it.</p>

    <h2>6 How long we keep it</h2>
    <p><strong>6.1 </strong>The raw order details received from Shopify are kept for 90 days and then deleted automatically.</p>
    <p><strong>6.2 </strong>Shopify login sessions are deleted when they expire or when the app is uninstalled.</p>
    <p><strong>6.3 </strong>Payment, settlement, refund and dispute records are kept for as long as needed to resolve disputes and meet legal and accounting requirements.</p>

    <h2>7 How we protect it</h2>
    <p><strong>7.1 </strong>All traffic to EscroSafe uses HTTPS.</p>
    <p><strong>7.2 </strong>Access to our servers and data is limited to authorised staff.</p>
    <p><strong>7.3 </strong>Our access to the merchant's Shopify store is restricted to our own server addresses and uses short-lived access tokens.</p>
    <p><strong>7.4 </strong>If we learn of a security incident that affects personal data, we will investigate and contain it, and tell affected merchants and, where required, the authorities and affected people.</p>

    <h2>8 Your rights</h2>
    <p><strong>8.1 </strong>You can ask us for a copy of your personal data, to correct it, or to delete it, subject to records we must keep by law. Write to {CONTACT_EMAIL} and we will respond within 30 days.</p>
    <p><strong>8.2 </strong>We also act on the data-request and data-erasure requests that Shopify sends us on behalf of a buyer or a merchant.</p>
    <p><strong>8.3 </strong>If you are not satisfied with our response, you can complain to the relevant data-protection authority.</p>

    <h2>9 Changes</h2>
    <p><strong>9.1 </strong>We will update this page when our practices change and change the effective date above.</p>

    <h2>10 Contact</h2>
    <p>Questions or requests about privacy: {CONTACT_EMAIL}</p>
      <p className="legal-home"><a href="/">Back to EscroSafe home</a></p>
      </article>
    </main>
  )
}

export default Privacy
