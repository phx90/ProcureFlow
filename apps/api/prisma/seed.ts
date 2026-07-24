import { PrismaClient, RequestStatus, Role } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function seedUsers(passwordHash: string) {
  const users = [
    { name: 'Demo Administrator', email: 'admin@procureflow.local', role: Role.ADMIN },
    { name: 'Demo Manager', email: 'manager@procureflow.local', role: Role.MANAGER },
    { name: 'Demo Requester', email: 'user@procureflow.local', role: Role.USER },
  ];
  return Promise.all(
    users.map((user) =>
      prisma.user.upsert({
        where: { email: user.email },
        update: { name: user.name, role: user.role, passwordHash, isActive: true },
        create: { ...user, passwordHash },
      }),
    ),
  );
}

async function seedProducts() {
  const products = [
    {
      sku: 'IT-001',
      name: 'Business Notebook',
      unit: 'EA',
      minimumStock: 5,
      unitCost: 4200,
      currentStock: 3,
    },
    { sku: 'OPS-001', name: 'Safety Helmet', unit: 'EA', minimumStock: 20, unitCost: 85, currentStock: 12 },
    {
      sku: 'MRO-001',
      name: 'Industrial Bearing',
      unit: 'EA',
      minimumStock: 8,
      unitCost: 340,
      currentStock: 4,
    },
    {
      sku: 'OFF-001',
      name: 'Printer Paper Box',
      unit: 'BOX',
      minimumStock: 10,
      unitCost: 145,
      currentStock: 28,
    },
  ];
  return Promise.all(
    products.map((product) =>
      prisma.product.upsert({ where: { sku: product.sku }, update: product, create: product }),
    ),
  );
}

async function main(): Promise<void> {
  const passwordHash = await argon2.hash(process.env.DEMO_ADMIN_PASSWORD ?? 'Admin@123');
  const [users, products] = await Promise.all([seedUsers(passwordHash), seedProducts()]);
  await prisma.supplier.upsert({
    where: { taxId: '12.345.678/0001-90' },
    update: {},
    create: {
      name: 'Acme Industrial Supplies',
      taxId: '12.345.678/0001-90',
      email: 'sales@acme.local',
      contactName: 'Alex Morgan',
      products: { create: products.slice(0, 3).map((product) => ({ productId: product.id })) },
    },
  });
  const existing = await prisma.purchaseRequest.findFirst({ where: { code: 'PR-DEMO-001' } });
  if (existing) return;
  await prisma.purchaseRequest.create({
    data: {
      code: 'PR-DEMO-001',
      title: 'Operations replenishment',
      justification: 'Restore critical inventory to minimum operating levels.',
      department: 'Operations',
      requesterId: users[2]!.id,
      status: RequestStatus.SUBMITTED,
      submittedAt: new Date(),
      totalAmount: 1700,
      items: { create: [{ productId: products[2]!.id, quantity: 5, unitPrice: 340 }] },
    },
  });
}

main().finally(async () => prisma.$disconnect());
