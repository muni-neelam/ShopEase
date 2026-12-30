# Backend for Fullstack Store

Run `npm install` then copy `.env.example` to `.env` and fill values. Use `npm run dev` to start with nodemon.

## Checkout

Use Node.js 20+ and a MongoDB replica set or Atlas cluster with transaction support.
Cash on delivery works without gateway keys. For online checkout, configure Razorpay
test credentials in backend/.env and restart the API.

    RAZORPAY_KEY_ID=rzp_test_replace_me
    RAZORPAY_KEY_SECRET=replace_me
    STOREFRONT_URL=https://your-storefront.example

Use the frontend origin with a working /cart/review route. Keep keys on the server.
Test in Razorpay test mode before using live keys. ShopEase creates a hosted INR
payment link for 20 minutes. Only the link ID and hosted URL are needed for payment,
and the URL is removed when the order settles. No reusable card token is stored.

Checkout recalculates discounts and checks inventory against the current cart.
Cart edits clear the coupon. COD commits immediately. Online checkout locks the
cart and reserves inventory and coupon usage together. The API checks Razorpay
on the payment status page and every minute in the background. Keep the API
running with matching gateway credentials until pending orders settle. Expired
or cancelled unpaid links restore stock and unlock the cart. Investigate any
persistent awaiting orders in Razorpay before manually releasing inventory.

### Legacy payment data

From backend, run npm run purge-payment-details to count records containing the
legacy details field without printing values. After confirming the target database,
npm run purge-payment-details -- --apply permanently removes that field from all
payment documents. Review backups and logs separately for historical exposure.

### Tests

Run npm ci then npm test from backend. The first run downloads MongoDB for a
temporary local replica set. The tests simulate gateway responses and never use
the configured ShopEase database.
