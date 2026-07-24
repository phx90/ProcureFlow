import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request, { Response } from 'supertest';

import { HealthController } from '../src/health/health.controller';

describe('Health endpoint', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ controllers: [HealthController] }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => app.close());

  it('returns status', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const response: Response = await request(server).get('/health').expect(200);
    const body = response.body as unknown as { status: string };
    expect(body.status).toBe('ok');
  });
});
