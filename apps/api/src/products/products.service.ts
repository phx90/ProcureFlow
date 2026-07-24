import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { MovementType, Prisma } from '@prisma/client';

import { createPage, normalizePagination } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';

interface ProductInput {
  sku: string;
  name: string;
  description?: string;
  unit: string;
  minimumStock: number;
  unitCost: number;
}
interface StockInput {
  quantity: number;
  type: MovementType;
  reason: string;
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(page = 1, limit = 20, search = '') {
    const pagination = normalizePagination(page, limit);
    const where: Prisma.ProductWhereInput = search
      ? {
          OR: [
            { sku: { contains: search, mode: 'insensitive' } },
            { name: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};
    const [data, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { name: 'asc' },
      }),
      this.prisma.product.count({ where }),
    ]);
    return createPage(data, total, pagination.page, pagination.limit);
  }

  async create(input: ProductInput, actorId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const product = await transaction.product.create({ data: input });
      await transaction.auditLog.create({
        data: { action: 'PRODUCT_CREATED', entity: 'Product', entityId: product.id, actorId },
      });
      return product;
    });
  }

  async adjustStock(id: string, input: StockInput, actorId: string) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) throw new NotFoundException('Product not found');
    const signedQuantity = input.type === 'OUTBOUND' ? -input.quantity : input.quantity;
    const nextStock =
      input.type === 'ADJUSTMENT' ? input.quantity : Number(product.currentStock) + signedQuantity;
    if (nextStock < 0) throw new BadRequestException('Insufficient stock');
    return this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.product.update({ where: { id }, data: { currentStock: nextStock } });
      const movement = await transaction.stockMovement.create({
        data: {
          productId: id,
          createdById: actorId,
          quantity: input.quantity,
          type: input.type,
          reason: input.reason,
        },
      });
      await transaction.auditLog.create({
        data: {
          action: 'STOCK_CHANGED',
          entity: 'Product',
          entityId: id,
          actorId,
          metadata: { movementId: movement.id, type: input.type, quantity: input.quantity },
        },
      });
      return updated;
    });
  }

  async movements(id: string, page: number, limit: number) {
    const pagination = normalizePagination(page, limit);
    const where = { productId: id };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.stockMovement.findMany({
        where,
        include: { createdBy: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        skip: pagination.skip,
        take: pagination.limit,
      }),
      this.prisma.stockMovement.count({ where }),
    ]);
    return createPage(data, total, pagination.page, pagination.limit);
  }
}
