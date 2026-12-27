# MarketHub next milestones
- Secure buyer/seller login and registration; one privately provisioned demo admin with no public admin signup.
- MongoDB persistence, role/resource authorization, validation and test data.
- Seller catalog management, inventory, order processing and scoped seller reports. Seller analytics must distinguish gross sales, refunds, platform fees, net seller payable, cost of goods sold (if tracked) and gross profit from net earnings after expenses. Order trends, top products, inventory and date-filtered charts; tenant ownership checks.
- Buyer order workflows, checkout sandbox, wishlist and reviews. Buyer dashboard shows their own total spending, orders by status, discounts/savings, refunds, purchase history, and spending-over-time chart. Buyers who only shop do not have seller earnings.
- Admin panel: total buyers, active sellers, products, categories, orders, cancelled/returned orders, stock alerts, pending seller approvals. Charts for date-filtered gross sales (GMV), commission revenue (distinct from sellers' revenue), refunds, order status, product/category trends, and seller performance. Server-calculated metrics with date filters and export. Display only authorized business data; never expose payment cards/passwords or secrets. Admin moderation/deletion with audit trail, order/record integrity and appropriate confirmations.
- Contextual AI assistant after authentication and authorized data flows; API keys on backend, spending caps, FAQ fallback.
- Security/role tests, mobile/browser testing, docs, GitHub and approved free-plan deployment.
