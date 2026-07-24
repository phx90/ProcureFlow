import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MovementType } from '@prisma/client';

import { PrismaService } from '../src/prisma/prisma.service';
import { ProductsService } from '../src/products/products.service';

function createPrismaMock() {
  const transaction = {
    product: { update: jest.fn() },
    stockMovement: { create: jest.fn() },
    auditLog: { create: jest.fn() },
  };
  return {
    product: { findUnique: jest.fn() },
    $transaction: jest.fn(async (operation: (client: typeof transaction) => Promise<unknown>) =>
      operation(transaction),
    ),
    transaction,
  };
}

describe('ProductsService', () => {
  it('rejects a movement when the product does not exist', async () => {
    const prisma = createPrismaMock();
    prisma.product.findUnique.mockResolvedValue(null);
    const service = new ProductsService(prisma as unknown as PrismaService);

    await expect(
      service.adjustStock(
        'missing',
        { type: MovementType.INBOUND, quantity: 2, reason: 'Initial receipt' },
        'user-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('prevents outbound movements from producing negative stock', async () => {
    const prisma = createPrismaMock();
    prisma.product.findUnique.mockResolvedValue({ id: 'product-1', currentStock: 3 });
    const service = new ProductsService(prisma as unknown as PrismaService);

    await expect(
      service.adjustStock(
        'product-1',
        { type: MovementType.OUTBOUND, quantity: 4, reason: 'Internal consumption' },
        'user-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('updates stock and records both movement and audit event atomically', async () => {
    const prisma = createPrismaMock();
    prisma.product.findUnique.mockResolvedValue({ id: 'product-1', currentStock: 5 });
    prisma.transaction.product.update.mockResolvedValue({ id: 'product-1', currentStock: 8 });
    prisma.transaction.stockMovement.create.mockResolvedValue({ id: 'movement-1' });
    prisma.transaction.auditLog.create.mockResolvedValue({});
    const service = new ProductsService(prisma as unknown as PrismaService);

    const result = await service.adjustStock(
      'product-1',
      { type: MovementType.INBOUND, quantity: 3, reason: 'Supplier delivery' },
      'user-1',
    );

    expect(result).toEqual({ id: 'product-1', currentStock: 8 });
    expect(prisma.transaction.product.update).toHaveBeenCalledWith({
      where: { id: 'product-1' },
      data: { currentStock: 8 },
    });
    expect(prisma.transaction.stockMovement.create).toHaveBeenCalledWith({
      data: {
        productId: 'product-1',
        createdById: 'user-1',
        quantity: 3,
        type: MovementType.INBOUND,
        reason: 'Supplier delivery',
      },
    });
    expect(prisma.transaction.auditLog.create).toHaveBeenCalledTimes(1);
  });
});
