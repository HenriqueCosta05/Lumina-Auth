import { NotFoundError } from '../../infrastructure/utils/errors';
import { t } from '../../infrastructure/internationalization/i18n';
import type {
  AdminLockUserBodyDto,
  AdminSetUserStatusBodyDto,
  TenantPolicyBodyDto,
} from '../../interfaces/dtos/admin.dto';
import type { IAdminRepository } from '../../interfaces/repositories/admin.repository.interface';

export interface IAdminService {
  listUsers(page: number, pageSize: number): Promise<{
    users: Array<{
      id: string;
      email: string;
      firstName: string | null;
      lastName: string | null;
      isActive: boolean;
      role: 'USER' | 'ADMIN';
      tenantId: string | null;
      createdAt: string;
    }>;
    meta: {
      page: number;
      pageSize: number;
      total: number;
    };
  }>;
  setUserStatus(userId: string, payload: AdminSetUserStatusBodyDto): Promise<void>;
  lockUser(userId: string, payload: AdminLockUserBodyDto): Promise<void>;
  listUserSessions(userId: string): Promise<Array<{ id: string; createdAt: string; revokedAt: string | null; lastSeenAt: string | null }>>;
  setTenantPolicy(tenantId: string, payload: TenantPolicyBodyDto): Promise<TenantPolicyBodyDto>;
  getTenantPolicy(tenantId: string): Promise<TenantPolicyBodyDto>;
}

export class AdminService implements IAdminService {
  constructor(private readonly adminRepository: IAdminRepository) {}

  async listUsers(page: number, pageSize: number) {
    const result = await this.adminRepository.listUsers(page, pageSize);

    return {
      users: result.users.map(user => ({
        ...user,
        createdAt: user.createdAt.toISOString(),
      })),
      meta: {
        page,
        pageSize,
        total: result.total,
      },
    };
  }

  async setUserStatus(userId: string, payload: AdminSetUserStatusBodyDto): Promise<void> {
    await this.adminRepository.setUserActiveStatus(userId, payload.isActive);
  }

  async lockUser(userId: string, payload: AdminLockUserBodyDto): Promise<void> {
    const until = new Date(Date.now() + payload.minutes * 60 * 1000);
    await this.adminRepository.lockUser(userId, until, payload.reason);
  }

  async listUserSessions(userId: string) {
    const sessions = await this.adminRepository.listUserSessions(userId);

    return sessions.map(session => ({
      id: session.id,
      createdAt: session.createdAt.toISOString(),
      revokedAt: session.revokedAt?.toISOString() ?? null,
      lastSeenAt: session.lastSeenAt?.toISOString() ?? null,
    }));
  }

  async setTenantPolicy(tenantId: string, payload: TenantPolicyBodyDto): Promise<TenantPolicyBodyDto> {
    const policy = await this.adminRepository.upsertTenantPolicy(tenantId, payload);

    return {
      allowEmailPassword: policy.allowEmailPassword,
      allowSocialLogin: policy.allowSocialLogin,
      requireMfa: policy.requireMfa,
      allowM2m: policy.allowM2m,
      allowApiKeys: policy.allowApiKeys,
    };
  }

  async getTenantPolicy(tenantId: string): Promise<TenantPolicyBodyDto> {
    const policy = await this.adminRepository.getTenantPolicy(tenantId);

    if (!policy) {
      throw new NotFoundError(t('auth.tenant.policy', 'Tenant policy'));
    }

    return {
      allowEmailPassword: policy.allowEmailPassword,
      allowSocialLogin: policy.allowSocialLogin,
      requireMfa: policy.requireMfa,
      allowM2m: policy.allowM2m,
      allowApiKeys: policy.allowApiKeys,
    };
  }
}
