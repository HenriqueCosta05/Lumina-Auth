export interface AdminUserRecord {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  isActive: boolean;
  role: 'USER' | 'ADMIN';
  tenantId: string | null;
  createdAt: Date;
}

export interface TenantPolicyRecord {
  tenantId: string;
  allowEmailPassword: boolean;
  allowSocialLogin: boolean;
  requireMfa: boolean;
  allowM2m: boolean;
  allowApiKeys: boolean;
}

export interface IAdminRepository {
  listUsers(page: number, pageSize: number): Promise<{ users: AdminUserRecord[]; total: number }>;
  setUserActiveStatus(userId: string, isActive: boolean): Promise<void>;
  lockUser(userId: string, until: Date, reason: string): Promise<void>;
  listUserSessions(userId: string): Promise<Array<{ id: string; createdAt: Date; revokedAt: Date | null; lastSeenAt: Date | null }>>;
  upsertTenantPolicy(tenantId: string, payload: Omit<TenantPolicyRecord, 'tenantId'>): Promise<TenantPolicyRecord>;
  getTenantPolicy(tenantId: string): Promise<TenantPolicyRecord | null>;
}
