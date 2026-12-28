# DISTRICT19 — Admin & Staff Console Guide (`/admin`)

- **Access Control**: Protected on both frontend (`AdminLayout` role guard returning `403` for customers) and backend (`requireRole("admin", "production_staff", "order_staff")` independently per API route).
- **Dashboard (`/admin`)**: Displays live paid revenue (INR), active print jobs, low-stock SKU blanks, low-stock consumables, and orders grouped by status.
- **Orders (`/admin/orders`)**: View all customer orders, update order status with audit trail, and trigger Razorpay refunds (`admin` / `order_staff`).
- **Manufacturing (`/admin/production`)**: Step jobs cleanly through Design Review, Printing, Quality Check, Reprint, Packing, and Dispatch.
- **Inventory (`/admin/inventory`)**: Track `onHand`, `reserved`, `available`, and `damaged` stock with ledger adjustments that prevent dropping stock below active reservations.
- **Catalog, Shipments & Customers (`/admin/products`, `/admin/shipping`, `/admin/customers`)**: Toggle product publish state, book manual/Shiprocket shipments, inspect customer lifetime spend, and manage staff roles (`admin` only).
