# ShopEase

ShopEase is a MERN storefront for browsing products, saving favourites and placing orders in Indian rupees. React serves the shopping experience, Express handles the API, and MongoDB stores the catalog, accounts and orders.

[Frontend guide](frontend/README.md) · [Backend and API guide](backend/README.md)

## What you can do

- Search by product, category or budget. Try **shirts under ₹1,500**.
- Discover products with Ask ShopEase and personalized recommendations.
- Verify new accounts and recover passwords with single-use email links.
- Manage products, stock, customers and fulfillment from the [admin dashboard](backend/README.md#admin-dashboard). [Configure email](backend/README.md#email) before registration.
- Save a wishlist, choose sizes and colours, and manage quantities in the cart.
- Use Buy Now for a single product without replacing your regular cart.
- Apply a coupon, review delivery and payment details, and place an order.
- View order history, resume a pending payment, update your photo or contact support.

## Run locally

Use Node.js 22.12 or newer with npm. Checkout needs a MongoDB replica set or a transaction-capable Atlas cluster. A standalone MongoDB server can support browsing but cannot commit checkout transactions.

Run commands from the repository root unless a step specifies another directory. Each app has its own package manifest and lockfile.

### 1. Install both apps

```sh
npm ci --prefix backend
npm ci --prefix frontend
```

### 2. Configure local settings

Create `backend/.env` and `frontend/.env` if missing. Keep existing working values. Both files are ignored by Git.

**`backend/.env`**

```dotenv
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/shopease?replicaSet=rs0
JWT_ACCESS_SECRET=replace_with_a_random_access_secret
JWT_REFRESH_SECRET=replace_with_a_different_random_refresh_secret
```

The example assumes an existing local replica set named `rs0`. For Atlas, use your connection string with a development database name. Generate two independent secrets by running this command twice.

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

**`frontend/.env`**

```dotenv
VITE_API_URL=http://localhost:5000/api
```

Cash on delivery works with these settings. The [backend guide](backend/README.md) covers optional Gmail and Razorpay configuration.

### 3. Add sample products if needed

> **Data loss warning** — `npm run seed --prefix backend` deletes all products in the configured database before inserting sample products. Run it only against a disposable development database. Replacing products also changes IDs used by existing carts, reviews and orders.

Skip this step when using an existing catalog.

### 4. Start both servers

Open two terminals at the repository root. Keep both running.

| Terminal | Command | Expected address |
| --- | --- | --- |
| API | `npm run dev --prefix backend` | [Catalog endpoint](http://localhost:5000/api/products?limit=1) |
| Storefront | `npm run dev --prefix frontend` | [ShopEase](http://localhost:5173) |

Wait for **MongoDB connected** and use the URL printed by Vite if it selects another port. Restart the corresponding server after editing an environment file.

### 5. Check the setup

Open the catalog endpoint. Look for an `items` array and a `total` count. A count of zero means the database has no matching products. Open the storefront, create an account, verify your email, sign in and add an in-stock item to the cart. Use a development database for checkout tests because placing an order changes inventory.

## Development checks

| From the repository root | Purpose |
| --- | --- |
| `npm test --prefix backend` | Run catalog and checkout tests on a temporary MongoDB replica set. The first run downloads MongoDB. |
| `node --test frontend/test/discovery.test.js` | Check the frontend discovery utilities. |
| `npm run lint --prefix frontend` | Run ESLint across the frontend. |
| `npm run build --prefix frontend` | Build the storefront into `frontend/dist/`. |

## Project structure

These trees show the tracked folders and key files in each app.

### Frontend

```text
frontend/
├── public/                  # Static files served directly by Vite
├── src/
│   ├── assets/              # Images, carousel artwork and category icons
│   ├── components/          # Navbar, footer, banner and checkout stepper
│   ├── context/             # Authentication and cart state
│   ├── pages/
│   │   ├── Admin.jsx        # Admin navigation and reports
│   │   ├── AdminRecords.jsx # Orders, inventory and customers
│   │   ├── admin/           # Analytics, category and coupon tools, settings
│   │   ├── Auth/            # Sign-in, registration, verification and recovery
│   │   ├── Cart/            # Cart, address, payment and order review
│   │   ├── Products/        # Catalog, wishlist, product details and reviews
│   │   ├── About.jsx
│   │   ├── Contact.jsx
│   │   ├── Home.jsx
│   │   └── Profile.jsx
│   ├── services/
│   │   └── api.js           # Axios client and token refresh
│   ├── utils/               # Route protection, validation and error handling
│   ├── App.jsx              # Routes and context providers
│   ├── index.css            # Global styles
│   └── main.jsx             # React entry point
├── test/
│   └── discovery.test.js    # Search and recommendation tests
├── apiUrl.json              # API endpoint paths
├── eslint.config.js
├── index.html
├── package.json
├── package-lock.json
├── README.md
└── vite.config.js
```

### Backend

```text
backend/
├── src/
│   ├── config/
│   │   └── db.js                # MongoDB connection
│   ├── controllers/             # Request handlers and checkout logic
│   ├── middleware/
│   │   └── auth.js              # JWT authentication
│   ├── models/                  # Mongoose schemas and models
│   ├── routes/                  # Express API endpoints
│   ├── utils/                   # Account email and token helpers
│   ├── setRole.js               # Assign or revoke verified admin access
│   ├── gateway.js               # Razorpay payment links and verification
│   ├── pricing.js               # Cart totals, variants and coupon rules
│   ├── purgePaymentDetails.js   # Legacy payment data cleanup
│   └── seed.js                  # Sample catalog replacement
├── test/
│   ├── accounts.test.js         # Verification, recovery and administrator access
│   ├── assistant.test.js        # Groq assistant
│   ├── catalog.test.js          # Products, wishlist, reviews and Buy Now
│   └── checkout.test.js         # Pricing, inventory and payment tests
├── package.json
├── package-lock.json
├── README.md
└── server.js                    # Express entry point
```
