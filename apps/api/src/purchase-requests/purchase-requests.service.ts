import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, RequestStatus } from '@prisma/client';

import { createPage, normalizePagination } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';

interface RequestInput {
  title: string;
  justification: string;
  department: string;
  items: { productId: string; quantity: number; unitPrice: number }[];
}
const detailInclude = {
  requester: { select: { id: true, name: true, email: true } },
  approver: { select: { id: true, name: true, email: true } },
  items: { include: { product: true } },
} as const;

@Injectable()
export class PurchaseRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: RequestInput, requesterId: string) {
    if (!input.items.length) throw new BadRequestException('At least one item is required');
    const totalAmount = input.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    return this.prisma.$transaction(async (transaction) => {
      const request = await transaction.purchaseRequest.create({
        data: {
          code: `PR-${Date.now()}`,
          ...input,
          requesterId,
          totalAmount,
          items: { create: input.items },
        },
        include: detailInclude,
      });
      await this.audit(transaction, 'REQUEST_CREATED', request.id, requesterId);
      return request;
    });
  }

  async submit(id: string, actorId: string) {
    const request = await this.get(id);
    if (request.requesterId !== actorId)
      throw new ForbiddenException('Only the requester can submit this request');
    if (request.status !== 'DRAFT') throw new BadRequestException('Only draft requests can be submitted');
    return this.updateStatus(id, actorId, 'SUBMITTED', { submittedAt: new Date() }, 'REQUEST_SUBMITTED');
  }

  async decide(id: string, actorId: string, approved: boolean, reason?: string) {
    const request = await this.get(id);
    if (request.status !== 'SUBMITTED')
      throw new BadRequestException('Only submitted requests can be decided');
    const actor = await this.prisma.user.findUnique({ where: { id: actorId } });
    if (!actor || actor.role === 'USER')
      throw new ForbiddenException('Manager or administrator role required');
    const status: RequestStatus = approved ? 'APPROVED' : 'REJECTED';
    return this.updateStatus(
      id,
      actorId,
      status,
      { approver: { connect: { id: actorId } }, decidedAt: new Date() },
      approved ? 'REQUEST_APPROVED' : 'REQUEST_REJECTED',
      reason,
    );
  }

  async list(page: number, limit: number, search: string, status: string) {
    const pagination = normalizePagination(page, limit);
    const where: Prisma.PurchaseRequestWhereInput = {
      ...(status && Object.values(RequestStatus).includes(status as RequestStatus)
        ? { status: status as RequestStatus }
        : {}),
      ...(search
        ? {
            OR: [
              { code: { contains: search, mode: 'insensitive' } },
              { title: { contains: search, mode: 'insensitive' } },
              { department: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.purchaseRequest.findMany({
        where,
        include: detailInclude,
        orderBy: { createdAt: 'desc' },
        skip: pagination.skip,
        take: pagination.limit,
      }),
      this.prisma.purchaseRequest.count({ where }),
    ]);
    return createPage(data, total, pagination.page, pagination.limit);
  }

  async getDetail(id: string) {
    const request = await this.prisma.purchaseRequest.findUnique({ where: { id }, include: detailInclude });
    if (!request) throw new NotFoundException('Purchase request not found');
    const audit = await this.prisma.auditLog.findMany({
      where: { entity: 'PurchaseRequest', entityId: id },
      include: { actor: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return { ...request, audit };
  }

  private async updateStatus(
    id: string,
    actorId: string,
    status: RequestStatus,
    data: Prisma.PurchaseRequestUpdateInput,
    action: string,
    reason?: string,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const request = await transaction.purchaseRequest.update({
        where: { id },
        data: { ...data, status },
        include: detailInclude,
      });
      await this.audit(transaction, action, id, actorId, reason);
      return request;
    });
  }

  private audit(
    transaction: Prisma.TransactionClient,
    action: string,
    entityId: string,
    actorId: string,
    reason?: string,
  ) {
    return transaction.auditLog.create({
      data: {
        action,
        entity: 'PurchaseRequest',
        entityId,
        actorId,
        metadata: reason ? { reason } : undefined,
      },
    });
  }

  private async get(id: string) {
    const request = await this.prisma.purchaseRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Purchase request not found');
    return request;
  }
}
