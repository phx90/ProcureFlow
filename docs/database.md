# Database

Core entities are users, refresh tokens, products, suppliers, purchase requests, request items, stock movements and audit logs. The supplier-product join table records catalog relationships without duplicating product data. Unique constraints protect emails, tax identifiers, SKUs and request codes. Indexes cover common status, requester, product and date filters.
