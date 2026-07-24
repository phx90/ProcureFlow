CREATE TABLE "Supplier" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "taxId" TEXT NOT NULL UNIQUE,
  "email" TEXT,
  "phone" TEXT,
  "contactName" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "SupplierProduct" (
  "supplierId" TEXT NOT NULL REFERENCES "Supplier"("id") ON DELETE CASCADE,
  "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE CASCADE,
  PRIMARY KEY ("supplierId", "productId")
);
CREATE INDEX "Supplier_name_idx" ON "Supplier"("name");
ALTER TABLE "StockMovement"
  ADD CONSTRAINT "StockMovement_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id");
