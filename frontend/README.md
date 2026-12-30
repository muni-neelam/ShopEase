# ShopEase frontend

The storefront uses React 19, React Router, Tailwind CSS 4 and Axios. Vite runs the development server and produces the static build. The project uses the Rolldown-based Vite package specified in [package.json](package.json).

[Project setup](../README.md) · [Backend API](../backend/README.md)

## AI shopping tools

The floating **Ask ShopEase** button opens a shopping conversation on the storefront. The [Groq integration](../backend/README.md#optional-groq-shopping-assistant) runs on the server. Local search takes over if Groq is unavailable. The last six exchanges are stored per account in the current browser tab. Use Clear chat to remove them. Signed-in users can add simple products directly. Products with options open their detail page.

The homepage shows collections when it has browsing, order or wishlist signals. Recent views are stored locally per account and can be cleared from the homepage. Frequently bought together requires the most recently viewed item and another item to appear together in qualifying orders from at least two different shoppers.

## Start the storefront

Run these commands from `frontend/` with Node.js 22.12 or newer. Start the [API](../backend/README.md) separately.

```sh
npm ci
```

Create or update `frontend/.env` with the API base URL, including `/api` and no trailing slash.

```dotenv
VITE_API_URL=http://localhost:5000/api
```

```sh
npm run dev
```

Open the URL Vite prints, usually [localhost:5173](http://localhost:5173). Restart Vite after changing the environment. Values prefixed with `VITE_` are visible to browsers. Keep database credentials, JWT secrets, email passwords and Razorpay keys in the backend.

## Screens and routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Carousel, category shortcuts, featured products and coupon offer |
| `/products` | Public | Search, price and availability filters, sorting, grid or list view |
| `/product/:id` | Public | Image zoom, variants, quantity, ratings and similar products |
| `/about`, `/contact` | Public | Store information and support form |
| `/signin`, `/signup` | Public | Account access |
| `/verify-email`, `/resend-verification` | Public | Confirm an email address or request another link |
| `/forgot-password`, `/reset-password` | Public | Request a reset link and choose a new password |
| `/admin` | Verified admin | Sales charts, CSV reports, inventory, customers, fulfillment, categories, coupons and Groq insights |
| `/wishlist` | Signed in | Saved products, filters and removal with undo |
| `/cart` | Signed in | Cart quantities, variants, coupon and order summary |
| `/cart/address`, `/cart/payment`, `/cart/review` | Signed in | Delivery, payment selection, review and confirmation |
| `/profile` | Signed in | Profile photo, order search, status filters and payment resumption |

Browsing is public. Posting reviews, saving products and starting checkout require a signed-in account.

## Implementation guide

- **Home artwork** — [Banner.jsx](src/components/Banner.jsx) selects one quadrant of a 2×2 image for each slide. [Home.jsx](src/pages/Home.jsx) uses a 4×2 icon sheet. Keep the grid dimensions and ordering when replacing images, or adjust the positions in the components and [home.css](src/pages/home.css).
- **Catalog** — [Products.jsx](src/pages/Products/Products.jsx) stores search, filters, sorting, page and view in the URL. Try [a budget search](http://localhost:5173/products?q=shirt%20under%201500&category=clothing). The server ranks search results. [discovery.js](src/pages/Products/discovery.js) uses TF-IDF and cosine similarity to rank related products locally.
- **Account and cart** — [AuthContext](src/context/AuthContext.jsx) holds the user and persists session data in browser storage. [CartContext](src/context/CartContext.jsx) refreshes the cart badge. [ProtectedRoute](src/utils/ProtectedRoute.jsx) redirects visitors to sign-in. The API checks authorization independently.
- **API calls** — [apiUrl.json](apiUrl.json) maps shared endpoint names to relative paths. [api.js](src/services/api.js) sets the base URL, attaches bearer tokens and coordinates refresh requests.
- **Checkout** — [CheckoutLayout.jsx](src/pages/Cart/CheckoutLayout.jsx) renders the shared order summary. Keep the `buy` query parameter across Buy Now steps. The `order` parameter on the review route triggers a payment status check. The server determines the amount and payment outcome.

## Checks and deployment

Run these commands from `frontend/`.

| Command | Purpose |
| --- | --- |
| `node --test test/discovery.test.js` | Run discovery tests with Node’s test runner |
| `npm run lint` | Check frontend code with ESLint |
| `npm run build` | Compile the production build into `dist/` |
| `npm run preview` | Serve the most recent build locally |

If Vite fails while bundling native dependencies during configuration loading, try `npm run build -- --configLoader runner`.

Set the deployed `VITE_API_URL` **before building**. Publish `dist/` and configure the host to serve `index.html` for client-side routes. If the API shares the domain, route `/api/*` to Express first. Verify a direct refresh on `/products` and `/cart/review`, especially when using payment redirects.

For a manual regression check, test a narrow screen and a desktop browser. Confirm filters survive navigation, the wishlist persists after reload, the selected variant reaches checkout and Buy Now leaves the original cart intact.
