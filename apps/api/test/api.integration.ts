import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import request, { Response } from 'supertest';

import { AuthController } from '../src/auth/auth.controller';
import { AuthService } from '../src/auth/auth.service';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { ProductsController } from '../src/products/products.controller';
import { ProductsService } from '../src/products/products.service';

const authenticatedUser = {
  id: 'user-1',
  name: 'Alex Morgan',
  email: 'alex@example.com',
  role: Role.ADMIN,
};

describe('API integration', () => {
  let app: INestApplication;
  let jwt: JwtService;

  const authService = {
    login: jest.fn().mockResolvedValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: authenticatedUser,
    }),
    refresh: jest.fn(),
    logout: jest.fn(),
    profile: jest.fn().mockResolvedValue(authenticatedUser),
  };
  const productsService = {
    list: jest.fn().mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 20, total: 0, pages: 0 },
    }),
    movements: jest.fn(),
    create: jest.fn(),
    adjustStock: jest.fn(),
  };

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'integration-access-secret-with-at-least-32-characters';
    const module = await Test.createTestingModule({
      controllers: [AuthController, ProductsController],
      providers: [
        JwtService,
        JwtAuthGuard,
        { provide: AuthService, useValue: authService },
        { provide: ProductsService, useValue: productsService },
      ],
    }).compile();

    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    jwt = module.get(JwtService);
  });

  afterAll(async () => app.close());

  beforeEach(() => jest.clearAllMocks());

  it('validates the login request body before invoking the service', async () => {
    const response = await send('post', '/api/v1/auth/login', {
      email: 'invalid-email',
      password: 'short',
    });

    expect(response.status).toBe(400);
    expect(authService.login).not.toHaveBeenCalled();
  });

  it('returns the authentication contract for valid login data', async () => {
    const response = await send('post', '/api/v1/auth/login', {
      email: authenticatedUser.email,
      password: 'StrongPassword123!',
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: authenticatedUser,
    });
    expect(authService.login).toHaveBeenCalledWith(authenticatedUser.email, 'StrongPassword123!');
  });

  it('rejects protected endpoints without an access token', async () => {
    const response = await send('get', '/api/v1/products');

    expect(response.status).toBe(401);
    expect(productsService.list).not.toHaveBeenCalled();
  });

  it('accepts a valid JWT and delegates query parameters to the service', async () => {
    const accessToken = await jwt.signAsync(
      {
        sub: authenticatedUser.id,
        email: authenticatedUser.email,
        role: authenticatedUser.role,
      },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: '5m' },
    );
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const response: Response = await request(server)
      .get('/api/v1/products?page=2&limit=10&search=notebook')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: [],
      meta: { page: 1, limit: 20, total: 0, pages: 0 },
    });
    expect(productsService.list).toHaveBeenCalledWith(2, 10, 'notebook');
  });

  async function send(
    method: 'get' | 'post',
    path: string,
    body?: Record<string, string>,
  ): Promise<Response> {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const operation = request(server)[method](path);
    if (!body) return operation;
    return operation.send(body);
  }
});
