import type { PrismaClient } from '../../../generated/prisma/client';
import type { IAuthRepository } from '../../../interfaces/repositories/auth.repository.interface';
import type { User } from '../../../generated/prisma/client';
import { randomUUID } from 'node:crypto';

export class AuthRepository implements IAuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findUserByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async findUserById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { id },
    });
  }

  async createUser(
    email: string,
    passwordHash: string,
    firstName?: string,
    lastName?: string,
  ): Promise<User> {
    return this.prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: firstName || null,
        lastName: lastName || null,
      },
    });
  }

  async updateFailedAttempts(userId: string, attempts: number): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { failedAttempts: attempts },
    });
  }

  async lockAccount(userId: string, until: Date): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        lockedUntil: until,
        failedAttempts: 0,
      },
    });

    await this.prisma.accountLockLog.create({
      data: {
        userId,
        reason: 'Too many failed login attempts',
      },
    });
  }

  async unlockAccount(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        lockedUntil: null,
        failedAttempts: 0,
      },
    });

    const lockLog = await this.prisma.accountLockLog.findFirst({
      where: { userId, unlockedAt: null },
      orderBy: { lockedAt: 'desc' },
    });

    if (lockLog) {
      await this.prisma.accountLockLog.update({
        where: { id: lockLog.id },
        data: { unlockedAt: new Date() },
      });
    }
  }

  async saveRefreshToken(userId: string, token: string, expiresAt: Date): Promise<string> {
    const tokenValue = token.trim().length > 0 ? token : randomUUID();

    const refreshToken = await this.prisma.refreshToken.create({
      data: {
        userId,
        token: tokenValue,
        expiresAt,
      },
    });
    return refreshToken.id;
  }

  async findRefreshToken(
    tokenId: string,
  ): Promise<{ userId: string; expiresAt: Date; revokedAt: Date | null } | null> {
    const token = await this.prisma.refreshToken.findUnique({
      where: { id: tokenId },
      select: { userId: true, expiresAt: true, revokedAt: true },
    });
    return token;
  }

  async revokeRefreshToken(tokenId: string): Promise<void> {
    await this.prisma.refreshToken.update({
      where: { id: tokenId },
      data: { revokedAt: new Date() },
    });
  }

  async updateLastLogin(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: new Date() },
    });
  }
}
