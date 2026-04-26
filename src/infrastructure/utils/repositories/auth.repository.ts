import type { PrismaClient } from '../../../generated/prisma/client';
import type {
  GdprExportRecord,
  IAuthRepository,
  SessionRecord,
  TenantPolicyRecord,
} from '../../../interfaces/repositories/auth.repository.interface';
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

  async findUserByProviderAccount(
    provider: 'GOOGLE' | 'GITHUB' | 'META',
    providerUserId: string,
  ): Promise<User | null> {
    const socialAccount = await this.prisma.socialAccount.findUnique({
      where: {
        provider_providerUserId: {
          provider,
          providerUserId,
        },
      },
      include: {
        user: true,
      },
    });

    return socialAccount?.user ?? null;
  }

  async createUser(
    email: string,
    passwordHash: string,
    firstName?: string,
    lastName?: string,
    tenantId?: string,
  ): Promise<User> {
    return this.prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: firstName || null,
        lastName: lastName || null,
        tenantId: tenantId || null,
      },
    });
  }

  async upsertSocialAccount(
    userId: string,
    provider: 'GOOGLE' | 'GITHUB' | 'META',
    providerUserId: string,
    email?: string,
  ): Promise<void> {
    await this.prisma.socialAccount.upsert({
      where: {
        provider_providerUserId: {
          provider,
          providerUserId,
        },
      },
      create: {
        userId,
        provider,
        providerUserId,
        email: email ?? null,
      },
      update: {
        email: email ?? null,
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

  async saveRefreshToken(userId: string, token: string, expiresAt: Date, sessionId?: string): Promise<string> {
    const tokenValue = token.trim().length > 0 ? token : randomUUID();

    const refreshToken = await this.prisma.refreshToken.create({
      data: {
        userId,
        token: tokenValue,
        expiresAt,
        sessionId: sessionId ?? null,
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

  async createSession(
    userId: string,
    metadata: { deviceName?: string; userAgent?: string; ipHash?: string },
  ): Promise<string> {
    const session = await this.prisma.session.create({
      data: {
        userId,
        deviceName: metadata.deviceName ?? null,
        userAgent: metadata.userAgent ?? null,
        ipHash: metadata.ipHash ?? null,
        lastSeenAt: new Date(),
      },
    });

    return session.id;
  }

  async listSessionsByUserId(userId: string): Promise<SessionRecord[]> {
    const sessions = await this.prisma.session.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    return sessions;
  }

  async revokeSession(userId: string, sessionId: string): Promise<void> {
    const session = await this.prisma.session.findFirst({
      where: {
        id: sessionId,
        userId,
      },
    });

    if (!session) {
      return;
    }

    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.session.update({
        where: { id: sessionId },
        data: { revokedAt: now },
      }),
      this.prisma.refreshToken.updateMany({
        where: {
          sessionId,
          revokedAt: null,
        },
        data: { revokedAt: now },
      }),
    ]);
  }

  async setMfaSecret(userId: string, secret: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        mfaSecret: secret,
      },
    });
  }

  async setMfaEnabled(userId: string, enabled: boolean): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        mfaEnabled: enabled,
      },
    });
  }

  async getTenantPolicyByTenantId(tenantId: string): Promise<TenantPolicyRecord | null> {
    const policy = await this.prisma.tenantPolicy.findUnique({
      where: { tenantId },
      select: {
        allowEmailPassword: true,
        allowSocialLogin: true,
        requireMfa: true,
        allowM2m: true,
        allowApiKeys: true,
      },
    });

    return policy;
  }

  async createDefaultTenantIfMissing(tenantId: string): Promise<void> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });

    if (tenant) {
      return;
    }

    await this.prisma.tenant.create({
      data: {
        id: tenantId,
        name: `Tenant ${tenantId.slice(0, 6)}`,
        slug: tenantId,
      },
    });
  }

  async exportUserData(userId: string): Promise<GdprExportRecord | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        sessions: true,
        socialAccounts: true,
        apiKeys: {
          select: {
            id: true,
            name: true,
            createdAt: true,
            revokedAt: true,
          },
        },
      },
    });

    if (!user) {
      return null;
    }

    return {
      user,
      sessions: user.sessions,
      socialAccounts: user.socialAccounts,
      apiKeys: user.apiKeys,
    };
  }

  async requestGdprAction(userId: string, type: 'EXPORT' | 'DELETE'): Promise<void> {
    await this.prisma.gdprRequest.create({
      data: {
        userId,
        type,
        status: 'COMPLETED',
        completedAt: new Date(),
      },
    });
  }

  async deleteUserData(userId: string): Promise<void> {
    await this.prisma.user.delete({
      where: { id: userId },
    });
  }
}
