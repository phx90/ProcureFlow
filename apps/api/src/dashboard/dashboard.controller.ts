import { Controller, Get, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';

@Controller('dashboard')
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async summary() {
    const [products, inventory, pendingApproval, amount, recentRequests] = await this.prisma.$transaction([
      this.prisma.product.count({ where: { isActive: true } }),
      this.prisma.product.findMany({
        where: { isActive: true },
        select: { id: true, sku: true, name: true, currentStock: true, minimumStock: true },
      }),
      this.prisma.purchaseRequest.count({ where: { status: 'SUBMITTED' } }),
      this.prisma.purchaseRequest.aggregate({ _sum: { totalAmount: true } }),
      this.prisma.purchaseRequest.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: { id: true, code: true, title: true, department: true, status: true, totalAmount: true },
      }),
    ]);
    const lowStockProducts = inventory.filter(
      (product) => Number(product.currentStock) <= Number(product.minimumStock),
    );
    return {
      metrics: {
        products,
        lowStock: lowStockProducts.length,
        pendingApproval,
        requestedAmount: amount._sum.totalAmount ?? 0,
      },
      recentRequests,
      lowStockProducts: lowStockProducts.slice(0, 5),
    };
  }
}
