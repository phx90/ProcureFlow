import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { createPage, normalizePagination } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';

interface SupplierInput {
  name: string;
  taxId: string;
  email?: string;
  phone?: string;
  contactName?: string;
  productIds?: string[];
}

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(page: number, limit: number, search: string) {
    const pagination = normalizePagination(page, limit);
    const where: Prisma.SupplierWhereInput = search
      ? {
          OR: ['name', 'taxId', 'email'].map((field) => ({
            [field]: { contains: search, mode: 'insensitive' },
          })),
        }
      : {};
    const include = { products: { include: { product: true } } } as const;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.supplier.findMany({
        where,
        include,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { name: 'asc' },
      }),
      this.prisma.supplier.count({ where }),
    ]);
    return createPage(data, total, pagination.page, pagination.limit);
  }

  create(input: SupplierInput) {
    const { productIds = [], ...data } = input;
    return this.prisma.supplier.create({
      data: { ...data, products: { create: productIds.map((productId) => ({ productId })) } },
      include: { products: { include: { product: true } } },
    });
  }

  async update(id: string, input: SupplierInput) {
    const exists = await this.prisma.supplier.findUnique({ where: { id } });
    if (!exists) throw new NotFoundException('Supplier not found');
    const { productIds = [], ...data } = input;
    return this.prisma.supplier.update({
      where: { id },
      data: { ...data, products: { deleteMany: {}, create: productIds.map((productId) => ({ productId })) } },
      include: { products: { include: { product: true } } },
    });
  }
}
