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

## Catalog and shopping

Deploy the frontend and API together. GET /api/products now returns an object
with items, total, page, pages, categories and maxPrice. The default page size
is 12 and the maximum is 48. Use q, min, max, repeated category parameters,
page, limit and sort (featured, low, high, az or za). Search uses MongoDB's
weighted text index. Ensure Mongoose can create indexes when the API starts.

    GET /api/products?q=shirt%20under%202000&category=clothing&page=1&limit=12

Authenticated customers can PUT or DELETE /api/products/:id/wishlist.
GET /api/products/saved supports the same query parameters as the catalog.
GET /api/products/:id/reviews returns five public reviews per page, including
display names. Authenticated PUT accepts rating (1–5) and comment (1–1000
characters) and replaces the current customer's previous review. Purchase
history is not required.

Set sizes and colors as arrays of strings on a product. Omitted clothing
options default to S, M, L and white, lightblue, black. Other categories
default to no options. Explicit empty arrays disable the corresponding
selector. Variants share the product stock. Customers with old clothing
cart lines missing options must remove and re-add those items.

POST /api/cart/add adds quantity for matching productId, size and color.
Include itemId for an absolute quantity change. POST /api/cart/remove takes
itemId. POST /api/cart/buy starts a separate single-item checkout and returns
buy. Pass buy to GET /api/order/review as a query parameter and to POST
/api/order/place-order in the JSON body. A customer has one Buy Now cart
alongside their regular cart.
