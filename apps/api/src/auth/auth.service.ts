import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomUUID } from 'crypto';

import { PrismaService } from '../prisma/prisma.service';
import { AuthResponse, JwtPayload } from './auth.types';

const userSelect = { id: true, name: true, email: true, role: true } as const;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user?.isActive) throw new UnauthorizedException('Invalid credentials');
    if (!(await argon2.verify(user.passwordHash, password)))
      throw new UnauthorizedException('Invalid credentials');
    return this.issueTokens(user.id, user.name, user.email, user.role);
  }

  async refresh(refreshToken: string): Promise<AuthResponse> {
    const payload = await this.verifyRefresh(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash: payload.jti } });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date())
      throw new UnauthorizedException('Invalid refresh token');
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user?.isActive) throw new UnauthorizedException('User is inactive');
    await this.prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
    return this.issueTokens(user.id, user.name, user.email, user.role);
  }

  async logout(refreshToken: string): Promise<{ success: true }> {
    try {
      const payload = await this.verifyRefresh(refreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash: payload.jti, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    } catch {
      return { success: true };
    }
    return { success: true };
  }

  profile(userId: string) {
    return this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: userSelect });
  }

  private verifyRefresh(token: string): Promise<JwtPayload & { jti: string }> {
    return this.jwt
      .verifyAsync<JwtPayload & { jti: string }>(token, { secret: process.env.JWT_REFRESH_SECRET })
      .catch(() => {
        throw new UnauthorizedException('Invalid refresh token');
      });
  }

  private async issueTokens(userId: string, name: string, email: string, role: Role): Promise<AuthResponse> {
    const jti = randomUUID();
    const payload: JwtPayload = { sub: userId, email, role };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: process.env.JWT_ACCESS_SECRET,
      expiresIn: '15m',
    });
    const refreshToken = await this.jwt.signAsync(
      { ...payload, jti },
      { secret: process.env.JWT_REFRESH_SECRET, expiresIn: '7d' },
    );
    await this.prisma.refreshToken.create({
      data: { userId, tokenHash: jti, expiresAt: new Date(Date.now() + 7 * 86_400_000) },
    });
    return { accessToken, refreshToken, user: { id: userId, name, email, role } };
  }
}
