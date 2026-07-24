import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { RequestStatus, Role } from '@prisma/client';

import { PrismaService } from '../src/prisma/prisma.service';
import { PurchaseRequestsService } from '../src/purchase-requests/purchase-requests.service';

function createPrismaMock() {
  return {
    purchaseRequest: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    user: { findUnique: jest.fn() },
    auditLog: { create: jest.fn() },
    $transaction: jest.fn(async (operation: (client: object) => Promise<unknown>) =>
      operation({
        purchaseRequest: { update: jest.fn().mockResolvedValue({ status: RequestStatus.APPROVED }) },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
      }),
    ),
  };
}

describe('PurchaseRequestsService workflow', () => {
  it('allows only the original requester to submit a draft', async () => {
    const prisma = createPrismaMock();
    prisma.purchaseRequest.findUnique.mockResolvedValue({
      id: 'request-1',
      requesterId: 'requester-1',
      status: RequestStatus.DRAFT,
    });
    const service = new PurchaseRequestsService(prisma as unknown as PrismaService);

    await expect(service.submit('request-1', 'another-user')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects decisions for requests that are not submitted', async () => {
    const prisma = createPrismaMock();
    prisma.purchaseRequest.findUnique.mockResolvedValue({
      id: 'request-1',
      requesterId: 'requester-1',
      status: RequestStatus.DRAFT,
    });
    const service = new PurchaseRequestsService(prisma as unknown as PrismaService);

    await expect(service.decide('request-1', 'manager-1', true)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('prevents regular users from approving submitted requests', async () => {
    const prisma = createPrismaMock();
    prisma.purchaseRequest.findUnique.mockResolvedValue({
      id: 'request-1',
      requesterId: 'requester-1',
      status: RequestStatus.SUBMITTED,
    });
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1', role: Role.USER });
    const service = new PurchaseRequestsService(prisma as unknown as PrismaService);

    await expect(service.decide('request-1', 'user-1', true)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
