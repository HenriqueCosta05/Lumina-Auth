import type { PrismaClient } from '../../../generated/prisma/client';
import type { IAdminRepository, TenantPolicyRecord } from '../../../interfaces/repositories/admin.repository.interface';

export class AdminRepository implements IAdminRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listUsers(page: number, pageSize: number) {
    const skip = (page - 1) * pageSize;

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          isActive: true,
          role: true,
          tenantId: true,
          createdAt: true,
        },
      }),
      this.prisma.user.count(),
    ]);

    return { users, total };
  }

  async setUserActiveStatus(userId: string, isActive: boolean): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { isActive },
    });
  }

  async lockUser(userId: string, until: Date, reason: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: {
          lockedUntil: until,
          failedAttempts: 0,
        },
      }),
      this.prisma.accountLockLog.create({
        data: {
          userId,
          reason,
        },
      }),
    ]);
  }

  async listUserSessions(userId: string) {
    return this.prisma.session.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        createdAt: true,
        revokedAt: true,
        lastSeenAt: true,
      },
    });
  }

  async upsertTenantPolicy(
    tenantId: string,
    payload: Omit<TenantPolicyRecord, 'tenantId'>,
  ): Promise<TenantPolicyRecord> {
    await this.prisma.tenant.upsert({
      where: { id: tenantId },
      create: {
        id: tenantId,
        slug: tenantId,
        name: `Tenant ${tenantId.slice(0, 6)}`,
      },
      update: {},
    });

    const policy = await this.prisma.tenantPolicy.upsert({
      where: { tenantId },
      create: {
        tenantId,
        ...payload,
      },
      update: payload,
    });

    return policy;
  }

  async getTenantPolicy(tenantId: string): Promise<TenantPolicyRecord | null> {
    return this.prisma.tenantPolicy.findUnique({
      where: { tenantId },
      select: {
        tenantId: true,
        allowEmailPassword: true,
        allowSocialLogin: true,
        requireMfa: true,
        allowM2m: true,
        allowApiKeys: true,
      },
    });
  }
}
