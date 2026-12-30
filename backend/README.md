# ShopEase backend

Express 4 and Mongoose 7 serve the ShopEase REST API. The entry point is [server.js](server.js). All routes use the `/api` prefix and prices are in Indian rupees.

[Project setup](../README.md) · [Frontend guide](../frontend/README.md)

## Optional Groq shopping assistant

Create a [Groq API key](https://console.groq.com/keys) and set these variables in `backend/.env`. Restart the API after editing.

```dotenv
GROQ_API_KEY=your_key_here
GROQ_MODEL=openai/gpt-oss-20b
```

Keep the key on the server. Use a model supporting strict JSON schemas. The public `POST /api/products/assistant` route accepts a message and up to five previous exchanges. It sends those and up to 100 in-stock catalog entries to Groq. It returns a reply and up to four verified catalog IDs. The storefront falls back to local search on failure or missing configuration.

The route allows 12 requests per minute per IP per process. Configure shared limits and provider spending controls before scaling it. Run `node --test test/assistant.test.js` for offline provider tests.

## Start the API

Run commands in this guide from `backend/`. Use Node.js 22.12 or newer and a MongoDB replica set or Atlas cluster that supports transactions.

```sh
npm ci
```

Create or update `backend/.env`. The local URI assumes an existing replica set named `rs0`. Use a development database and replace both JWT placeholders with independent random secrets. The [root guide](../README.md) includes a generation command.

```dotenv
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/shopease?replicaSet=rs0
JWT_ACCESS_SECRET=replace_with_a_random_access_secret
JWT_REFRESH_SECRET=replace_with_a_different_random_refresh_secret
ACCESS_TOKEN_EXPIRES=15m
REFRESH_TOKEN_EXPIRES=7d
```

`PORT` and both token lifetimes are optional. The example shows their defaults. Keep this file local and restart the API after changes.

```sh
npm run dev
```

Wait for **MongoDB connected**. Open [GET /api/products?limit=1](http://localhost:5000/api/products?limit=1) to verify database access. Allow Mongoose to create the indexes defined in [models](src/models), including the product text index.

## Commands

| Command | Effect |
| --- | --- |
| `npm run dev` | Start the API with automatic reload using nodemon |
| `npm start` | Run the API with Node |
| `npm test` | Run catalog and checkout tests using temporary local MongoDB replica sets |
| `npm run purge-payment-details` | Count payment documents containing legacy details without printing their values |

The first test run may download a MongoDB binary. Tests use isolated databases and simulated gateway responses. They do not validate live Razorpay credentials or Gmail delivery.

### Sample catalog

> **Destructive operation** — `npm run seed` runs [seed.js](src/seed.js), deletes every product in the database selected by `MONGO_URI` and inserts sample products. Existing references can break because IDs change. Use a disposable database.

### Legacy payment cleanup

First run `npm run purge-payment-details` to get the count. After verifying the database and reviewing your retention requirements, `npm run purge-payment-details -- --apply` permanently removes the legacy `details` field from all matching payment documents. Review backups and logs separately. The command does not change them.

## Account setup and store administration

### Email

The [contact controller](src/controllers/contactController.js) and [account mailer](src/utils/sendMail.js) use Gmail through Nodemailer. Configure email before opening registration. Set the exact storefront origin for links and use HTTPS in production.

```dotenv
CONTACT_EMAIL=your-account@gmail.com
CONTACT_PASS=replace_with_gmail_app_password
STOREFRONT_URL=http://localhost:5173
```

New users must confirm the emailed link within one hour. Existing accounts without a verification flag can still sign in and use **Verify email** in the account menu. If delivery fails, check the server logs and use **Resend verification**. Allow a minute between sends. Password reset links expire after 15 minutes. Resetting also verifies mailbox ownership and invalidates all previous sessions. The API stores only link hashes.

### Admin dashboard

From the backend directory, check that `MONGO_URI` points to the intended database. Replace the example address with the verified store operator's email. Run the first command to grant access. The second command revokes access.

```sh
npm run role -- owner@example.com admin
npm run role -- owner@example.com customer
```

Role changes invalidate active sessions. Sign in again and open **Account → Admin dashboard**. Every `/api/admin` request checks the current database role and verification status. Admins can add or edit products and advance eligible orders from Pending to Confirmed, Shipped and Delivered. These actions leave payment status unchanged.

The overview and CSV report use 7, 30 or 90 calendar days including today in India Standard Time. Sales include paid, non-cancelled orders grouped by order creation date. Order counts include all statuses. Customer and product cards show current totals and additions during the period. AI Insights sends only aggregate figures to Groq when requested.

Categories come from the product catalog. Renaming a category updates its products. Check curated storefront links after renaming. The two built-in coupon codes remain fixed. Custom coupons use whole rupee discounts, a minimum spend and one redemption per account. Pausing a custom code removes it from open carts without a pending order.

| Method | Admin route | Purpose |
| --- | --- | --- |
| GET | `/admin/overview?days=30&threshold=5` | Daily comparisons, recent orders and stock alerts |
| GET | `/admin/products`, `/admin/orders`, `/admin/customers` | Search and paginate records |
| POST / PUT | `/admin/products` / `/admin/products/:id` | Create or update a product |
| PATCH | `/admin/orders/:id` | Advance fulfillment |
| GET / PATCH | `/admin/categories` | List or rename categories |
| GET / POST | `/admin/coupons` | List or create codes |
| PATCH | `/admin/coupons/:id` | Activate or pause a custom code |
| POST | `/admin/insights?days=30&threshold=5` | Generate performance insights, once per minute per admin per process |

### Razorpay

Cash on delivery works without gateway configuration. To enable hosted online payments, set all three values and restart the API.

```dotenv
RAZORPAY_KEY_ID=rzp_test_replace_me
RAZORPAY_KEY_SECRET=replace_me
STOREFRONT_URL=https://your-storefront.example
```

Use a reachable frontend origin that serves `/cart/review`. Keep the keys on the server. Test the payment, cancellation and expiry paths in test mode before switching to live keys.

## API reference

Paths below are relative to `http://localhost:5000/api`. Use JSON unless noted. For account routes send `Authorization: Bearer <accessToken>`. Register with `name`, `email` and `password`, verify your email, then log in to obtain the token pair.

### Public and session endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/register`, `/auth/login` | Create an account or sign in |
| POST | `/auth/refresh` | Exchange `refreshToken` for a new access and refresh token pair |
| POST | `/auth/logout` | Clear the authenticated user's refresh token |
| POST | `/auth/forgot-password`, `/auth/resend-verification` | Request a link with `email` |
| POST | `/auth/verify-email` | Confirm a single-use `token` |
| POST | `/auth/reset-password` | Submit `token` and the new `password` |
| GET | `/products` | Search and paginate the catalog |
| GET | `/products/:id`, `/products/:id/related` | Product details or up to 48 in-stock recommendation candidates |
| GET | `/products/:id/together` | Up to 12 product IDs frequently purchased with this item by distinct customers |
| GET | `/products/:id/reviews` | Five reviews per page, newest updates first |
| POST | `/contact/sendmessage` | Send `name`, `email` and `message` to support |

### Account endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/profile` | Current account details |
| POST | `/auth/uploadImage` | Multipart form with file field `uploadImage` |
| GET | `/products/wishlist`, `/products/saved` | Saved IDs or paginated saved products |
| PUT, DELETE | `/products/:id/wishlist` | Save or remove a product |
| PUT | `/products/:id/reviews` | Create or replace the account’s review with an integer `rating` from 1 to 5 and a `comment` of 1 to 1,000 characters |
| GET | `/cart` | Cart lines and pending order reference |
| POST | `/cart/add`, `/cart/remove`, `/cart/buy` | Add or update a line, remove a line, or start Buy Now |
| POST | `/auth/applyCoupon` | Validate and attach a `coupon` to the regular cart |
| GET, POST | `/address/get-address` (GET), `/address/save-address` (POST) | Read or save `name`, `phone`, `street`, `city`, `state` and `pincode` |
| GET, POST | `/payment/get` (GET), `/payment/save` (POST) | Read availability and preference or save only `method` as `COD` or `ONLINE` |
| GET | `/order/review` | Recalculate the quote and return the cart revision |
| POST | `/order/place-order` | Submit the reviewed order |
| GET | `/order/payment/:id`, `/order/my-orders` | Check an online order or list order history |

## Catalog queries

```http
GET /api/products?q=shirt%20under%202000&category=clothing&stock=1&sort=low&page=1&limit=12
```

Both catalog and saved-product results contain `items`, `total`, `page`, `pages`, `categories` and `maxPrice`.

| Parameter | Meaning |
| --- | --- |
| `q` | Weighted text search across title, category and description. “Under” and “below” exclude the limit. “Up to” includes it. |
| `category` | Repeat the parameter to match any selected category |
| `min`, `max` | Inclusive price bounds in rupees |
| `stock=1` | Include only items with positive stock |
| `sort` | `featured`, `low`, `high`, `az` or `za` |
| `page`, `limit` | Start at page 1 with 12 items by default. Maximum page size is 48. |

Reviews are public with display names. Signed-in customers can review a product without a purchase check.

## Checkout contract

1. **Choose a cart.** Send `productId`, `qty` and applicable `size` and `color` to `POST /cart/add`. Quantities accumulate for matching variants. Include the cart line’s `itemId` to set an absolute quantity. Remove a line using `itemId`. For Buy Now, post the selection to `/cart/buy` and retain the returned `buy` ID. This creates a separate single-item checkout.
2. **Apply a coupon if eligible.** Regular cart edits clear the coupon. [pricing.js](src/pricing.js) defines `SHOPEASEFIRST` for ₹200 off orders of at least ₹1,000 and `SHOPEASE250` for ₹250 off orders of at least ₹2,000. Each code can be used once per account.
3. **Save the address and payment preference.** Send only the payment method. Razorpay collects online payment details on its hosted page.
4. **Review.** Request `GET /order/review`. For Buy Now, append `?buy=<buyId>`. Keep the returned `revision` and `total`.
5. **Place the order.** Send `paymentMethod`, `revision` and `expectedTotal` equal to the reviewed total. Include `buy` in the body for Buy Now. The server recalculates prices, validates stock and rejects stale quotes. On a conflict, reload the cart and review the new quote before retrying.

Clothing defaults to sizes S, M and L and colours white, lightblue and black when the corresponding arrays are omitted. Explicit empty arrays disable the selector. All variants share product stock. Remove and re-add legacy lines missing required options.

### Payment lifecycle

[orderController.js](src/controllers/orderController.js) uses transactions for stock, coupon usage, cart changes and order creation. Cash on delivery commits immediately. Online checkout locks the selected cart, reserves stock and returns a hosted INR payment link valid for 20 minutes.

The API verifies payment on status requests and in a background check every minute. Keep the API running with matching credentials until pending orders settle. A verified payment confirms the order and clears that cart. An expired or cancelled unpaid link restores stock and coupon eligibility and unlocks the cart. The hosted URL is removed on settlement. Investigate persistent awaiting orders in Razorpay before manually releasing inventory.
