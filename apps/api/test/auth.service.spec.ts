import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as argon2 from 'argon2';

import { AuthService } from '../src/auth/auth.service';
import { PrismaService } from '../src/prisma/prisma.service';

const user = {
  id: 'user-1',
  name: 'Alex Morgan',
  email: 'alex@example.com',
  passwordHash: '',
  role: Role.ADMIN,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function createPrismaMock() {
  return {
    user: {
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    refreshToken: {
      create: jest.fn().mockResolvedValue({}),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };
}

describe('AuthService', () => {
  const previousAccessSecret = process.env.JWT_ACCESS_SECRET;
  const previousRefreshSecret = process.env.JWT_REFRESH_SECRET;

  beforeAll(() => {
    process.env.JWT_ACCESS_SECRET = 'unit-access-secret-with-at-least-32-characters';
    process.env.JWT_REFRESH_SECRET = 'unit-refresh-secret-with-at-least-32-characters';
  });

  afterAll(() => {
    process.env.JWT_ACCESS_SECRET = previousAccessSecret;
    process.env.JWT_REFRESH_SECRET = previousRefreshSecret;
  });

  it('issues access and refresh tokens for valid credentials', async () => {
    const prisma = createPrismaMock();
    const passwordHash = await argon2.hash('StrongPassword123!');
    prisma.user.findUnique.mockResolvedValue({ ...user, passwordHash });
    const service = new AuthService(prisma as unknown as PrismaService, new JwtService());

    const result = await service.login('ALEX@EXAMPLE.COM', 'StrongPassword123!');

    expect(result.user).toEqual({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });
    expect(result.accessToken).toEqual(expect.any(String));
    expect(result.refreshToken).toEqual(expect.any(String));
    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: 'alex@example.com' } });
    expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
  });

  it('rejects an inactive user before checking the password', async () => {
    const prisma = createPrismaMock();
    prisma.user.findUnique.mockResolvedValue({ ...user, isActive: false });
    const service = new AuthService(prisma as unknown as PrismaService, new JwtService());

    await expect(service.login(user.email, 'StrongPassword123!')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });

  it('returns success when logout receives an invalid token', async () => {
    const prisma = createPrismaMock();
    const service = new AuthService(prisma as unknown as PrismaService, new JwtService());

    await expect(service.logout('invalid-token')).resolves.toEqual({ success: true });
    expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled();
  });
});
