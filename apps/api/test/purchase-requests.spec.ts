import { BadRequestException } from '@nestjs/common';

import { PurchaseRequestsService } from '../src/purchase-requests/purchase-requests.service';
describe('PurchaseRequestsService', () => {
  it('rejects empty requests', async () => {
    const prisma = {} as never;
    const service = new PurchaseRequestsService(prisma);
    await expect(
      service.create({ title: 'Test', justification: 'Need', department: 'IT', items: [] }, 'u1'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
