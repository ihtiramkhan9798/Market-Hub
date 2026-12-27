# MarketHub
**Multi-vendor e-commerce portfolio application** — React, Tailwind CSS, Express, Node.js and MongoDB.

MarketHub is a production-style educational demo, not a live commerce service. All listings, payments, orders and financial reports are fictional.

## Highlights
- Premium responsive storefront with original blue/amber design, light/dark theme, real licensed product photography, four campaign slides that rotate every 2 seconds, GSAP timeline transitions, ScrollTrigger reveals, and desktop-only Locomotive Scroll (native scrolling on touch and reduced motion).
- Secure buyer/seller registration, password hashing with scrypt, HttpOnly same-site sessions in database, no public administrator registration, role and resource ownership enforced by the REST API.
- Seven categories and subcategories, search, price sorting, product quick views, persisted buyer wishlist, shopping bag with quantity adjustments.
- Seller dashboard with store products, SKU, editable stock and pricing, sample or optimized uploaded photos, fulfillment orders, stock alerts, gross sales, commissions, refunds, seller proceeds, cost of goods and gross-profit graphs. New registered sellers require admin approval; isolated demonstration accounts allow immediate exploration.
- Buyer dashboard: personal spending, orders, discounts, refunds, charts, order cancellation before shipping, verified-delivery product reviews.
- Admin dashboard: buyers, sellers, products, categories, orders and status charts, GMV, platform commission, seller performance, refunds, product visibility and account moderation, category addition, review removal and audit trail. No passwords or payment credentials displayed.
- Server-calculated amounts, coupon DEMO10, demo success/decline/cash-on-delivery workflows, idempotent checkout with transactions and atomic stock checks, simulated refunds and real-time authenticated SSE notifications with saved records.
- Read-only contextual help with FAQ fallback; optional OpenAI Responses API adapter, off by default, server-only key, daily-call cap, bounded responses, no sensitive checkout details or arbitrary database/tool access.

## Local development
Node 22 or newer, then in the project directory:
```bash
npm ci
npm run dev
```
Open the Vite localhost URL (typically http://localhost:5173). Express uses port 4000. Run `npm test` for production build and isolated integration tests, or `npm run build && npm start` for a local production-style build at http://localhost:4000.

Without `MONGO_URI`, local development uses a fresh in-memory database seeded with eight illustrative listings. Data is not persistent in memory mode. To use a local MongoDB replica set or Atlas, copy .env.example to .env, set URI and DB name. Checkout transactions require a replica set (Atlas supplies one). Never commit .env.

### Try the workflows
Use the account icon and "Try buyer demo" or "Try seller demo" to create a separate fictional account. Buyer: search a product, wishlist it, add to shopping bag, adjust quantity, choose demo checkout and coupon DEMO10. Try the simulated declined payment, then successful checkout. Seller: create product, update stock, view orders and analytics. To exercise one seller's order, create a seller listing, buy it with a separate demo buyer, then use the seller account to process, ship and deliver. For persistent access, create accounts with fictional emails/passwords; the admin can approve a seller registration.

### Admin
Private login route: /admin/login. Configure ADMIN_EMAIL and ADMIN_PASSWORD_HASH securely on the server; no default credential or public creation. Create the password hash with the exported passwordHash() from server/auth.js in a private local Node script. Do not enter plaintext secrets in GitHub or logs. Admin bootstrap only creates an account when configured.

### Deploy to Render
Use the committed render.yaml or create a single Node Web Service (Free, Singapore if matching Atlas region). Build command: npm ci --include=dev && npm run build. Start: npm start. Health path: /api/health. NODE_ENV=production and persistent MONGO_URI required; startup refuses to use ephemeral memory in production. Use an isolated scoped readWrite database account for markethub_demo. Set ADMIN_EMAIL and ADMIN_PASSWORD_HASH in Render Environment Variables. Disable AI unless an approved key and budget exist. No paid worker or persistent Render disk is required.

## Project structure
- client/src/main.jsx — storefront, carousel, catalogue, cart, help chat and auth navigation.
- client/src/Accounts.jsx — buyer/seller/admin workspace, charts, forms, orders, moderation.
- client/src/useHomepageMotion.js and useCarouselMotion.js — lazy GSAP/Locomotive enhancements with cleanup and native fallback.
- server/index.js, market.js, auth.js — API, sessions, role checks, transactional checkout, analytics, help and notifications.
- server/store.js and seed.js — isolated collections, MongoDB indices, transaction adapter and demo seed.
- server/ai.js — optional read-only model adapter (disabled without configuration).
- tests/catalog.test.js — integration tests with isolated in-memory data. MongoDB deployment requires a separate end-to-end verification.
- PHOTO_CREDITS.md — original stock-photo sources and license.

## Portfolio readiness and boundaries
Seven automated test groups cover role checks, private admin login, seller approval, server totals, checkout idempotency, stock protection, refunds, verified reviews, wishlist isolation, assistant fallback, campaign timing and discount validation. GitHub Actions builds and tests on commits. Browser visual checks and MongoDB hosted workflow tests should be performed after deployment. The code is a bounded demo with fictional transactions, not a payment provider integration or production security certification. Reports return bounded demo data rather than unlimited commercial datasets. AI is disabled by default; API usage may cost money. All source and image assets are included; no secrets.

Professional learning: explain sessions/role checks, database transactions, scoped seller order lines, server-calculated prices, UI states and visual accessibility in an interview.
